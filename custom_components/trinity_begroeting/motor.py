"""De motor: wanneer begint een moment, voor wie, en dan begroeten.

Ochtend: telefoon van de lader → beweging in de woonkamer of keuken → (staat het alarm aan) alarm uit op
de tablet → begroeten. Wie binnen een paar minuten na een ander opstaat, wordt niet begroet.

Middag en avond: alarm uit met een eigen code → die persoon, meteen. Thuis via de telefoon (of alarm uit via
de telefoon) → een deur zet de begroeting op scherp, beweging in de woonkamer of keuken start hem. Geen
beweging op tijd: blijft wachten tot de volgende deur. Komen twee mensen vlak na elkaar thuis, dan alleen de
eerste. Een kind alleen via de eigen code.

Eigen momenten (momenten.py) doen mee met dezelfde drie triggers en hebben voorrang op de vaste, of beginnen als
een entiteit verandert of op een vaste tijd.

Elke stap en elke reden om níet te begroeten komt in het logboek.

Nacht: het alarm gaat op Thuis (armed_home) → wie dan de telefoon aan de lader heeft, samen één nachtwens.
"""

from __future__ import annotations

import asyncio
import logging
import time
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from functools import partial
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.helpers.entity_registry import EVENT_ENTITY_REGISTRY_UPDATED
from homeassistant.core import CALLBACK_TYPE, Event, EventStateChangedData, HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.event import (
    async_track_point_in_time,
    async_track_state_change_event,
    async_track_time_change,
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
    CONF_MUZIEK_ANNULEREN,
    CONF_NAAM,
    CONF_ONDERWERPEN,
    CONF_PAUZE,
    CONF_PERSOON,
    CONF_PIR,
    CONF_PIR_MINUTEN,
    CONF_SAMEN_MINUTEN,
    CONF_SCHERP_MINUTEN,
    CONF_SPEAKER,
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
from .momenten import BASIS, BED, ENTITEIT, OPSTAAN, THUIS, TIJD, VAST, VERANDERT
from .opdracht import Opdracht, Opdrachtmaker, Wie
from .opslag import Opslag
from .planeten import Planeten, zone_id_voor
from . import bezoek, speakers
from .bezoek import BEZOEK
from .spreken import Doel, speaker_voor, speelt_muziek, spreek
from .sterrenbeelden import ALLE, DAGEN, PersoonInfo, voldoet
from .telefoon import aan_lader, laadsensoren
from .volume import Volume

_LOGGER = logging.getLogger(__name__)

ALARM_WACHT = timedelta(minutes=30)
THUIS_RECENT = timedelta(minutes=15)
DEUR_VERTRAGING = 10  # seconden: even binnen laten komen (alleen zonder bewegingssensor)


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
        self._moment_afmelden: list[CALLBACK_TYPE] = []
        self._bezig: set[str] = set()
        # Verwacht bezoek dat binnenkomt: sleutel -> {"deur", "code", "beweging": wanneer, "afmelden": timer}
        self._binnenkomst: dict[str, dict[str, Any]] = {}
        self._bezoek_afmelden: CALLBACK_TYPE | None = None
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
        self.herlaad_momenten()
        self.herlaad_bezoek()

    @callback
    def stop(self) -> None:
        for afmelden in self._afmelden:
            afmelden()
        self._afmelden.clear()
        for afmelden in self._scherp_timers.values():
            afmelden()
        self._scherp_timers.clear()
        for afmelden in self._moment_afmelden:
            afmelden()
        self._moment_afmelden.clear()
        if self._laad_afmelden:
            self._laad_afmelden()
            self._laad_afmelden = None
        for sleutel in list(self._binnenkomst):
            self._bezoek_vergeet(sleutel)
        if self._bezoek_afmelden:
            self._bezoek_afmelden()
            self._bezoek_afmelden = None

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
            titel = self.titel(moment) if moment else None
            self.logboek.schrijf(soort, tekst, persoon=persoon, moment=titel, entity=entity, van=van, naar=naar)

    def _waarom_niet_actief(self) -> str:
        if not self.aan:
            return "begroetingen staan uit (schakelaar Begroetingen)"
        return f"pauze staat aan ({self.opties.get(CONF_PAUZE)})"

    def wacht_nu(self, nu: datetime) -> list[dict[str, str]]:
        """Wie er op dit moment wacht, en waarop (voor de kop van het logboek)."""
        uit = []
        for naam, w in self._wacht.items():
            wat = "beweging" if w["stap"] == "pir" else "alarm uit"
            uit.append(
                {"naam": naam, "wat": f"{self.titel(w['moment'])}: wacht op {wat} tot {w['tot'].strftime('%H:%M')}"}
            )
        for naam, w in self._te_begroeten.items():
            if w["scherp"] and w["scherp"] >= nu:
                wat = f"op scherp tot {w['scherp'].strftime('%H:%M')}: wacht op beweging"
            else:
                wat = f"thuis sinds {w['sinds'].strftime('%H:%M')}: wacht op een deur"
            uit.append({"naam": naam, "wat": wat})
        for sleutel, b in self.opslag.bezoeken.items():
            if b["aan"] and bezoek.op_dag(b, nu.date()) and not bezoek.al_geweest(b, nu):
                stap = self._bezoek_mist(self._binnenkomst[sleutel]) if sleutel in self._binnenkomst else "een deur"
                uit.append({"naam": b["naam"], "wat": f"bezoek, verwacht {bezoek.wanneer(b)}: wacht op {stap}"})
        return uit

    @property
    def eigen(self) -> dict[str, dict[str, Any]]:
        return self.opslag.momenten

    def titel(self, moment: str) -> str:
        if b := self.opslag.bezoeken.get(moment):
            return f"bezoek {b['naam']}"
        return self.eigen[moment]["naam"] if moment in self.eigen else moment

    def trigger(self, moment: str) -> str:
        return self.eigen[moment]["trigger"] if moment in self.eigen else VAST[moment]

    def moment_opties(self, moment: str) -> dict[str, Any]:
        if (eigen := self.eigen.get(moment)) is None:
            return {**STANDAARD_MOMENTEN[moment], **(self.opties.get(moment) or {})}
        basis = self.moment_opties(BASIS[eigen["trigger"]])
        basis.pop(CONF_SPEAKER, None)  # een eigen moment kiest de speaker aan het einde van de lijn
        return {**basis, **eigen}

    def moment_voor(self, trigger: str, nu: datetime) -> str | None:
        """Het moment dat nu bij deze trigger hoort. Een eigen moment gaat voor een vast moment."""
        for moment in (*self.eigen, *VAST):
            if self.trigger(moment) == trigger and self.in_moment(moment, nu):
                return moment
        return None

    def moment_bij_naam(self, naam: str) -> str | None:
        """Een moment op sleutel of op naam (voor de acties)."""
        if self.opslag.bestaat(naam):
            return naam
        return next((m for m, e in self.eigen.items() if e["naam"].lower() == naam.strip().lower()), None)

    def al_begroet(self, moment: str, naam: str, nu: datetime) -> bool:
        if self.moment_opties(moment).get("herhaal") == "elke":
            return False
        return self.opslag.al_begroet(self.dag_van(moment, nu), moment, naam)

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
        for sleutel, b in self.opslag.bezoeken.items():
            if b["aan"] and bezoek.voorbij(b, nu):
                b["aan"] = False
                self._log(GEBEURTENIS, "het verwachte bezoek is voorbij en staat nu uit", b["naam"], sleutel)
                self.opslag.bewaar_later()
        for naam in [n for n, w in self._wacht.items() if w["tot"] < nu]:
            w = self._wacht.pop(naam)
            wat = "beweging in woonkamer of keuken" if w["stap"] == "pir" else "het alarm uit"
            self._log(
                OVERGESLAGEN, f"geen begroeting: niet op tijd {wat} (wachtte tot {w['tot']:%H:%M})", naam, w["moment"]
            )
        if self._te_begroeten and self._thuismoment(nu) is None:
            for naam in self._te_begroeten:
                self._log(OVERGESLAGEN, "de tijd voor thuiskomen is voorbij: niet meer wachten op binnenkomst", naam)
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
            if moment := self.moment_voor(OPSTAAN, nu):
                self._log(
                    GEBEURTENIS,
                    "telefoon van de lader",
                    persoon.naam,
                    moment,
                    event.data["entity_id"],
                    oud.state if oud else None,
                    nieuw.state if nieuw else None,
                )
            self.opgestaan(persoon, nu)

    @callback
    def opgestaan(self, persoon: Persoon, nu: datetime) -> None:
        moment = self.moment_voor(OPSTAAN, nu)
        if moment is None:
            return
        if not self.actief():
            self._log(OVERGESLAGEN, f"geen ochtendgroet: {self._waarom_niet_actief()}", persoon.naam, moment)
            return
        self._nieuwe_dag(nu)
        if self.al_begroet(moment, persoon.naam, nu):
            self._log(OVERGESLAGEN, "al begroet vanochtend", persoon.naam, moment)
            return
        tweede = timedelta(minutes=self.moment_opties(moment)[CONF_TWEEDE_MINUTEN])
        for naam, tijd in self._opgestaan.items():
            if naam != persoon.naam and naam not in self._overgeslagen and timedelta(0) <= nu - tijd < tweede:
                self._log(
                    OVERGESLAGEN,
                    f"geen ochtendgroet: opgestaan binnen {self.moment_opties(moment)[CONF_TWEEDE_MINUTEN]} min "
                    f"na {naam} (die is om {tijd:%H:%M} opgestaan)",
                    persoon.naam,
                    moment,
                )
                self._overgeslagen.add(persoon.naam)
                self._opgestaan[persoon.naam] = nu
                return
        self._opgestaan[persoon.naam] = nu
        if persoon.naam in self._overgeslagen:
            self._log(
                OVERGESLAGEN, "eerder vanochtend al overgeslagen (vlak na een ander opgestaan)", persoon.naam, moment
            )
            return
        if self.opties.get(CONF_PIR):
            minuten = self.moment_opties(moment)[CONF_PIR_MINUTEN]
            tot = nu + timedelta(minutes=minuten)
            self._wacht[persoon.naam] = {"moment": moment, "stap": "pir", "tot": tot, "op": nu}
            self._log(
                WACHT, f"opgestaan: wacht op beweging in woonkamer of keuken tot {tot:%H:%M}", persoon.naam, moment
            )
        else:
            self._na_beweging(moment, persoon, nu)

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
                moment = self._wacht[naam]["moment"]
                self._log(GEBEURTENIS, "beweging", naam, moment, entity, van, nieuw.state)
                self._na_beweging(moment, persoon, nu)
        self._binnengekomen(nu, entity, van)

    @callback
    def _na_beweging(self, moment: str, persoon: Persoon, nu: datetime) -> None:
        if self._alarm_staat() in UITGESCHAKELD_VANAF:
            op = self._wacht.get(persoon.naam, {}).get("op", nu)
            self._wacht[persoon.naam] = {"moment": moment, "stap": "alarm", "tot": nu + ALARM_WACHT, "op": op}
            self._log(
                WACHT,
                f"in huis, maar het alarm staat aan ({self._alarm_staat()}): wacht tot het uitgaat, uiterlijk "
                f"{nu + ALARM_WACHT:%H:%M}",
                persoon.naam,
                moment,
            )
            return
        self._wacht.pop(persoon.naam, None)
        self._start(moment, [persoon], nu, "opgestaan en in huis")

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
        if persoon is None and not systeem and self._bezoek_code(code, nu):
            return

        opstaan, thuis = self.moment_voor(OPSTAAN, nu), self.moment_voor(THUIS, nu)
        wachtenden = sorted((w["op"], n) for n, w in self._wacht.items() if w["tot"] >= nu)
        if opstaan and thuis:
            # Beide kunnen: wie wacht na het opstaan gaat voor, dan een eigen moment, dan de ochtend.
            wacht = persoon.naam in self._wacht if persoon else systeem and bool(wachtenden)
            if not wacht and opstaan not in self.eigen and thuis in self.eigen:
                opstaan = None

        if opstaan:
            if persoon:
                moment = self._wacht.pop(persoon.naam, {}).get("moment", opstaan)
                if persoon.naam not in self._overgeslagen:
                    self._start(moment, [persoon], nu, "alarm uit met de eigen code")
                else:
                    self._log(OVERGESLAGEN, "alarm uit, maar eerder vanochtend overgeslagen", persoon.naam, moment)
            elif systeem:
                if not wachtenden:
                    self._log(
                        OVERGESLAGEN, "alarm uit zonder code, maar niemand wacht op een ochtendgroet", moment=opstaan
                    )
                for _, naam in wachtenden:
                    moment = self._wacht.pop(naam)["moment"]
                    if p := self.persoon_bij_naam(naam):
                        self._start(moment, [p], nu, "opgestaan, alarm uit")
            else:
                self._start_gast(opstaan, code, nu)
            return

        if thuis:
            if persoon:
                self._start(thuis, [persoon], nu, "alarm uit met de eigen code")
            elif systeem:
                if net := self._net_thuis(thuis, nu):
                    self._wacht_op_binnenkomst(thuis, net, nu)
                else:
                    self._log(
                        OVERGESLAGEN,
                        f"alarm uit zonder code, maar niemand kwam de afgelopen {int(THUIS_RECENT.total_seconds() // 60)} "
                        "min thuis (of die is al begroet)",
                        moment=thuis,
                    )
            else:
                self._start_gast(thuis, code, nu)
            return
        if not self.moment_voor(BED, nu):
            self._log(OVERGESLAGEN, "alarm uit buiten de tijden van opstaan en thuiskomen")

    def _net_thuis(self, moment: str, nu: datetime) -> Persoon | None:
        """Wie het eerst thuiskwam en nog niet begroet is (komen jullie samen, dan de eerste)."""
        kandidaten = []
        for p in self.personen:
            staat = self.hass.states.get(p.persoon) if p.persoon else None
            if not p.kind and staat and staat.state == "home" and nu - staat.last_changed <= THUIS_RECENT:
                if not self.al_begroet(moment, p.naam, nu):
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
            self._log(OVERGESLAGEN, "thuis buiten de tijden voor thuiskomen: geen begroeting", persoon.naam)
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
        return self.moment_voor(THUIS, nu)

    def _scherp_tot(self, moment: str, nu: datetime) -> datetime:
        return nu + timedelta(minutes=float(self.moment_opties(moment)[CONF_SCHERP_MINUTEN]))

    @callback
    def _wacht_op_binnenkomst(self, moment: str, persoon: Persoon, nu: datetime) -> None:
        """Thuis, nog niet begroet. Een deur zet de begroeting op scherp, beweging binnen start hem."""
        if self.al_begroet(moment, persoon.naam, nu):
            self._log(OVERGESLAGEN, f"al begroet: {self.titel(moment)}", persoon.naam, moment)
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
        if nieuw is None or nieuw.state != "on":
            return
        nu = dt_util.now()
        oud = event.data["old_state"]
        self._bezoek_deur(nu, event.data["entity_id"], oud.state if oud else None)
        if not self._te_begroeten:
            return
        self._log(
            GEBEURTENIS, "deur open", entity=event.data["entity_id"], van=oud.state if oud else None, naar=nieuw.state
        )
        moment = self._thuismoment(nu)
        if moment is None:
            for naam in self._te_begroeten:
                self._log(OVERGESLAGEN, "deur open buiten de tijden voor thuiskomen: niet meer wachten", naam)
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
        moment = self.moment_voor(BED, nu)
        if moment is None:
            mo = self.moment_opties("nacht")
            self._log(OVERGESLAGEN, f"alarm op Thuis buiten de nacht ({str(mo[CONF_VAN])[:5]}–{str(mo[CONF_TOT])[:5]})")
            return
        if not self.actief():
            self._log(OVERGESLAGEN, f"geen nachtwens: {self._waarom_niet_actief()}", moment=moment)
            return
        aan_lader = [p for p in self.personen if not p.kind and self.aan_lader_nu(p)]
        for p in self.personen:
            if not p.kind and p not in aan_lader:
                staten = (
                    ", ".join(f"{e} = {_staat_van(self.hass, e)}" for e in self.laadsensoren_van(p))
                    or "geen laadsensor"
                )
                self._log(OVERGESLAGEN, f"telefoon niet aan de lader ({staten})", p.naam, moment)
        al = [p for p in aan_lader if self.al_begroet(moment, p.naam, nu)]
        for p in al:
            self._log(OVERGESLAGEN, "vannacht al een nachtwens gehad", p.naam, moment)
        aan_lader = [p for p in aan_lader if p not in al]
        if not aan_lader:
            return
        self._start(moment, aan_lader, nu, "naar bed")

    # ------------------------------------------------------------------
    # Eigen momenten: een entiteit die verandert, of een vaste tijd
    # ------------------------------------------------------------------

    @callback
    def herlaad_momenten(self) -> None:
        """Opnieuw luisteren, na een wijziging in het paneel."""
        for afmelden in self._moment_afmelden:
            afmelden()
        self._moment_afmelden.clear()
        for naam in [n for n, w in self._wacht.items() if not self.opslag.bestaat(w["moment"])]:
            del self._wacht[naam]
        for sleutel, m in self.eigen.items():
            if m["trigger"] == ENTITEIT:
                self._moment_afmelden.append(
                    async_track_state_change_event(self.hass, [m["entity"]], partial(self._bij_entiteit, sleutel))
                )
            elif m["trigger"] == TIJD:
                uur, minuut = (int(x) for x in m["tijd"].split(":")[:2])
                self._moment_afmelden.append(
                    async_track_time_change(self.hass, partial(self._bij_tijd, sleutel), uur, minuut, 0)
                )

    @callback
    def _bij_entiteit(self, sleutel: str, event: Event[EventStateChangedData]) -> None:
        m = self.eigen.get(sleutel)
        oud, nieuw = event.data["old_state"], event.data["new_state"]
        if m is None or oud is None or nieuw is None or oud.state == nieuw.state:
            return
        # Weer bereikbaar na een storing of herstart is geen echte verandering.
        if "unavailable" in (oud.state, nieuw.state) or nieuw.state == "unknown":
            return
        if m["op"] != VERANDERT:
            if oud.state == "unknown" or not voldoet(nieuw.state, m["op"], m["waarde"]):
                return
            if voldoet(oud.state, m["op"], m["waarde"]):
                return
        nu = dt_util.now()
        self._log(GEBEURTENIS, "entiteit veranderde", None, sleutel, event.data["entity_id"], oud.state, nieuw.state)
        if not self.in_moment(sleutel, nu):
            self._log(OVERGESLAGEN, "buiten de tijden of dagen van dit moment", moment=sleutel)
            return
        self._mededeling(sleutel, nu, f"{event.data['entity_id']} werd {nieuw.state}")

    @callback
    def _bij_tijd(self, sleutel: str, _nu: datetime) -> None:
        nu = dt_util.now()
        if sleutel in self.eigen and self.in_moment(sleutel, nu):
            self._mededeling(sleutel, nu, f"het is {nu:%H:%M}")

    @callback
    def _mededeling(self, sleutel: str, nu: datetime, reden: str) -> None:
        """Voor wie er thuis is, of voor de gekozen personen als die thuis zijn. Samen één begroeting."""
        if not self.actief():
            self._log(OVERGESLAGEN, self._waarom_niet_actief(), moment=sleutel)
            return
        if sleutel in self._bezig:
            self._log(OVERGESLAGEN, "de vorige keer is nog bezig", moment=sleutel)
            return

        def is_thuis(p: Persoon) -> bool:
            staat = self.hass.states.get(p.persoon) if p.persoon else None
            return staat is not None and staat.state == "home"

        thuis = [p for p in self.personen if is_thuis(p)]
        if gekozen := self.eigen[sleutel].get("wie"):
            # Wie geen telefoon heeft (een kind), hoort het als er iemand anders thuis is.
            wie = [p for p in self.personen if p.naam in gekozen and (p in thuis or (not p.persoon and thuis))]
            if not wie:
                self._log(OVERGESLAGEN, f"niet thuis: {', '.join(gekozen)}", moment=sleutel)
                return
        else:
            wie = thuis
            if not wie:
                self._log(OVERGESLAGEN, "er is niemand thuis", moment=sleutel)
                return
        self._start(sleutel, wie, nu, reden)

    # ------------------------------------------------------------------
    # Verwacht bezoek: een deur, de gastencode en beweging, terwijl er niemand thuis is
    # ------------------------------------------------------------------

    @callback
    def herlaad_bezoek(self) -> None:
        """Opnieuw luisteren, na een wijziging in het paneel."""
        if self._bezoek_afmelden:
            self._bezoek_afmelden()
            self._bezoek_afmelden = None
        for sleutel in list(self._binnenkomst):
            b = self.opslag.bezoeken.get(sleutel)
            if b is None or not b["aan"]:
                self._bezoek_vergeet(sleutel)
        if pir := self.bezoek_pir():
            self._bezoek_afmelden = async_track_state_change_event(self.hass, pir, self._bij_bezoek_pir)

    def bezoek_pir(self) -> list[str]:
        gekozen = self.opslag.bezoek_instellingen.get("pir")
        return list(self.opties.get(CONF_PIR) or []) if gekozen is None else list(gekozen)

    def bezoek_nu(self, nu: datetime) -> str | None:
        """Wie er nu verwacht wordt. Bij meer bezoek tegelijk: wie nog niet geweest is, met de kortste tijd."""
        kan = [(k, b) for k, b in self.opslag.bezoeken.items() if bezoek.nu_verwacht(b, nu)]

        def volgorde(x: tuple[str, dict[str, Any]]) -> tuple[bool, int]:
            return bezoek.al_geweest(x[1], nu), _minuten(x[1]["tot"]) - _minuten(x[1]["van"])

        return min(kan, key=volgorde)[0] if kan else None

    def _iemand_thuis(self) -> str | None:
        for p in self.personen:
            staat = self.hass.states.get(p.persoon) if p.persoon else None
            if staat is not None and staat.state == "home":
                return p.naam
        return None

    def _bezoek_mist(self, b: dict[str, Any]) -> str:
        mist = [
            wat
            for stap, wat in (("deur", "een deur"), ("code", "de gastencode"), ("beweging", "beweging"))
            if not b[stap]
        ]
        return " en ".join(mist)

    @callback
    def _bezoek_vergeet(self, sleutel: str) -> None:
        if (b := self._binnenkomst.pop(sleutel, None)) and b["afmelden"]:
            b["afmelden"]()

    @callback
    def _bezoek_stap(self, sleutel: str, stap: str, nu: datetime) -> None:
        """Eén van de drie stappen is gezet. Alle drie binnen de scherp-tijd: begroeten."""
        b = self._binnenkomst.setdefault(sleutel, {"deur": None, "code": None, "beweging": None, "afmelden": None})
        b[stap] = nu
        if self._bezoek_mist(b):
            if stap != "beweging":
                # De deur en de code geven elk opnieuw de tijd voor de volgende stap.
                if b["afmelden"]:
                    b["afmelden"]()
                tot = self._scherp_tot("middag", nu)
                self._log(
                    WACHT,
                    f"op scherp tot {tot:%H:%M}: wacht op {self._bezoek_mist(b)}",
                    self._bezoeknaam(sleutel),
                    sleutel,
                )
                b["afmelden"] = async_track_point_in_time(self.hass, partial(self._bezoek_te_laat, sleutel), tot)
            return
        self._bezoek_vergeet(sleutel)
        self.opslag.bezoeken[sleutel]["laatst"] = nu.isoformat()
        self.opslag.bewaar_later()
        self._bezig.add(sleutel)
        self.entry.async_create_background_task(self.hass, self._bezoek_begroet(sleutel), sleutel)

    def _bezoeknaam(self, sleutel: str) -> str:
        return self.opslag.bezoeken[sleutel]["naam"]

    @callback
    def _bezoek_te_laat(self, sleutel: str, _nu: datetime) -> None:
        b = self._binnenkomst.get(sleutel)
        if b is None:
            return
        b["afmelden"] = None
        tekst = f"geen begroeting: niet op tijd {self._bezoek_mist(b)}"
        if not b["code"] and self._alarm_staat() == "disarmed":
            tekst += ". Het alarm stond niet aan, dus er was geen code nodig"
        self._log(OVERGESLAGEN, tekst, self._bezoeknaam(sleutel), sleutel)
        self._bezoek_vergeet(sleutel)

    @callback
    def _bezoek_deur(self, nu: datetime, entity: str, van: str | None) -> None:
        sleutel = self.bezoek_nu(nu)
        if sleutel is None or bezoek.al_geweest(self.opslag.bezoeken[sleutel], nu):
            return
        naam = self._bezoeknaam(sleutel)
        if not self.actief():
            self._log(OVERGESLAGEN, f"deur open, maar {self._waarom_niet_actief()}", naam, sleutel)
        elif thuis := self._iemand_thuis():
            self._log(OVERGESLAGEN, f"deur open, maar {thuis} is thuis: dit is geen verwacht bezoek", naam, sleutel)
        else:
            self._log(GEBEURTENIS, "deur open", naam, sleutel, entity, van, "on")
            self._bezoek_stap(sleutel, "deur", nu)

    @callback
    def _bezoek_code(self, code: str, nu: datetime) -> bool:
        """De gastencode. Waar als dit bij verwacht bezoek hoort; anders volgt de gewone groet voor een gast."""
        if code.lower() != str(self.opslag.bezoek_instellingen.get("code") or "").strip().lower():
            return False
        sleutel = self.bezoek_nu(nu)
        if sleutel is None:
            self._log(OVERGESLAGEN, "gastencode, maar er wordt nu niemand verwacht: gewone groet voor een gast", code)
            return False
        naam = self._bezoeknaam(sleutel)
        if thuis := self._iemand_thuis():
            self._log(OVERGESLAGEN, f"gastencode, maar {thuis} is thuis: gewone groet voor een gast", naam, sleutel)
            return False
        if bezoek.al_geweest(self.opslag.bezoeken[sleutel], nu):
            self._log(OVERGESLAGEN, "gastencode, maar dit bezoek is al begroet", naam, sleutel)
            return True
        self._log(GEBEURTENIS, f"alarm uit met de gastencode ({code})", naam, sleutel)
        self._bezoek_stap(sleutel, "code", nu)
        return True

    @callback
    def _bij_bezoek_pir(self, event: Event[EventStateChangedData]) -> None:
        oud, nieuw = event.data["old_state"], event.data["new_state"]
        if nieuw is None or nieuw.state != "on" or (oud is not None and oud.state == "on"):
            return
        # Alleen na een deur: een huisdier dat rondloopt begint geen bezoek.
        for sleutel, b in list(self._binnenkomst.items()):
            if b["deur"] and not b["beweging"]:
                self._log(
                    GEBEURTENIS,
                    "beweging",
                    self._bezoeknaam(sleutel),
                    sleutel,
                    event.data["entity_id"],
                    oud.state if oud else None,
                    "on",
                )
                self._bezoek_stap(sleutel, "beweging", dt_util.now())

    async def _bezoek_opdracht(self, sleutel: str, b: dict[str, Any]) -> Opdracht:
        return await self.maker.maak(
            sleutel,
            Wie(naam=b["naam"]),
            dt_util.now(),
            sterrenbeeld=bezoek.sterrenbeeld(b),
            titel=f"bezoek {b['naam']}",
            trigger=BEZOEK,
        )

    async def _bezoek_begroet(self, sleutel: str) -> None:
        b = dict(self.opslag.bezoeken[sleutel])
        wie, reden = Wie(naam=b["naam"]), "deur, gastencode en beweging"
        try:
            opdracht = await self._bezoek_opdracht(sleutel, b)
            uitkomst = await self._bezoek_spreek(opdracht)
            self._klaar(sleutel, wie, reden, uitkomst, opdracht)
            if b["melding"]:
                await self._bezoek_melding(sleutel, b, uitkomst)
        except Exception as fout:  # noqa: BLE001 - in het logboek, niet crashen
            _LOGGER.exception("Bezoek %s begroeten ging mis", b["naam"])
            self._log(FOUT, f"begroeting ({reden}) ging mis: {type(fout).__name__}: {fout}", b["naam"], sleutel)
        finally:
            self._bezig.discard(sleutel)

    async def _bezoek_spreek(self, opdracht: Opdracht) -> str:
        doelen, stil = self._doelen({}, opdracht)
        if not doelen:
            return stil
        async with self._spreek_slot:
            if (wachten := self._vrij_vanaf - time.monotonic()) > 0:
                await asyncio.sleep(wachten)
            uitkomst = await spreek(self.hass, self.opties, doelen, opdracht.tekst, opdracht.reserve, False)
            if any(not d.speaker for d in doelen):
                self._vrij_vanaf = time.monotonic() + WACHT_NA_TABLET
        return f"{uitkomst} · {stil}" if stil else uitkomst

    async def _bezoek_melding(self, sleutel: str, b: dict[str, Any], uitkomst: str) -> None:
        dienst = self.opslag.bezoek_instellingen.get("telefoon")
        if not dienst or not self.hass.services.has_service("notify", dienst):
            self._log(FOUT, "geen melding gestuurd: kies eerst een telefoon bij Bezoek", b["naam"], sleutel)
            return
        gelukt = not uitkomst.startswith(("fout", "niet gesproken", "overgeslagen"))
        await self.hass.services.async_call(
            "notify",
            dienst,
            {
                "title": f"{b['naam']} is binnen",
                "message": f"{dt_util.now():%H:%M} · "
                + ("Trinity heeft de boodschap doorgegeven." if gelukt else f"De begroeting lukte niet: {uitkomst}"),
            },
            blocking=False,
        )

    async def bezoek_proef(self, sleutel: str, b: dict[str, Any], spreken: bool) -> dict[str, Any]:
        opdracht = await self._bezoek_opdracht(sleutel, b)
        return {
            "opdracht": opdracht.tekst,
            "reserve": opdracht.reserve,
            "uitkomst": await self._bezoek_spreek(opdracht) if spreken else "niet uitgesproken (proef)",
        }

    # ------------------------------------------------------------------
    # Begroeten
    # ------------------------------------------------------------------

    @callback
    def _start(self, moment: str, personen: list[Persoon], nu: datetime, reden: str, vertraging: float = 0) -> None:
        dag = self.dag_van(moment, nu)
        al = [p for p in personen if self.al_begroet(moment, p.naam, nu)]
        for p in al:
            self._log(OVERGESLAGEN, f"al begroet: {self.titel(moment)}", p.naam, moment)
        personen = [p for p in personen if p not in al]
        if not personen:
            return
        for p in personen:
            self.opslag.markeer_begroet(dag, moment, p.naam)
            if self.trigger(moment) == THUIS:
                self._te_begroeten.pop(p.naam, None)
        wie = self.wie_voor(personen)
        self._bezig.add(moment)
        self.entry.async_create_background_task(
            self.hass, self._begroet(moment, wie, reden, vertraging), f"{moment} {wie.naam}"
        )

    @callback
    def _start_gast(self, moment: str, code: str, nu: datetime) -> None:
        dag = self.dag_van(moment, nu)
        if self.al_begroet(moment, code, nu):
            self._log(OVERGESLAGEN, f"gast-code {code!r} is al begroet: {self.titel(moment)}", code, moment)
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
        finally:
            self._bezig.discard(moment)

    def _doelen(self, mo: dict[str, Any], opdracht: Opdracht) -> tuple[list[Doel], str]:
        """Waar Trinity gaat spreken, elke plek één keer, en wat er (deels) wordt overgeslagen."""
        doelen: list[Doel] = []
        # Zwarte gaten eerst: komt een speaker ook bij 'alle' voor, dan telt zijn eigen einde, met geheugen.
        for keuze, volume in sorted(opdracht.eindes, key=lambda e: e[0] == ALLE):
            for plek in speakers.alle(self.hass, self.opslag) if keuze == ALLE else [keuze]:
                speaker = speaker_voor(mo, plek)
                if all(d.speaker != speaker for d in doelen):
                    doelen.append(Doel(speaker, volume))
        if not doelen:
            return [], "niet gesproken: er zijn geen speakers aangevinkt bij Alle speakers"
        muziek = {d.naam: s for d in doelen if (s := speelt_muziek(self.hass, mo, d.speaker))}
        stil = f"overgeslagen: er speelt muziek op {', '.join(muziek.values())}" if muziek else ""
        return [d for d in doelen if d.naam not in muziek], stil

    async def _begroet_echt(self, moment: str, wie: Wie, reden: str, vertraging: float) -> None:
        if vertraging:
            await asyncio.sleep(vertraging)
        nu = dt_util.now()
        mo = self.moment_opties(moment)
        zone, labels = await self._herkomst(wie.naam, nu)
        opdracht = await self.maker.maak(
            moment,
            wie,
            nu,
            herkomst=zone,
            labels=labels,
            titel=self.titel(moment),
            trigger=self.trigger(moment),
        )
        doelen, stil = self._doelen(mo, opdracht)
        if not doelen:
            self._klaar(moment, wie, reden, stil, opdracht)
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
                uitkomst = await spreek(self.hass, self.opties, doelen, opdracht.tekst, opdracht.reserve, luisteren)
            except Exception as fout:  # noqa: BLE001 - laten zien in de sensor, niet crashen
                _LOGGER.warning("Begroeting voor %s lukte niet: %s", wie.naam, fout)
                uitkomst = f"fout: {fout}"
            if stil:
                uitkomst += f" · {stil}"
            if any(not d.speaker for d in doelen):
                self._vrij_vanaf = time.monotonic() + WACHT_NA_TABLET
        self._klaar(moment, wie, reden, uitkomst, opdracht)

    @callback
    def _klaar(self, moment: str, wie: Wie, reden: str, uitkomst: str, opdracht: Opdracht | None) -> None:
        self.laatste = {
            "tijd": dt_util.now().isoformat(),
            "moment": self.titel(moment),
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
        elif uitkomst.startswith(("fout", "niet gesproken")) or " + fout" in uitkomst:
            soort = FOUT
        else:
            soort = BEGROET
        route = " › ".join(r["naam"] for r in opdracht.route) if opdracht else ""
        self._log(
            soort,
            f"{moment + 'groet' if moment in VAST else self.titel(moment)} ({reden}) → {uitkomst}"
            + (f" · route: {route}" if route else ""),
            wie.naam,
            moment,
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
        opdracht = await self.maker.maak(
            moment,
            wie,
            nu,
            herkomst=zone,
            labels=labels,
            sterrenbeeld=sterrenbeeld,
            titel=self.titel(moment),
            trigger=self.trigger(moment),
        )
        mo = self.moment_opties(moment)
        luisteren = (
            mo.get(CONF_LUISTEREN) == LUISTEREN_BIJ_VRAAG
            and opdracht.luisteren_bij_vraag
            and not opdracht.geen_luisteren
        )
        if speaker:
            # Zelf gekozen om op te testen: het volume van de zon, en daarna terug naar hoe het was.
            opdracht.eindes = [(speaker, Volume(zet=opdracht.eindes[0][1].zet))]
        alle, _ = self._doelen({**mo, CONF_MUZIEK_ANNULEREN: False}, opdracht)
        luisteren = luisteren and any(not d.speaker for d in alle)  # alleen de wandtablet kan luisteren
        uitkomst = "niet uitgesproken (proef)"
        if spreken:
            doelen, stil = self._doelen(mo, opdracht)
            if not doelen:
                uitkomst = stil
            else:
                # Niet door een andere begroeting heen: die zou het verkeerde volume onthouden.
                async with self._spreek_slot:
                    uitkomst = await spreek(self.hass, self.opties, doelen, opdracht.tekst, opdracht.reserve, luisteren)
                uitkomst += f" · {stil}" if stil else ""
        return {
            "moment": moment,
            "persoon": wie.naam,
            "route": opdracht.route,
            "opdracht": opdracht.tekst,
            "reserve": opdracht.reserve,
            "luisteren": luisteren,
            "speaker": " + ".join(d.naam for d in alle) or "geen speaker",
            "lijnen": opdracht.lijnen,
            "uitkomst": uitkomst,
        }
