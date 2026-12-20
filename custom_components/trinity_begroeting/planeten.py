"""Planeten: de gegevens voor de sterren. Elke planeet haalt iets op of rekent iets uit."""

from __future__ import annotations

import logging
import re
from collections import defaultdict
from datetime import date, datetime, timedelta
from statistics import mean
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import label_registry as lr
from homeassistant.util import slugify
from homeassistant.util import dt as dt_util

from .const import (
    CONF_BASIS_W,
    CONF_BATTERIJ,
    CONF_BOILER_LITERS,
    CONF_BOILER_TEMP,
    CONF_BOILER_VERMOGEN,
    CONF_EXPORT,
    CONF_HERKOMST_MINUTEN,
    CONF_HERKOMST_TELT,
    CONF_IMPORT,
    CONF_KOKEN_W,
    CONF_NEGEREN,
    CONF_OMVORMER_STATUS,
    CONF_OPBRENGST,
    CONF_SENSOR_UREN,
    CONF_VAATWASSER_W,
    CONF_WASMACHINE_W,
    CONF_WEER,
    CONF_ZON_ONDER,
    CONF_ZON_START,
    STANDAARD_ENERGIE,
    STANDAARD_PLAATSEN,
    STANDAARD_SENSOREN,
)
from .opslag import Opslag
from .zonadvies import Apparaat, advies, boiler_nodig_wh

_LOGGER = logging.getLogger(__name__)

WEERSOORTEN = {
    "sunny": "zonnig",
    "clear-night": "helder",
    "partlycloudy": "half bewolkt",
    "cloudy": "bewolkt",
    "rainy": "regenachtig",
    "pouring": "zware regen",
    "lightning": "onweer",
    "lightning-rainy": "onweer met regen",
    "snowy": "sneeuw",
    "snowy-rainy": "natte sneeuw",
    "hail": "hagel",
    "fog": "mistig",
    "windy": "winderig",
    "windy-variant": "winderig en bewolkt",
    "exceptional": "uitzonderlijk weer",
}
NATTE_SOORTEN = ("rainy", "pouring", "lightning-rainy", "snowy", "snowy-rainy", "hail", "fog")
DAGNAMEN = ("maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag", "zondag")
MAX_BESCHRIJVING = 500
STORINGSWOORDEN = ("fout", "error", "fault", "fehler", "störung", "storing")
MAX_LIJST = 6  # langere lijsten maken de opdracht te lang; Trinity noemt dan de eerste en het aantal


def _getal(waarde: Any) -> float | None:
    try:
        return float(waarde)
    except (TypeError, ValueError):
        return None


def zone_id_voor(hass: HomeAssistant, naam: str) -> str | None:
    """De zone bij de naam die de persoon als staat heeft (zoals "massagepraktijk")."""
    for staat in hass.states.async_all("zone"):
        if staat.name.strip().lower() == naam.strip().lower():
            return staat.entity_id
    kandidaat = f"zone.{slugify(naam)}"
    return kandidaat if hass.states.get(kandidaat) else None


def zone_labels(hass: HomeAssistant, zone_id: str | None) -> list[dict[str, str]]:
    """De labels van een zone, met de beschrijving die in Home Assistant bij het label staat."""
    if not zone_id:
        return []
    entry = er.async_get(hass).async_get(zone_id)
    if entry is None:
        return []
    register = lr.async_get(hass)
    uit = []
    for label_id in sorted(entry.labels):
        label = register.async_get_label(label_id)
        if label is not None:
            regels = [" ".join(regel.split()) for regel in (label.description or "").splitlines()]
            beschrijving = "; ".join(regel for regel in regels if regel)[:MAX_BESCHRIJVING]
            uit.append({"naam": label.name, "beschrijving": beschrijving})
    return uit


def duur_tekst(minuten: int) -> str:
    if minuten < 60:
        return f"{minuten} minuten"
    halve = round(minuten / 30) / 2
    tekst = f"{halve:g}".replace(".", ",")
    return f"{tekst} uur"


AAN_UIT = {
    "on": "aan",
    "off": "uit",
    "unavailable": "onbereikbaar",
    "unknown": "onbekend",
    "home": "thuis",
    "not_home": "weg",
    "open": "open",
    "closed": "dicht",
}


def waarde_tekst(hass: HomeAssistant, entity_id: str) -> str:
    """De stand van een entiteit zoals je hem uitspreekt: '21.5 °C', 'aan', 'klaar'."""
    staat = hass.states.get(entity_id)
    if staat is None:
        return "onbekend"
    eenheid = staat.attributes.get("unit_of_measurement")
    if _getal(staat.state) is not None:
        return f"{staat.state} {eenheid}".strip() if eenheid else staat.state
    return AAN_UIT.get(staat.state, staat.state)


def _kap(lijst: list[str]) -> list[str]:
    if len(lijst) <= MAX_LIJST:
        return lijst
    return [*lijst[:MAX_LIJST], f"en nog {len(lijst) - MAX_LIJST} andere"]


def _rond(waarde: float | None, cijfers: int = 0) -> float | int | None:
    if waarde is None:
        return None
    return round(waarde) if cijfers == 0 else round(waarde, cijfers)


class Planeten:
    """Haalt per begroeting de gegevens op die de planeten op de route nodig hebben."""

    def __init__(self, hass: HomeAssistant, opties: dict[str, Any], opslag: Opslag) -> None:
        self.hass = hass
        self.opties = opties
        self.opslag = opslag

    def _optie(self, sleutel: str) -> Any:
        if sleutel in self.opties and self.opties[sleutel] not in (None, ""):
            return self.opties[sleutel]
        return STANDAARD_ENERGIE.get(sleutel, STANDAARD_SENSOREN.get(sleutel))

    def _plaats(self, sleutel: str) -> Any:
        waarde = self.opties.get(sleutel)
        return STANDAARD_PLAATSEN[sleutel] if waarde in (None, "") else waarde

    def _staat_getal(self, entity_id: str | None) -> float | None:
        if not entity_id:
            return None
        staat = self.hass.states.get(entity_id)
        return _getal(staat.state) if staat else None

    def eigen(self, lichaam: dict[str, Any]) -> tuple[dict[str, Any], str]:
        """Een eigen planeet: zelfgekozen entiteiten, elk onder een eigen woord."""
        from .sterrenbeelden import slug

        waarden = {
            slug(e["woord"]): waarde_tekst(self.hass, e["entity_id"])
            for e in lichaam.get("entiteiten") or []
            if e.get("entity_id") and e.get("woord")
        }
        samenvatting = ", ".join(f"{w} = {t}" for w, t in waarden.items()) or "geen entiteiten"
        return {slug(lichaam.get("naam") or "eigen"): waarden}, samenvatting

    async def haal(self, bron: str, persoon: str, nu: datetime) -> tuple[dict[str, Any], str]:
        """De gegevens voor de sterren (variabelen) en een korte samenvatting voor de proefbegroeting."""
        try:
            return await getattr(self, f"_{bron}")(persoon, nu)
        except Exception as fout:  # noqa: BLE001 - één planeet mag de begroeting niet stoppen
            _LOGGER.warning("Planeet %s kon zijn gegevens niet ophalen: %s", bron, fout)
            return {}, f"fout: {fout}"

    # Weer

    async def _weer(self, persoon: str, nu: datetime) -> tuple[dict[str, Any], str]:
        entity = self.opties.get(CONF_WEER)
        leeg = {"weer": {"soort": None, "nu": None, "laag": None, "hoog": None, "regen": None}, "glad": False}
        if not entity:
            return leeg, "geen weer ingesteld"
        antwoord = await self.hass.services.async_call(
            "weather",
            "get_forecasts",
            {"type": "daily"},
            target={"entity_id": entity},
            blocking=True,
            return_response=True,
        )
        voorspelling = (antwoord or {}).get(entity, {}).get("forecast") or []
        dag = voorspelling[0] if voorspelling else {}
        staat = self.hass.states.get(entity)
        soort_en = dag.get("condition") or (staat.state if staat else None)
        laag = _getal(dag.get("templow"))
        regen = _getal(dag.get("precipitation_probability"))
        nat = soort_en in NATTE_SOORTEN or (regen or 0) >= 40 or (_getal(dag.get("precipitation")) or 0) > 0.2
        weer = {
            "soort": WEERSOORTEN.get(soort_en, soort_en),
            "nu": _rond(_getal(staat.attributes.get("temperature")) if staat else None),
            "laag": _rond(laag),
            "hoog": _rond(_getal(dag.get("temperature"))),
            "regen": _rond(regen),
        }
        glad = laag is not None and laag <= 1 and nat
        samenvatting = f"{weer['soort']}, {weer['laag']} tot {weer['hoog']} graden" + (
            ", glad" if glad else ", niet glad"
        )
        return {"weer": weer, "glad": glad}, samenvatting

    # Zon en boiler

    async def _zon_uren(self) -> list[tuple[datetime, float]]:
        try:
            from homeassistant.components.forecast_solar.energy import async_get_solar_forecast
        except ImportError:
            return []
        per_uur: dict[datetime, float] = defaultdict(float)
        for entry in self.hass.config_entries.async_entries("forecast_solar"):
            data = await async_get_solar_forecast(self.hass, entry.entry_id)
            for tijd, wh in ((data or {}).get("wh_hours") or {}).items():
                moment = dt_util.parse_datetime(tijd)
                if moment is None:
                    continue
                moment = dt_util.as_local(moment).replace(minute=0, second=0, microsecond=0)
                per_uur[moment] += float(wh)
        return sorted(per_uur.items())

    async def _zon(self, persoon: str, nu: datetime) -> tuple[dict[str, Any], str]:
        uren = await self._zon_uren()
        temperatuur = self._staat_getal(self.opties.get(CONF_BOILER_TEMP))
        grens = self._staat_getal(self.opties.get(CONF_ZON_ONDER)) or 48.0
        start_kw = self._staat_getal(self.opties.get(CONF_ZON_START)) or 2.5
        boiler_w = self._staat_getal(self.opties.get(CONF_BOILER_VERMOGEN)) or 2000.0
        nodig = boiler_nodig_wh(temperatuur, grens, float(self._optie(CONF_BOILER_LITERS)))
        apparaten = [
            Apparaat("wasmachine", float(self._optie(CONF_WASMACHINE_W)), 60),
            Apparaat("vaatwasser", float(self._optie(CONF_VAATWASSER_W)), 60),
        ]
        uitkomst = advies(
            uren,
            nu,
            float(self._optie(CONF_BASIS_W)),
            nodig,
            boiler_w,
            start_kw * 1000,
            apparaten,
            float(self._optie(CONF_KOKEN_W)),
        )
        vandaag = [(t, wh) for t, wh in uren if t.date() == nu.date()]
        uitkomst["vandaag_kwh"] = round(sum(wh for _, wh in vandaag) / 1000, 1) if vandaag else None
        uitkomst["piek"] = max(vandaag, key=lambda x: x[1])[0].strftime("%H:%M") if vandaag else None
        uitkomst["boiler_temp"] = _rond(temperatuur)
        if not uren:
            samenvatting = "geen voorspelling van Forecast.Solar"
        else:
            delen = [f"vandaag {uitkomst['vandaag_kwh']} kWh"]
            if uitkomst["boiler_eerst"]:
                delen.append(f"boiler eerst, klaar {uitkomst['boiler_klaar'] or 'niet vandaag'}")
            delen.append(f"wasmachine {uitkomst['wasmachine'] or 'niet'}")
            samenvatting = ", ".join(delen)
        return {"zon": uitkomst}, samenvatting

    # Verbruik

    async def _verbruik(self, persoon: str, nu: datetime) -> tuple[dict[str, Any], str]:
        leeg_week = {"vorige": None, "verschil_ervoor": None, "verschil_vorig_jaar": None, "eigen_zon": None}
        leeg = {"gisteren": None, "verschil": None, "eigen_zon": None, "dag": None, "week": leeg_week}
        imp, exp, opb = (self.opties.get(c) for c in (CONF_IMPORT, CONF_EXPORT, CONF_OPBRENGST))
        if not imp:
            return {"verbruik": leeg}, "geen P1-meter ingesteld"
        from homeassistant.components.recorder import get_instance
        from homeassistant.components.recorder.statistics import statistics_during_period

        ids = {i for i in (imp, exp, opb) if i}
        begin = dt_util.start_of_local_day(nu) - timedelta(days=400)
        rijen = await get_instance(self.hass).async_add_executor_job(
            statistics_during_period, self.hass, begin, None, ids, "day", None, {"change"}
        )

        def per_dag(entity: str | None) -> dict[date, float]:
            uit: dict[date, float] = {}
            for rij in rijen.get(entity or "", []):
                start = rij.get("start")
                dag = (
                    dt_util.as_local(dt_util.utc_from_timestamp(start)).date()
                    if isinstance(start, (int, float))
                    else None
                )
                if dag is not None and rij.get("change") is not None:
                    uit[dag] = float(rij["change"])
            return uit

        d_imp, d_exp, d_opb = per_dag(imp), per_dag(exp), per_dag(opb)

        def dag_verbruik(d: date) -> float | None:
            if d not in d_imp:
                return None
            return d_imp[d] + d_opb.get(d, 0.0) - d_exp.get(d, 0.0)

        def eigen_zon(dagen: list[date]) -> float | None:
            opbrengst = sum(d_opb.get(d, 0.0) for d in dagen)
            if opbrengst <= 0:
                return None
            return max(0.0, min(100.0, (opbrengst - sum(d_exp.get(d, 0.0) for d in dagen)) / opbrengst * 100))

        def week(maandag: date) -> float | None:
            waarden = [dag_verbruik(maandag + timedelta(days=i)) for i in range(7)]
            bekend = [w for w in waarden if w is not None]
            return sum(bekend) if len(bekend) >= 6 else None

        def verschil(a: float | None, b: float | None) -> int | None:
            if a is None or not b:
                return None
            return round((a / b - 1) * 100)

        vandaag = nu.date()
        gisteren = vandaag - timedelta(days=1)
        g = dag_verbruik(gisteren)
        eerder = [dag_verbruik(gisteren - timedelta(days=7 * k)) for k in range(1, 5)]
        eerder = [w for w in eerder if w is not None]
        normaal = mean(eerder) if eerder else None

        maandag = vandaag - timedelta(days=vandaag.weekday()) - timedelta(days=7)
        vorige = week(maandag)
        verbruik = {
            "gisteren": _rond(g, 1),
            "verschil": verschil(g, normaal),
            "eigen_zon": _rond(eigen_zon([gisteren])),
            "dag": DAGNAMEN[gisteren.weekday()],
            "week": {
                "vorige": _rond(vorige, 1),
                "verschil_ervoor": verschil(vorige, week(maandag - timedelta(days=7))),
                "verschil_vorig_jaar": verschil(vorige, week(maandag - timedelta(days=364))),
                "eigen_zon": _rond(eigen_zon([maandag + timedelta(days=i) for i in range(7)])),
            },
        }
        samenvatting = f"gisteren {verbruik['gisteren']} kWh" + (
            f", {verbruik['verschil']:+d} % t.o.v. normaal" if verbruik["verschil"] is not None else ""
        )
        return {"verbruik": verbruik}, samenvatting

    # Herkomst: de laatste plek met een label waar iemand lang genoeg was

    async def _herkomst(self, persoon: str, nu: datetime) -> tuple[dict[str, Any], str]:
        leeg = dict(LEGE_GEGEVENS["herkomst"])
        info = self.opslag.herkomst(persoon)
        if not info:
            return {"herkomst": leeg}, "geen plek"
        binnen = dt_util.parse_datetime(info["binnen"])
        verlaten = dt_util.parse_datetime(info["verlaten"])
        if binnen is None or verlaten is None:
            return {"herkomst": leeg}, "geen plek"
        minimaal = timedelta(minutes=float(self._plaats(CONF_HERKOMST_MINUTEN)))
        telt = timedelta(minutes=float(self._plaats(CONF_HERKOMST_TELT)))
        if verlaten - binnen < minimaal:
            return {"herkomst": leeg}, f"{info['zone']}: te kort"
        if nu - verlaten > telt:
            return {"herkomst": leeg}, f"{info['zone']}: te lang geleden"
        labels = zone_labels(self.hass, info.get("zone_id") or zone_id_voor(self.hass, info["zone"]))
        if not labels:
            return {"herkomst": leeg}, f"{info['zone']}: geen label, overgeslagen"
        minuten = round((verlaten - binnen).total_seconds() / 60)
        herkomst = {
            "zone": info["zone"],
            "naam": info["zone"],
            "minuten": minuten,
            "duur": duur_tekst(minuten),
            "minuten_geleden": round((nu - verlaten).total_seconds() / 60),
            "labels": [label["naam"] for label in labels],
            "beschrijving": "; ".join(
                f"{label['naam']}: {label['beschrijving']}" if label["beschrijving"] else label["naam"]
                for label in labels
            ),
        }
        return {"herkomst": herkomst}, f"komt van {info['zone']} ({', '.join(herkomst['labels'])})"

    # Planten

    async def _planten(self, persoon: str, nu: datetime) -> tuple[dict[str, Any], str]:
        def naam(tekst: str) -> str:
            return re.sub(r"^\d+\s+", "", tekst).strip()

        lijst: list[str] = []
        for staat in self.hass.states.async_all("plant"):
            if staat.state == "problem":
                lijst.append(naam(staat.name))
        for staat in self.hass.states.async_all("sensor"):
            if not staat.entity_id.endswith("_next_watering"):
                continue
            moment = dt_util.parse_datetime(staat.state) or None
            dag = dt_util.as_local(moment).date() if moment else dt_util.parse_date(staat.state)
            if dag is not None and dag <= nu.date():
                plant = naam(re.sub(r"\s*next watering\s*$", "", staat.name, flags=re.IGNORECASE))
                tekst = f"{plant} (water geven)"
                if plant not in lijst and tekst not in lijst:
                    lijst.append(tekst)
        return {"planten": {"lijst": _kap(lijst)}}, f"{len(lijst)} met aandacht" if lijst else "alles goed"

    # Sensoren

    async def _sensoren(self, persoon: str, nu: datetime) -> tuple[dict[str, Any], str]:
        uren = float(self._optie(CONF_SENSOR_UREN))
        drempel = float(self._optie(CONF_BATTERIJ))
        negeren = set(self.opties.get(CONF_NEGEREN) or [])
        ent = er.async_get(self.hass)
        dev = dr.async_get(self.hass)
        overslaan = ("mobile_app", "trinity")
        met_batterij = {
            e.device_id
            for e in ent.entities.values()
            if e.device_id and (e.device_class or e.original_device_class) == "battery"
        }
        gevonden: dict[str, str] = {}
        grens = dt_util.utcnow() - timedelta(hours=uren)
        for staat in self.hass.states.async_all():
            if staat.entity_id in negeren:
                continue
            entry = ent.async_get(staat.entity_id)
            if entry is None or entry.device_id is None or entry.platform in overslaan:
                continue
            apparaat = dev.async_get(entry.device_id)
            if apparaat is None or apparaat.id in negeren:
                continue
            naam = apparaat.name_by_user or apparaat.name or staat.name
            if staat.state == "unavailable" and staat.last_changed < grens and apparaat.id in met_batterij:
                gevonden.setdefault(naam, f"{naam} (reageert niet)")
            elif staat.attributes.get("device_class") == "battery":
                procent = _getal(staat.state)
                if procent is not None and procent < drempel:
                    gevonden[naam] = f"{naam} (batterij {round(procent)} %)"
        lijst = sorted(gevonden.values())
        return {"sensoren": {"lijst": _kap(lijst)}}, f"{len(lijst)} sensoren" if lijst else "alles reageert"

    # Meldingen

    async def _meldingen(self, persoon: str, nu: datetime) -> tuple[dict[str, Any], str]:
        lijst: list[str] = []
        try:
            from homeassistant.components.persistent_notification import _async_get_or_create_notifications

            for melding in _async_get_or_create_notifications(self.hass).values():
                titel = melding.get("title") or (melding.get("message") or "")[:80]
                if titel:
                    lijst.append(str(titel))
        except Exception:  # noqa: BLE001 - zonder meldingen gaat de rest gewoon door
            pass
        for staat in self.hass.states.async_all("binary_sensor"):
            if staat.attributes.get("device_class") == "problem" and staat.state == "on":
                lijst.append(staat.name)
        status_id = self.opties.get(CONF_OMVORMER_STATUS)
        status = self.hass.states.get(status_id) if status_id else None
        if status and any(woord in status.state.lower() for woord in STORINGSWOORDEN):
            lijst.append(f"omvormer: {status.state}")
        return {
            "meldingen": {"aantal": len(lijst), "lijst": _kap(lijst)}
        }, f"{len(lijst)} meldingen" if lijst else "geen meldingen"


LEGE_GEGEVENS: dict[str, Any] = {
    "weer": {"soort": None, "nu": None, "laag": None, "hoog": None, "regen": None},
    "glad": False,
    "zon": {
        "boiler_eerst": False,
        "boiler_klaar": None,
        "wasmachine": None,
        "vaatwasser": None,
        "koken_tot": None,
        "nog_kwh": None,
        "vandaag_kwh": None,
        "piek": None,
        "boiler_temp": None,
    },
    "verbruik": {
        "gisteren": None,
        "verschil": None,
        "eigen_zon": None,
        "dag": None,
        "week": {"vorige": None, "verschil_ervoor": None, "verschil_vorig_jaar": None, "eigen_zon": None},
    },
    "herkomst": {
        "zone": None,
        "naam": None,
        "minuten": None,
        "duur": None,
        "minuten_geleden": None,
        "labels": [],
        "beschrijving": "",
    },
    "planten": {"lijst": []},
    "sensoren": {"lijst": []},
    "meldingen": {"aantal": 0, "lijst": []},
}
