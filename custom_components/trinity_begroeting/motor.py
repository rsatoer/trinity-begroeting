"""De motor: wanneer begint een moment, voor wie, en dan begroeten.

Ochtend: telefoon van de lader → beweging in de woonkamer of keuken → (staat het alarm aan) alarm uit op
de tablet → begroeten. Wie binnen een paar minuten na een ander opstaat, wordt niet begroet.

Middag en avond: alarm uit met een eigen code → die persoon, meteen. Thuis via de telefoon (of alarm uit via
de telefoon) → een deur zet de begroeting op scherp, beweging in de woonkamer of keuken start hem. Geen
beweging op tijd: blijft wachten tot de volgende deur. Komen twee mensen vlak na elkaar thuis, dan alleen de
eerste. Een kind alleen via de eigen code.

Elke stap en elke reden om níet te begroeten komt in het logboek.

Nacht: het alarm gaat op Thuis (armed_home) → wie dan de telefoon aan de lader heeft, samen één nachtwens.
"""

from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.helpers.entity_registry import EVENT_ENTITY_REGISTRY_UPDATED
from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import (
    async_track_point_in_time,
    async_track_state_change_event,
    async_track_time_interval,
)
from homeassistant.util import dt as dt_util

from .const import (
    CODE_SYSTEEM,
    CONF_ALARM,
    CONF_ALARMCODE,
    CONF_DAGEN,
    CONF_DEUREN,
    CONF_HERKOMST_MINUTEN,
    CONF_KIND,
    CONF_LAADSENSOR,
    CONF_LUISTEREN,
    CONF_NAAM,
    CONF_ONDERWERPEN,
    CONF_PAUZE,
    CONF_PERSOON,
    CONF_PIR,
    CONF_PIR_MINUTEN,
    CONF_SAMEN_MINUTEN,
    CONF_SCHERP_MINUTEN,
    CONF_TOT,
    CONF_TWEEDE_MINUTEN,
    CONF_VAN,
    LUISTEREN_BIJ_VRAAG,
    SIGNAAL_BIJGEWERKT,
    STANDAARD_MOMENTEN,
    STANDAARD_PLAATSEN,
    SUBENTRY_PERSOON,
    UITGESCHAKELD_VANAF,
    WACHT_NA_TABLET,
)
from .logboek import BEGROET, FOUT, GEBEURTENIS, OVERGESLAGEN, WACHT, Logboek
from .opdracht import Opdracht, Opdrachtmaker, Wie
from .opslag import Opslag
from .planeten import Planeten, zone_id_voor
from .spreken import speaker_voor, speelt_muziek, spreek
from .sterrenbeelden import DAGEN, PersoonInfo
from .telefoon import aan_lader, laadsensoren

_LOGGER = logging.getLogger(__name__)

ALARM_WACHT = timedelta(minutes=30)
THUIS_RECENT = timedelta(minutes=15)
DEUR_VERTRAGING = 10  # seconden: even binnen laten komen (alleen zonder bewegingssensor)
THUISKOMST_MOMENTEN = ("middag", "avond")


@dataclass
class Persoon:
    naam: str
    persoon: str | None = None
    laadsensor: str | None = None
    alarmcode: str | None = None
    kind: bool = False
    onderwerpen: list[str] = field(default_factory=list)

    @property
    def codes(self) -> set[str]:
        return {c.strip().lower() for c in (self.alarmcode or "", self.naam) if c and c.strip()}

    def info(self) -> PersoonInfo:
        return PersoonInfo(naam=self.naam, kind=self.kind, onderwerpen=list(self.onderwerpen))


def personen_uit(entry: ConfigEntry) -> list[Persoon]:
    uit = []
    for sub in entry.subentries.values():
        if sub.subentry_type != SUBENTRY_PERSOON:
            continue
        d = sub.data
        uit.append(
            Persoon(
                naam=d[CONF_NAAM],
                persoon=d.get(CONF_PERSOON),
                laadsensor=d.get(CONF_LAADSENSOR),
                alarmcode=d.get(CONF_ALARMCODE),
                kind=bool(d.get(CONF_KIND)),
                onderwerpen=list(d.get(CONF_ONDERWERPEN) or []),
            )
        )
    return uit


def _staat_van(hass: HomeAssistant, entity: str) -> str:
    staat = hass.states.get(entity)
    return staat.state if staat else "bestaat niet"


def _minuten(tijd: str) -> int:
    uur, minuut = str(tijd).split(":")[:2]
    return int(uur) * 60 + int(minuut)


class Motor:
    """Houdt de sensoren in de gaten en begroet op het juiste moment."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, opslag: Opslag, logboek: Logboek | None = None) -> None:
        self.hass = hass
        self.entry = entry
        self.opslag = opslag
        self.logboek = logboek
        self.opties: dict[str, Any] = dict(entry.options)
        self.personen = personen_uit(entry)
        self.planeten = Planeten(hass, self.opties, opslag)
        self.maker = Opdrachtmaker(hass, opslag, self.planeten)
        self.aan = True
        self.laatste: dict[str, Any] | None = None

        self._afmelden: list[CALLBACK_TYPE] = []
        self._laad_afmelden: CALLBACK_TYPE | None = None
        self._laad_naar_persoon: dict[str, Persoon] = {}
        self._dag: date | None = None
        self._opgestaan: dict[str, datetime] = {}
        self._overgeslagen: set[str] = set()
        self._wacht: dict[str, dict[str, Any]] = {}
        # Thuisgekomen maar nog niet begroet: naam -> {"persoon", "sinds", "scherp" (tot wanneer)}
        self._te_begroeten: dict[str, dict[str, Any]] = {}
        self._thuiskomsten: dict[str, datetime] = {}
        self._scherp_timers: dict[str, CALLBACK_TYPE] = {}
        self._spreek_slot = asyncio.Lock()
        self._vrij_vanaf = 0.0

    # ------------------------------------------------------------------
    # Starten en stoppen
    # ------------------------------------------------------------------

    @callback
    def start(self) -> None:
        if alarm := self.opties.get(CONF_ALARM):
            self._afmelden.append(async_track_state_change_event(self.hass, [alarm], self._bij_alarm))
        if pir := self.opties.get(CONF_PIR):
            self._afmelden.append(async_track_state_change_event(self.hass, list(pir), self._bij_pir))
        if deuren := self.opties.get(CONF_DEUREN):
            self._afmelden.append(async_track_state_change_event(self.hass, list(deuren), self._bij_deur))
        mensen = [p.persoon for p in self.personen if p.persoon]
        if mensen:
            self._afmelden.append(async_track_state_change_event(self.hass, mensen, self._bij_persoon))
        self._afmelden.append(self.hass.bus.async_listen(EVENT_ENTITY_REGISTRY_UPDATED, self._bij_register))
        self._afmelden.append(async_track_time_interval(self.hass, self._opruimen, timedelta(minutes=5)))
        self._herbouw_laadsensoren()

    @callback
    def stop(self) -> None:
        for afmelden in self._afmelden:
            afmelden()
        self._afmelden.clear()
        for afmelden in self._scherp_timers.values():
            afmelden()
        self._scherp_timers.clear()
        if self._laad_afmelden:
            self._laad_afmelden()
            self._laad_afmelden = None

    # ------------------------------------------------------------------
    # Hulpjes
    # ------------------------------------------------------------------

    def _log(
        self,
        soort: str,
        tekst: str,
        persoon: str | None = None,
        moment: str | None = None,
        entity: str | None = None,
        van: str | None = None,
        naar: str | None = None,
    ) -> None:
        _LOGGER.debug("%s%s: %s", f"{persoon} " if persoon else "", soort, tekst)
        if self.logboek is not None:
            self.logboek.schrijf(soort, tekst, persoon=persoon, moment=moment, entity=entity, van=van, naar=naar)

    def _waarom_niet_actief(self) -> str:
        if not self.aan:
            return "begroetingen staan uit (schakelaar Begroetingen)"
        return f"pauze staat aan ({self.opties.get(CONF_PAUZE)})"

    def wacht_nu(self, nu: datetime) -> list[dict[str, str]]:
        """Wie er op dit moment wacht, en waarop (voor de kop van het logboek)."""
        uit = []
        for naam, w in self._wacht.items():
            wat = "beweging" if w["stap"] == "pir" else "alarm uit"
            uit.append({"naam": naam, "wat": f"ochtend: wacht op {wat} tot {w['tot'].strftime('%H:%M')}"})
        for naam, w in self._te_begroeten.items():
            if w["scherp"] and w["scherp"] >= nu:
                wat = f"op scherp tot {w['scherp'].strftime('%H:%M')}: wacht op beweging"
            else:
                wat = f"thuis sinds {w['sinds'].strftime('%H:%M')}: wacht op een deur"
            uit.append({"naam": naam, "wat": wat})
        return uit

    def moment_opties(self, moment: str) -> dict[str, Any]:
        return {**STANDAARD_MOMENTEN[moment], **(self.opties.get(moment) or {})}

    def in_moment(self, moment: str, nu: datetime) -> bool:
        mo = self.moment_opties(moment)
        van, tot = _minuten(mo[CONF_VAN]), _minuten(mo[CONF_TOT])
        minuut = nu.hour * 60 + nu.minute
        dagen = {DAGEN.index(d) for d in mo.get(CONF_DAGEN) or DAGEN if d in DAGEN}
        if van <= tot:
            return van <= minuut < tot and nu.weekday() in dagen
        if minuut >= van:
            return nu.weekday() in dagen
        return minuut < tot and (nu.weekday() - 1) % 7 in dagen

    def dag_van(self, moment: str, nu: datetime) -> date:
        """De dag waar een begroeting bij hoort: na middernacht hoort de nachtwens nog bij de avond ervoor."""
        mo = self.moment_opties(moment)
        van, tot = _minuten(mo[CONF_VAN]), _minuten(mo[CONF_TOT])
        if van > tot and nu.hour * 60 + nu.minute < tot:
            return nu.date() - timedelta(days=1)
        return nu.date()

    def actief(self) -> bool:
        if not self.aan:
            return False
        pauze = self.opties.get(CONF_PAUZE)
        staat = self.hass.states.get(pauze) if pauze else None
        return not (staat is not None and staat.state == "on")

    def persoon_bij_code(self, code: str) -> Persoon | None:
        code = code.strip().lower()
        return next((p for p in self.personen if code and code in p.codes), None)

    def persoon_bij_naam(self, naam: str) -> Persoon | None:
        naam = naam.strip().lower()
        return next((p for p in self.personen if p.naam.lower() == naam), None)

    def laadsensoren_van(self, persoon: Persoon) -> list[str]:
        if persoon.laadsensor:
            return [persoon.laadsensor]
        return laadsensoren(self.hass, persoon.persoon)

    def aan_lader_nu(self, persoon: Persoon) -> bool:
        return any(aan_lader(self.hass.states.get(e)) is True for e in self.laadsensoren_van(persoon))

    def wie_voor(self, personen: list[Persoon]) -> Wie:
        namen = [p.naam for p in personen]
        huisgenoten = [p.naam for p in self.personen if p.naam not in namen and not p.kind]
        return Wie(naam=" en ".join(namen), kind=all(p.kind for p in personen), huisgenoten=huisgenoten)

    def _nieuwe_dag(self, nu: datetime) -> None:
        if self._dag != nu.date():
            self._dag = nu.date()
            self._opgestaan.clear()
            self._overgeslagen.clear()
            self._thuiskomsten.clear()
            self._te_begroeten.clear()

    def _alarm_staat(self) -> str | None:
        alarm = self.opties.get(CONF_ALARM)
        staat = self.hass.states.get(alarm) if alarm else None
        return staat.state if staat else None

    @callback
    def _herbouw_laadsensoren(self) -> None:
        if self._laad_afmelden:
            self._laad_afmelden()
            self._laad_afmelden = None
        self._laad_naar_persoon = {e: p for p in self.personen for e in self.laadsensoren_van(p)}
        if self._laad_naar_persoon:
            self._laad_afmelden = async_track_state_change_event(
                self.hass, list(self._laad_naar_persoon), self._bij_lader
            )
        _LOGGER.debug("Laadsensoren: %s", {e: p.naam for e, p in self._laad_naar_persoon.items()})

    @callback
    def _bij_register(self, event: Event) -> None:
        if event.data.get("action") in ("create", "remove", "update"):
            self._herbouw_laadsensoren()

    @callback
    def _opruimen(self, _nu: datetime) -> None:
        nu = dt_util.now()
        self._nieuwe_dag(nu)
        for naam in [n for n, w in self._wacht.items() if w["tot"] < nu]:
            w = self._wacht.pop(naam)
            wat = "beweging in woonkamer of keuken" if w["stap"] == "pir" else "het alarm uit"
            self._log(
                OVERGESLAGEN, f"geen ochtendgroet: niet op tijd {wat} (wachtte tot {w['tot']:%H:%M})", naam, "ochtend"
            )
        if self._te_begroeten and self._thuismoment(nu) is None:
            for naam in self._te_begroeten:
                self._log(OVERGESLAGEN, "middag en avond zijn voorbij: niet meer wachten op binnenkomst", naam)
            self._te_begroeten.clear()

    # ------------------------------------------------------------------
    # Ochtend
    # ------------------------------------------------------------------

    @callback
    def _bij_lader(self, event: Event[EventStateChangedData]) -> None:
        persoon = self._laad_naar_persoon.get(event.data["entity_id"])
        if persoon is None:
            return
        oud, nieuw = event.data["old_state"], event.data["new_state"]
        if aan_lader(oud) is True and aan_lader(nieuw) is False:
            nu = dt_util.now()
            if self.in_moment("ochtend", nu):
                self._log(
                    GEBEURTENIS,
                    "telefoon van de lader",
                    persoon.naam,
                    "ochtend",
                    event.data["entity_id"],
                    oud.state if oud else None,
                    nieuw.state if nieuw else None,
                )
            self.opgestaan(persoon, nu)

    @callback
    def opgestaan(self, persoon: Persoon, nu: datetime) -> None:
        if not self.in_moment("ochtend", nu):
            return
        if not self.actief():
            self._log(OVERGESLAGEN, f"geen ochtendgroet: {self._waarom_niet_actief()}", persoon.naam, "ochtend")
            return
        self._nieuwe_dag(nu)
        if self.opslag.al_begroet(self.dag_van("ochtend", nu), "ochtend", persoon.naam):
            self._log(OVERGESLAGEN, "al begroet vanochtend", persoon.naam, "ochtend")
            return
        tweede = timedelta(minutes=self.moment_opties("ochtend")[CONF_TWEEDE_MINUTEN])
        for naam, tijd in self._opgestaan.items():
            if naam != persoon.naam and naam not in self._overgeslagen and timedelta(0) <= nu - tijd < tweede:
                self._log(
                    OVERGESLAGEN,
                    f"geen ochtendgroet: opgestaan binnen {self.moment_opties('ochtend')[CONF_TWEEDE_MINUTEN]} min "
                    f"na {naam} (die is om {tijd:%H:%M} opgestaan)",
                    persoon.naam,
                    "ochtend",
                )
                self._overgeslagen.add(persoon.naam)
                self._opgestaan[persoon.naam] = nu
                return
        self._opgestaan[persoon.naam] = nu
        if persoon.naam in self._overgeslagen:
            self._log(
                OVERGESLAGEN, "eerder vanochtend al overgeslagen (vlak na een ander opgestaan)", persoon.naam, "ochtend"
            )
            return
        if self.opties.get(CONF_PIR):
            minuten = self.moment_opties("ochtend")[CONF_PIR_MINUTEN]
            tot = nu + timedelta(minutes=minuten)
            self._wacht[persoon.naam] = {"stap": "pir", "tot": tot, "op": nu}
            self._log(
                WACHT, f"opgestaan: wacht op beweging in woonkamer of keuken tot {tot:%H:%M}", persoon.naam, "ochtend"
            )
        else:
            self._na_beweging(persoon, nu)

    @callback
    def _bij_pir(self, event: Event[EventStateChangedData]) -> None:
        nieuw = event.data["new_state"]
        if nieuw is None or nieuw.state != "on":
            return
        nu = dt_util.now()
        entity = event.data["entity_id"]
        oud = event.data["old_state"]
        van = oud.state if oud else None
        wachtenden = sorted((w["op"], naam) for naam, w in self._wacht.items() if w["stap"] == "pir" and w["tot"] >= nu)
        for _, naam in wachtenden:
            if persoon := self.persoon_bij_naam(naam):
                self._log(GEBEURTENIS, "beweging", naam, "ochtend", entity, van, nieuw.state)
                self._na_beweging(persoon, nu)
        self._binnengekomen(nu, entity, van)

    @callback
    def _na_beweging(self, persoon: Persoon, nu: datetime) -> None:
        if self._alarm_staat() in UITGESCHAKELD_VANAF:
            op = self._wacht.get(persoon.naam, {}).get("op", nu)
            self._wacht[persoon.naam] = {"stap": "alarm", "tot": nu + ALARM_WACHT, "op": op}
            self._log(
                WACHT,
                f"in huis, maar het alarm staat aan ({self._alarm_staat()}): wacht tot het uitgaat, uiterlijk "
                f"{nu + ALARM_WACHT:%H:%M}",
                persoon.naam,
                "ochtend",
            )
            return
        self._wacht.pop(persoon.naam, None)
        self._start("ochtend", [persoon], nu, "opgestaan en in huis")

    # ------------------------------------------------------------------
    # Het alarm
    # ------------------------------------------------------------------

    @callback
    def _bij_alarm(self, event: Event[EventStateChangedData]) -> None:
        oud, nieuw = event.data["old_state"], event.data["new_state"]
        if oud is None or nieuw is None:
            return
        if oud.state == nieuw.state:
            return
        nu = dt_util.now()
        door = str(nieuw.attributes.get("changed_by") or "")
        self._log(
            GEBEURTENIS,
            f"alarm {oud.state} → {nieuw.state}"
            + (f", door {door}" if door else ", zonder code (telefoon of automatisering)"),
            entity=event.data["entity_id"],
            van=oud.state,
            naar=nieuw.state,
        )
        if nieuw.state == "disarmed" and oud.state in UITGESCHAKELD_VANAF:
            self.uitgeschakeld(door, nu)
        elif nieuw.state == "disarmed":
            self._log(OVERGESLAGEN, f"alarm uit vanuit {oud.state}: daarbij hoort geen begroeting")
        elif nieuw.state == "armed_home" and oud.state in ("disarmed", "arming", "pending"):
            self.naar_bed(nu)

    @callback
    def uitgeschakeld(self, code: str, nu: datetime) -> None:
        if not self.actief():
            self._log(OVERGESLAGEN, f"alarm uit, maar {self._waarom_niet_actief()}")
            return
        self._nieuwe_dag(nu)
        code = code.strip()
        persoon = self.persoon_bij_code(code)
        systeem = code.lower() in CODE_SYSTEEM

        if self.in_moment("ochtend", nu):
            if persoon:
                self._wacht.pop(persoon.naam, None)
                if persoon.naam not in self._overgeslagen:
                    self._start("ochtend", [persoon], nu, "alarm uit met de eigen code")
                else:
                    self._log(OVERGESLAGEN, "alarm uit, maar eerder vanochtend overgeslagen", persoon.naam, "ochtend")
            elif systeem:
                wachtenden = sorted((w["op"], n) for n, w in self._wacht.items() if w["tot"] >= nu)
                if not wachtenden:
                    self._log(
                        OVERGESLAGEN, "alarm uit zonder code, maar niemand wacht op een ochtendgroet", moment="ochtend"
                    )
                for _, naam in wachtenden:
                    self._wacht.pop(naam, None)
                    if p := self.persoon_bij_naam(naam):
                        self._start("ochtend", [p], nu, "opgestaan, alarm uit")
            else:
                self._start_gast("ochtend", code, nu)
            return

        for moment in ("middag", "avond"):
            if not self.in_moment(moment, nu):
                continue
            if persoon:
                self._start(moment, [persoon], nu, "alarm uit met de eigen code")
            elif systeem:
                if thuis := self._net_thuis(moment, nu):
                    self._wacht_op_binnenkomst(moment, thuis, nu)
                else:
                    self._log(
                        OVERGESLAGEN,
                        f"alarm uit zonder code, maar niemand kwam de afgelopen {int(THUIS_RECENT.total_seconds() // 60)} "
                        "min thuis (of die is al begroet)",
                        moment=moment,
                    )
            else:
                self._start_gast(moment, code, nu)
            return
        if not self.in_moment("nacht", nu):
            self._log(OVERGESLAGEN, "alarm uit buiten ochtend, middag en avond")

    def _net_thuis(self, moment: str, nu: datetime) -> Persoon | None:
        """Wie het eerst thuiskwam en nog niet begroet is (komen jullie samen, dan de eerste)."""
        dag = self.dag_van(moment, nu)
        kandidaten = []
        for p in self.personen:
            staat = self.hass.states.get(p.persoon) if p.persoon else None
            if not p.kind and staat and staat.state == "home" and nu - staat.last_changed <= THUIS_RECENT:
                if not self.opslag.al_begroet(dag, moment, p.naam):
                    kandidaten.append((staat.last_changed, p))
        return min(kandidaten, key=lambda x: x[0])[1] if kandidaten else None

    # ------------------------------------------------------------------
    # Thuiskomen
    # ------------------------------------------------------------------

    @callback
    def _bij_persoon(self, event: Event[EventStateChangedData]) -> None:
        oud, nieuw = event.data["old_state"], event.data["new_state"]
        persoon = next((p for p in self.personen if p.persoon == event.data["entity_id"]), None)
        if persoon is None or nieuw is None:
            return
        nu = dt_util.now()
        if oud is not None and oud.attributes.get("device_trackers") != nieuw.attributes.get("device_trackers"):
            self._herbouw_laadsensoren()
        if oud is None or oud.state == nieuw.state:
            return
        self._log(
            GEBEURTENIS,
            f"{oud.state} → {nieuw.state}",
            persoon.naam,
            None,
            event.data["entity_id"],
            oud.state,
            nieuw.state,
        )
        if oud.state not in ("home", "not_home", "unknown", "unavailable"):
            self._plek_verlaten(persoon, oud.state, oud.last_changed, nu)
        if nieuw.state != "home" and self._te_begroeten.pop(persoon.naam, None):
            self._stop_scherp_timer(persoon.naam)
            self._log(OVERGESLAGEN, "weer van huis: geen begroeting meer voor de vorige thuiskomst", persoon.naam)
        if nieuw.state == "home" and oud.state not in ("home", "unknown", "unavailable"):
            self.thuisgekomen(persoon, nu)

    @callback
    def _plek_verlaten(self, persoon: Persoon, zone: str, binnen: datetime, nu: datetime) -> None:
        """Een plek telt alleen als iemand er lang genoeg was; een korte doortocht laat de vorige plek staan."""
        minimaal = self.opties.get(CONF_HERKOMST_MINUTEN) or STANDAARD_PLAATSEN[CONF_HERKOMST_MINUTEN]
        duur = int((nu - binnen).total_seconds() // 60)
        if nu - binnen < timedelta(minutes=float(minimaal)):
            self._log(
                GEBEURTENIS, f"maar {duur} min in {zone}: telt niet als plek (minimaal {minimaal} min)", persoon.naam
            )
            return
        self.opslag.zet_herkomst(persoon.naam, zone, binnen, nu, zone_id_voor(self.hass, zone))
        self._log(GEBEURTENIS, f"plek onthouden: {duur} min in {zone}", persoon.naam)

    @callback
    def thuisgekomen(self, persoon: Persoon, nu: datetime) -> None:
        if persoon.kind:
            self._log(OVERGESLAGEN, "kind: alleen begroet bij alarm uit met de eigen code", persoon.naam)
            return
        moment = self._thuismoment(nu)
        if moment is None:
            self._log(OVERGESLAGEN, "thuis buiten de middag en avond: geen begroeting bij thuiskomst", persoon.naam)
            return
        if not self.actief():
            self._log(OVERGESLAGEN, f"thuis, maar {self._waarom_niet_actief()}", persoon.naam, moment)
            return
        self._nieuwe_dag(nu)
        samen = timedelta(minutes=self.moment_opties(moment)[CONF_SAMEN_MINUTEN])
        for naam, tijd in self._thuiskomsten.items():
            if naam != persoon.naam and timedelta(0) <= nu - tijd < samen:
                self._log(
                    OVERGESLAGEN,
                    f"samen thuis: kwam binnen {self.moment_opties(moment)[CONF_SAMEN_MINUTEN]} min na {naam}, "
                    f"alleen {naam} wordt begroet",
                    persoon.naam,
                    moment,
                )
                self._thuiskomsten[persoon.naam] = nu
                return
        self._thuiskomsten[persoon.naam] = nu
        if self._alarm_staat() in UITGESCHAKELD_VANAF:
            self._log(
                WACHT,
                f"thuis, het alarm staat aan ({self._alarm_staat()}): de begroeting komt bij het uitzetten",
                persoon.naam,
                moment,
            )
            return
        self._wacht_op_binnenkomst(moment, persoon, nu)

    def _thuismoment(self, nu: datetime) -> str | None:
        return next((m for m in THUISKOMST_MOMENTEN if self.in_moment(m, nu)), None)

    def _scherp_tot(self, moment: str, nu: datetime) -> datetime:
        return nu + timedelta(minutes=float(self.moment_opties(moment)[CONF_SCHERP_MINUTEN]))

    @callback
    def _wacht_op_binnenkomst(self, moment: str, persoon: Persoon, nu: datetime) -> None:
        """Thuis, nog niet begroet. Een deur zet de begroeting op scherp, beweging binnen start hem."""
        if self.opslag.al_begroet(self.dag_van(moment, nu), moment, persoon.naam):
            self._log(OVERGESLAGEN, f"al begroet deze {moment}", persoon.naam, moment)
            return
        deuren, pir = self.opties.get(CONF_DEUREN), self.opties.get(CONF_PIR)
        if not deuren and not pir:
            self._start(moment, [persoon], nu, "thuisgekomen", DEUR_VERTRAGING)
            return
        if persoon.naam in self._te_begroeten:
            return
        # Zonder deursensoren zet de thuiskomst zelf de begroeting op scherp.
        scherp = None if deuren else self._scherp_tot(moment, nu)
        self._te_begroeten[persoon.naam] = {"persoon": persoon, "sinds": nu, "scherp": scherp}
        if scherp:
            self._log(WACHT, f"thuis (geen deursensoren): op scherp tot {scherp:%H:%M}", persoon.naam, moment)
            self._zet_scherp_timer(persoon.naam, scherp)
        elif pir:
            self._log(WACHT, "thuis: wacht tot er een deur opengaat", persoon.naam, moment)
        else:
            self._log(WACHT, "thuis: wacht tot er een deur opengaat (geen bewegingssensor)", persoon.naam, moment)

    @callback
    def _bij_deur(self, event: Event[EventStateChangedData]) -> None:
        nieuw = event.data["new_state"]
        if nieuw is None or nieuw.state != "on" or not self._te_begroeten:
            return
        nu = dt_util.now()
        oud = event.data["old_state"]
        self._log(
            GEBEURTENIS, "deur open", entity=event.data["entity_id"], van=oud.state if oud else None, naar=nieuw.state
        )
        moment = self._thuismoment(nu)
        if moment is None:
            for naam in self._te_begroeten:
                self._log(OVERGESLAGEN, "deur open buiten middag en avond: niet meer wachten", naam)
            self._te_begroeten.clear()
            return
        if not self.opties.get(CONF_PIR):
            # Geen bewegingssensor: de deur start de begroeting van wie het eerst thuis was.
            naam = min(self._te_begroeten, key=lambda n: self._te_begroeten[n]["sinds"])
            wacht = self._te_begroeten.pop(naam)
            self._start(moment, [wacht["persoon"]], nu, "deur open na thuiskomst", DEUR_VERTRAGING)
            return
        tot = self._scherp_tot(moment, nu)
        for naam, wacht in self._te_begroeten.items():
            wacht["scherp"] = tot
            self._log(WACHT, f"op scherp tot {tot:%H:%M}: wacht op beweging in woonkamer of keuken", naam, moment)
            self._zet_scherp_timer(naam, tot)

    def _zet_scherp_timer(self, naam: str, tot: datetime) -> None:
        """Schrijft in het logboek als de scherp-tijd voorbij gaat zonder beweging."""
        self._stop_scherp_timer(naam)

        @callback
        def verlopen(_moment: datetime) -> None:
            self._scherp_timers.pop(naam, None)
            wacht = self._te_begroeten.get(naam)
            if wacht and wacht["scherp"] == tot:
                self._log(
                    OVERGESLAGEN,
                    f"geen beweging in woonkamer of keuken vóór {tot:%H:%M}: blijft wachten op de volgende deur",
                    naam,
                    self._thuismoment(dt_util.now()),
                )

        self._scherp_timers[naam] = async_track_point_in_time(self.hass, verlopen, tot + timedelta(seconds=1))

    def _stop_scherp_timer(self, naam: str) -> None:
        if afmelden := self._scherp_timers.pop(naam, None):
            afmelden()

    @callback
    def _binnengekomen(self, nu: datetime, entity: str | None = None, van: str | None = None) -> None:
        """Beweging in de woonkamer of keuken: begroet wie thuisgekomen is en net door een deur kwam."""
        scherp = [w for w in self._te_begroeten.values() if w["scherp"] and w["scherp"] >= nu]
        if not scherp:
            # Eén keer melden dat er beweging was terwijl iemand nog op een deur wacht.
            for naam, w in self._te_begroeten.items():
                if not w.get("beweging_gemeld"):
                    w["beweging_gemeld"] = True
                    self._log(
                        OVERGESLAGEN,
                        "beweging, maar sinds de thuiskomst ging er (nog) geen deur open of de scherp-tijd is voorbij",
                        naam,
                        self._thuismoment(nu),
                        entity,
                        van,
                        "on",
                    )
            return
        moment = self._thuismoment(nu)
        if moment is None:
            return
        wacht = min(scherp, key=lambda w: w["sinds"])
        persoon = wacht["persoon"]
        del self._te_begroeten[persoon.naam]
        self._stop_scherp_timer(persoon.naam)
        self._log(GEBEURTENIS, "beweging: begroeting start", persoon.naam, moment, entity, van, "on")
        self._start(moment, [persoon], nu, "binnen na thuiskomst")

    # ------------------------------------------------------------------
    # Nacht
    # ------------------------------------------------------------------

    @callback
    def naar_bed(self, nu: datetime) -> None:
        if not self.in_moment("nacht", nu):
            mo = self.moment_opties("nacht")
            self._log(OVERGESLAGEN, f"alarm op Thuis buiten de nacht ({str(mo[CONF_VAN])[:5]}–{str(mo[CONF_TOT])[:5]})")
            return
        if not self.actief():
            self._log(OVERGESLAGEN, f"geen nachtwens: {self._waarom_niet_actief()}", moment="nacht")
            return
        dag = self.dag_van("nacht", nu)
        aan_lader = [p for p in self.personen if not p.kind and self.aan_lader_nu(p)]
        for p in self.personen:
            if not p.kind and p not in aan_lader:
                staten = (
                    ", ".join(f"{e} = {_staat_van(self.hass, e)}" for e in self.laadsensoren_van(p))
                    or "geen laadsensor"
                )
                self._log(OVERGESLAGEN, f"telefoon niet aan de lader ({staten})", p.naam, "nacht")
        al = [p for p in aan_lader if self.opslag.al_begroet(dag, "nacht", p.naam)]
        for p in al:
            self._log(OVERGESLAGEN, "vannacht al een nachtwens gehad", p.naam, "nacht")
        aan_lader = [p for p in aan_lader if p not in al]
        if not aan_lader:
            return
        self._start("nacht", aan_lader, nu, "naar bed")

    # ------------------------------------------------------------------
    # Begroeten
    # ------------------------------------------------------------------

    @callback
    def _start(self, moment: str, personen: list[Persoon], nu: datetime, reden: str, vertraging: float = 0) -> None:
        dag = self.dag_van(moment, nu)
        for p in personen:
            if self.opslag.al_begroet(dag, moment, p.naam):
                self._log(OVERGESLAGEN, f"al begroet deze {moment}", p.naam, moment)
        personen = [p for p in personen if not self.opslag.al_begroet(dag, moment, p.naam)]
        if not personen:
            return
        for p in personen:
            self.opslag.markeer_begroet(dag, moment, p.naam)
            if moment in THUISKOMST_MOMENTEN:
                self._te_begroeten.pop(p.naam, None)
        wie = self.wie_voor(personen)
        self.entry.async_create_background_task(
            self.hass, self._begroet(moment, wie, reden, vertraging), f"{moment} {wie.naam}"
        )

    @callback
    def _start_gast(self, moment: str, code: str, nu: datetime) -> None:
        dag = self.dag_van(moment, nu)
        if self.opslag.al_begroet(dag, moment, code):
            self._log(OVERGESLAGEN, f"gast-code {code!r} is deze {moment} al begroet", code, moment)
            return
        self.opslag.markeer_begroet(dag, moment, code)
        wie = Wie(naam=code)
        self.entry.async_create_background_task(
            self.hass, self._begroet(moment, wie, "alarm uit met een andere code", 0), f"{moment} gast"
        )

    async def _herkomst(self, naam: str, nu: datetime) -> tuple[str | None, list[str]]:
        gegevens, _ = await self.planeten.haal("herkomst", naam, nu)
        herkomst = gegevens.get("herkomst") or {}
        return herkomst.get("zone"), list(herkomst.get("labels") or [])

    async def _begroet(self, moment: str, wie: Wie, reden: str, vertraging: float) -> None:
        try:
            await self._begroet_echt(moment, wie, reden, vertraging)
        except Exception as fout:  # noqa: BLE001 - in het logboek, niet crashen
            _LOGGER.exception("Begroeting %s voor %s ging mis", moment, wie.naam)
            self._log(FOUT, f"begroeting ({reden}) ging mis: {type(fout).__name__}: {fout}", wie.naam, moment)

    async def _begroet_echt(self, moment: str, wie: Wie, reden: str, vertraging: float) -> None:
        if vertraging:
            await asyncio.sleep(vertraging)
        nu = dt_util.now()
        mo = self.moment_opties(moment)
        zone, labels = await self._herkomst(wie.naam, nu)
        opdracht = await self.maker.maak(moment, wie, nu, herkomst=zone, labels=labels)
        speaker = speaker_voor(mo, opdracht.speaker)
        if speler := speelt_muziek(self.hass, mo, speaker):
            self._klaar(moment, wie, reden, f"overgeslagen: er speelt muziek op {speler}", opdracht)
            return
        luisteren = (
            mo.get(CONF_LUISTEREN) == LUISTEREN_BIJ_VRAAG
            and opdracht.luisteren_bij_vraag
            and not opdracht.geen_luisteren
        )
        async with self._spreek_slot:
            wachten = self._vrij_vanaf - time.monotonic()
            if wachten > 0:
                self._log(
                    WACHT, f"wacht {int(wachten)} s tot de vorige begroeting op de tablet klaar is", wie.naam, moment
                )
                await asyncio.sleep(wachten)
            try:
                uitkomst = await spreek(self.hass, self.opties, speaker, opdracht.tekst, opdracht.reserve, luisteren)
            except Exception as fout:  # noqa: BLE001 - laten zien in de sensor, niet crashen
                _LOGGER.warning("Begroeting voor %s lukte niet: %s", wie.naam, fout)
                uitkomst = f"fout: {fout}"
            if not speaker:
                self._vrij_vanaf = time.monotonic() + WACHT_NA_TABLET
        self._klaar(moment, wie, reden, uitkomst, opdracht)

    @callback
    def _klaar(self, moment: str, wie: Wie, reden: str, uitkomst: str, opdracht: Opdracht | None) -> None:
        self.laatste = {
            "tijd": dt_util.now().isoformat(),
            "moment": moment,
            "persoon": wie.naam,
            "reden": reden,
            "uitkomst": uitkomst,
            "opdracht": opdracht.tekst if opdracht else None,
            "reserve": opdracht.reserve if opdracht else None,
            "route": [f"{r['naam']}: {r['bijdrage']}" for r in opdracht.route] if opdracht else [],
        }
        _LOGGER.info("Begroeting %s voor %s (%s): %s", moment, wie.naam, reden, uitkomst)
        if uitkomst.startswith("overgeslagen"):
            soort = OVERGESLAGEN
        elif uitkomst.startswith(("fout", "niet gesproken")):
            soort = FOUT
        else:
            soort = BEGROET
        route = " › ".join(r["naam"] for r in opdracht.route) if opdracht else ""
        self._log(
            soort, f"{moment}groet ({reden}) → {uitkomst}" + (f" · route: {route}" if route else ""), wie.naam, moment
        )
        async_dispatcher_send(self.hass, SIGNAAL_BIJGEWERKT)

    # ------------------------------------------------------------------
    # Proefbegroeting
    # ------------------------------------------------------------------

    async def proef(
        self,
        moment: str,
        naam: str,
        spreken: bool,
        sterrenbeeld: dict[str, Any] | None = None,
        speaker: str | None = None,
    ) -> dict[str, Any]:
        """Een proef. speaker: None = zoals het einde van de route, "tablet" of een media_player."""
        nu = dt_util.now()
        # "Robert en Salina" proeft de nachtwens voor twee.
        gevonden = [self.persoon_bij_naam(deel.strip()) for deel in naam.split(" en ")]
        wie = self.wie_voor(gevonden) if gevonden and all(gevonden) else Wie(naam=naam)
        zone, labels = await self._herkomst(wie.naam, nu)
        opdracht = await self.maker.maak(moment, wie, nu, herkomst=zone, labels=labels, sterrenbeeld=sterrenbeeld)
        mo = self.moment_opties(moment)
        luisteren = (
            mo.get(CONF_LUISTEREN) == LUISTEREN_BIJ_VRAAG
            and opdracht.luisteren_bij_vraag
            and not opdracht.geen_luisteren
        )
        doel = speaker_voor(mo, speaker if speaker else opdracht.speaker)
        if doel:
            luisteren = False  # alleen de wandtablet kan luisteren
        uitkomst = "niet uitgesproken (proef)"
        if spreken:
            if speler := speelt_muziek(self.hass, mo, doel):
                uitkomst = f"overgeslagen: er speelt muziek op {speler}"
            else:
                uitkomst = await spreek(self.hass, self.opties, doel, opdracht.tekst, opdracht.reserve, luisteren)
        return {
            "moment": moment,
            "persoon": wie.naam,
            "route": opdracht.route,
            "opdracht": opdracht.tekst,
            "reserve": opdracht.reserve,
            "luisteren": luisteren,
            "speaker": doel or "wandtablet",
            "uitkomst": uitkomst,
        }
