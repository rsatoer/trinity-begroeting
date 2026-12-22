"""Het logboek: wat er gebeurde, wat de integratie besloot en waarom.

Bewaart zeven dagen, ook na een herstart. De kop en de tekstversie zijn zo gemaakt dat iemand
die het logboek zonder uitleg leest (ook een assistent in een nieuw gesprek) snapt wat er speelt.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.const import __version__ as HA_VERSIE
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers.storage import Store
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from .const import (
    CONF_ALARM,
    CONF_ASSISTENT,
    CONF_DEUREN,
    CONF_NEGEREN,
    CONF_PAUZE,
    CONF_PIR,
    CONF_TABLET,
    CONF_TTS,
    DOMAIN,
)

if TYPE_CHECKING:
    from .motor import Motor

BEWAAR_DAGEN = 7
MAX_REGELS = 4000
SIGNAAL_LOGBOEK = f"{DOMAIN}_logboek"

# Soorten regels, in de volgorde waarin ze het meest zeggen.
GEBEURTENIS = "gebeurtenis"  # een sensor of persoon veranderde
WACHT = "wacht"  # de integratie wacht op een volgende stap
OVERGESLAGEN = "overgeslagen"  # bewust geen begroeting, met de reden
BEGROET = "begroet"  # een begroeting is verstuurd
FOUT = "fout"  # iets lukte niet
SOORTEN = (GEBEURTENIS, WACHT, OVERGESLAGEN, BEGROET, FOUT)


class Logboek:
    def __init__(self, hass: HomeAssistant, entry_id: str) -> None:
        self.hass = hass
        self._store: Store[dict[str, Any]] = Store(hass, 1, f"{DOMAIN}.{entry_id}.logboek")
        self.regels: list[dict[str, Any]] = []

    async def laad(self) -> None:
        data = await self._store.async_load() or {}
        self.regels = list(data.get("regels") or [])
        self._snoei(dt_util.now())

    async def bewaar(self) -> None:
        await self._store.async_save({"regels": self.regels})

    @callback
    def schrijf(
        self,
        soort: str,
        tekst: str,
        *,
        persoon: str | None = None,
        moment: str | None = None,
        entity: str | None = None,
        van: str | None = None,
        naar: str | None = None,
    ) -> None:
        nu = dt_util.now()
        regel: dict[str, Any] = {"t": nu.isoformat(timespec="seconds"), "soort": soort, "tekst": tekst}
        for sleutel, waarde in (("persoon", persoon), ("moment", moment), ("entity", entity)):
            if waarde:
                regel[sleutel] = waarde
        if van is not None or naar is not None:
            regel["van"], regel["naar"] = van, naar
        self.regels.append(regel)
        self._snoei(nu)
        self._store.async_delay_save(lambda: {"regels": self.regels}, 10)
        async_dispatcher_send(self.hass, SIGNAAL_LOGBOEK)

    def _snoei(self, nu: datetime) -> None:
        grens = (nu - timedelta(days=BEWAAR_DAGEN)).isoformat(timespec="seconds")
        self.regels = [r for r in self.regels if r["t"] >= grens][-MAX_REGELS:]

    def dagen(self) -> list[str]:
        return sorted({r["t"][:10] for r in self.regels}, reverse=True)

    def lees(self, dag: str | None = None, persoon: str | None = None) -> list[dict[str, Any]]:
        """Nieuwste bovenaan. Een filter op persoon laat de regels zonder persoon (alarm, deur) staan."""
        uit = [
            r
            for r in self.regels
            if (not dag or r["t"].startswith(dag)) and (not persoon or r.get("persoon") in (None, persoon))
        ]
        return list(reversed(uit))


def _staat(hass: HomeAssistant, entity: str | None) -> str | None:
    if not entity:
        return None
    staat = hass.states.get(entity)
    return staat.state if staat else "bestaat niet"


async def kop(hass: HomeAssistant, motor: Motor) -> dict[str, Any]:
    """Alles wat nodig is om het logboek te begrijpen: versies, instellingen en hoe alles er nu bij staat."""
    integratie = await async_get_integration(hass, DOMAIN)
    opties = motor.opties
    pauze = opties.get(CONF_PAUZE)
    nu = dt_util.now()
    return {
        "gemaakt": nu.isoformat(timespec="seconds"),
        "versie": str(integratie.version),
        "home_assistant": HA_VERSIE,
        "begroetingen_aan": motor.aan,
        "pauze": {"entity": pauze, "staat": _staat(hass, pauze)} if pauze else None,
        "alarm": {"entity": opties.get(CONF_ALARM), "staat": _staat(hass, opties.get(CONF_ALARM))},
        "beweging": {e: _staat(hass, e) for e in opties.get(CONF_PIR) or []},
        "deuren": {e: _staat(hass, e) for e in opties.get(CONF_DEUREN) or []},
        "tablet": opties.get(CONF_TABLET),
        "assistent": opties.get(CONF_ASSISTENT),
        "tts": opties.get(CONF_TTS),
        "negeren": opties.get(CONF_NEGEREN) or [],
        "momenten": {m: {k: v for k, v in motor.moment_opties(m).items()} for m in (*MOMENTEN_VOLGORDE, *motor.eigen)},
        "personen": [
            {
                "naam": p.naam,
                "kind": p.kind,
                "persoon": p.persoon,
                "staat": _staat(hass, p.persoon),
                "laadsensoren": {e: _staat(hass, e) for e in motor.laadsensoren_van(p)},
                "naam_alarmcode": p.alarmcode or p.naam,
                "onderwerpen": p.onderwerpen,
            }
            for p in motor.personen
        ],
        "wacht_nu": motor.wacht_nu(nu),
    }


MOMENTEN_VOLGORDE = ("ochtend", "middag", "avond", "nacht")


def _tijd(iso: str) -> str:
    return iso[11:19]


def regel_tekst(r: dict[str, Any], met_datum: bool = False) -> str:
    wie = " · ".join(x for x in (r.get("persoon"), r.get("moment")) if x)
    tijd = f"{r['t'][:10]} {_tijd(r['t'])}" if met_datum else _tijd(r["t"])
    stuk = f"{tijd}  [{r['soort']}]" + (f"  {wie}" if wie else "") + f"  {r['tekst']}"
    if r.get("entity"):
        overgang = f" {r.get('van')} → {r.get('naar')}" if "van" in r else ""
        stuk += f"  ({r['entity']}{overgang})"
    return stuk


def als_tekst(k: dict[str, Any], regels: list[dict[str, Any]], dag: str | None, persoon: str | None) -> str:
    """De tekst achter Kopieer: oudste regel bovenaan, zodat hij leest als een verhaal."""
    r: list[str] = [
        "Trinity Begroeting · logboek",
        f"Integratie {k['versie']} · Home Assistant {k['home_assistant']} · gemaakt {k['gemaakt']}",
        f"Dag: {dag or 'alle dagen'} · persoon: {persoon or 'iedereen'}",
        "",
        "Hoe het werkt: ochtend = telefoon van de lader, dan beweging, dan (als het aan stond) alarm uit. "
        "Middag/avond = alarm uit met eigen code (meteen), of thuis via de telefoon: een deur zet op scherp, "
        "beweging binnen start de begroeting; geen beweging = blijft wachten tot de volgende deur. "
        "Nacht = alarm naar armed_home; wie de telefoon aan de lader heeft krijgt de nachtwens. "
        "Eigen momenten hebben een trigger (opstaan, thuis, bed, entiteit, tijd) en gaan voor de vaste. "
        "'Doorgegeven aan de wandtablet' = de Trinity-app heeft de opdracht gekregen; was Trinity al in gesprek, "
        "dan slaat de app hem over.",
        "",
        f"Begroetingen aan: {'ja' if k['begroetingen_aan'] else 'NEE'}"
        + (f" · pauze {k['pauze']['entity']} = {k['pauze']['staat']}" if k.get("pauze") else ""),
        f"Alarm: {k['alarm']['entity']} = {k['alarm']['staat']}",
        "Beweging: " + (", ".join(f"{e} = {s}" for e, s in k["beweging"].items()) or "geen ingesteld"),
        "Deuren: " + (", ".join(f"{e} = {s}" for e, s in k["deuren"].items()) or "geen ingesteld"),
        f"Wandtablet: {k['tablet'] or 'niet ingesteld'} · assistent: {k['assistent'] or 'standaard'}"
        f" · tts: {k['tts'] or 'automatisch'}",
        "Momenten:",
    ]
    for m, mo in k["momenten"].items():
        extra = ", ".join(f"{s}={v}" for s, v in mo.items() if s not in ("van", "tot", "dagen", "naam"))
        r.append(
            f"  {mo.get('naam', m)}: {str(mo.get('van'))[:5]}–{str(mo.get('tot'))[:5]} {','.join(mo.get('dagen') or [])} · {extra}"
        )
    r.append("Personen:")
    for p in k["personen"]:
        lader = ", ".join(f"{e} = {s}" for e, s in p["laadsensoren"].items()) or "geen laadsensor"
        r.append(
            f"  {p['naam']}{' (kind)' if p['kind'] else ''}: "
            + (f"{p['persoon']} = {p['staat']}" if p["persoon"] else "geen persoon")
            + f" · {lader} · naam alarmcode: {p['naam_alarmcode']} · onderwerpen: {', '.join(p['onderwerpen']) or '-'}"
        )
    r.append("Wacht nu: " + (", ".join(f"{w['naam']} ({w['wat']})" for w in k["wacht_nu"]) or "niemand"))
    r.append("")
    r.append("Logboek (oudste bovenaan):")
    for regel in reversed(regels):
        r.append(regel_tekst(regel, met_datum=not dag))
    if not regels:
        r.append("(geen regels)")
    return "\n".join(r)
