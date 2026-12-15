"""Vooraf invullen: de waarschijnlijke keuzes zoeken, zodat je minder hoeft te selecteren.

Alles is een voorstel: het staat ingevuld in het formulier en jij past aan wat niet klopt. Er staan geen
entity-namen van één huis in: de integratie herkent apparaten aan hun soort en aan de namen die integraties
en controllers zelf meegeven.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from typing import Any

from homeassistant.core import HomeAssistant, State
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .const import (
    CONF_ALARM,
    CONF_ASSISTENT,
    CONF_BOILER_TEMP,
    CONF_BOILER_VERMOGEN,
    CONF_DEUREN,
    CONF_EXPORT,
    CONF_IMPORT,
    CONF_OMVORMER_STATUS,
    CONF_OPBRENGST,
    CONF_PAUZE,
    CONF_PIR,
    CONF_SPEAKER,
    CONF_TABLET,
    CONF_TTS,
    CONF_WEER,
    CONF_ZON_ONDER,
    CONF_ZON_START,
)

BEWEGING = ("motion", "occupancy", "presence")
KEUKEN = ("keuken", "kitchen")
SLAAPKAMER = ("slaapkamer", "bedroom")
DAGVOORSPELLING = 1  # WeatherEntityFeature.FORECAST_DAILY


def _zelfde(tekst: str | None, *woorden: str) -> bool:
    tekst = (tekst or "").lower()
    return any(woord in tekst for woord in woorden)


def _enige_of(staten: list[State], voorkeur: Callable[[State], bool]) -> str | None:
    if len(staten) == 1:
        return staten[0].entity_id
    gekozen = [s for s in staten if voorkeur(s)]
    return gekozen[0].entity_id if gekozen else None


class Zoeker:
    """Zoekt in de staten en registers van Home Assistant."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.ent = er.async_get(hass)
        self.dev = dr.async_get(hass)
        self.area = ar.async_get(hass)

    def _platform(self, entity_id: str) -> str | None:
        entry = self.ent.async_get(entity_id)
        return entry.platform if entry else None

    def _gebied(self, entity_id: str) -> str | None:
        entry = self.ent.async_get(entity_id)
        if entry is None:
            return None
        if entry.area_id:
            return entry.area_id
        apparaat = self.dev.async_get(entry.device_id) if entry.device_id else None
        return apparaat.area_id if apparaat else None

    def _gebiedsnaam(self, entity_id: str) -> str:
        gebied_id = self._gebied(entity_id)
        gebied = self.area.async_get_area(gebied_id) if gebied_id else None
        return gebied.name if gebied else ""

    def _op_naam(self, domein: str, namen: Iterable[str], delen: Iterable[str]) -> str | None:
        """Een entity op de naam die de integratie meegeeft, of op een stuk van het entity_id."""
        namen = {n.lower() for n in namen}
        for entry in self.ent.entities.values():
            if entry.domain == domein and (entry.original_name or "").lower() in namen:
                return entry.entity_id
        for staat in self.hass.states.async_all(domein):
            if any(deel in staat.entity_id for deel in delen):
                return staat.entity_id
        return None

    def _eindigt_op(self, domein: str, einde: str, platform: str | None = None) -> str | None:
        kandidaten = [
            e
            for e in self.ent.entities.values()
            if e.domain == domein and e.entity_id.endswith(einde) and e.disabled_by is None
        ]
        if platform:
            eigen = [e for e in kandidaten if e.platform == platform]
            kandidaten = eigen or kandidaten
        return kandidaten[0].entity_id if kandidaten else None

    # Algemeen

    def tablet(self) -> str | None:
        trinity = [d for d in self.dev.devices.values() if any(i[0] == "trinity" for i in d.identifiers)]
        wandpaneel = [
            d
            for d in trinity
            if any(
                e.platform == "trinity" and e.domain == "switch" and e.translation_key == "scherm"
                for e in er.async_entries_for_device(self.ent, d.id)
            )
        ]
        keuze = wandpaneel or trinity
        return keuze[0].id if keuze else None

    def algemeen(self) -> dict[str, Any]:
        uit: dict[str, Any] = {}
        if tablet := self.tablet():
            uit[CONF_TABLET] = tablet
        alarmen = self.hass.states.async_all("alarm_control_panel")
        if alarm := _enige_of(alarmen, lambda s: self._platform(s.entity_id) == "alarmo"):
            uit[CONF_ALARM] = alarm
        weer = self.hass.states.async_all("weather")
        if w := _enige_of(weer, lambda s: bool(int(s.attributes.get("supported_features") or 0) & DAGVOORSPELLING)):
            uit[CONF_WEER] = w
        assistent = [s for s in self.hass.states.async_all("conversation") if _zelfde(s.name, "trinity")]
        if assistent:
            uit[CONF_ASSISTENT] = assistent[0].entity_id
        if tts := _enige_of(self.hass.states.async_all("tts"), lambda s: _zelfde(s.entity_id + s.name, "piper")):
            uit[CONF_TTS] = tts
        test = [s for s in self.hass.states.async_all("input_boolean") if "test" in s.entity_id]
        if test:
            uit[CONF_PAUZE] = test[0].entity_id
        return uit

    # Sensoren

    def sensoren(self, tablet: str | None = None) -> dict[str, Any]:
        tablet_gebied = None
        if tablet and (apparaat := self.dev.async_get(tablet)):
            tablet_gebied = apparaat.area_id
        beweging, deuren = [], []
        for staat in self.hass.states.async_all("binary_sensor"):
            klasse = staat.attributes.get("device_class")
            if klasse in BEWEGING:
                gebied = self._gebied(staat.entity_id)
                if (tablet_gebied and gebied == tablet_gebied) or _zelfde(self._gebiedsnaam(staat.entity_id), *KEUKEN):
                    beweging.append(staat.entity_id)
            elif klasse in ("door", "opening") and _zelfde(staat.entity_id + " " + staat.name, "deur", "door"):
                deuren.append(staat.entity_id)
        uit: dict[str, Any] = {}
        if beweging:
            uit[CONF_PIR] = sorted(beweging)
        if deuren:
            uit[CONF_DEUREN] = sorted(deuren)
        return uit

    # Energie en boiler

    def energie(self) -> dict[str, Any]:
        uit: dict[str, Any] = {}
        gevonden = {
            CONF_IMPORT: self._eindigt_op("sensor", "_energy_import", "homewizard"),
            CONF_EXPORT: self._eindigt_op("sensor", "_energy_export", "homewizard"),
            CONF_OPBRENGST: self._eindigt_op("sensor", "_total_yield", "sma"),
            CONF_BOILER_TEMP: self._op_naam("sensor", ["Boiler (S6)"], ["boiler_s6"]),
            CONF_BOILER_VERMOGEN: self._op_naam("sensor", ["Laadvermogen boiler (gemeten)"], ["laadvermogen_boiler"]),
            CONF_ZON_START: self._op_naam(
                "number", ["Zonneladen start bij teruglevering"], ["zonneladen_start_bij_teruglevering"]
            ),
            CONF_ZON_ONDER: self._op_naam(
                "number", ["Zonneladen alleen als boiler onder"], ["zonneladen_alleen_als_boiler_onder"]
            ),
        }
        if opbrengst := gevonden[CONF_OPBRENGST]:
            entry = self.ent.async_get(opbrengst)
            if entry and entry.device_id:
                status = [
                    e.entity_id
                    for e in er.async_entries_for_device(self.ent, entry.device_id)
                    if e.domain == "sensor" and e.entity_id.endswith("_status")
                ]
                if status:
                    gevonden[CONF_OMVORMER_STATUS] = status[0]
        uit.update({k: v for k, v in gevonden.items() if v})
        return uit

    # Momenten

    def nacht(self) -> dict[str, Any]:
        spelers = [
            s
            for s in self.hass.states.async_all("media_player")
            if _zelfde(self._gebiedsnaam(s.entity_id), *SLAAPKAMER)
        ]
        if not spelers:
            return {}
        cast = [s for s in spelers if self._platform(s.entity_id) == "cast"]
        return {CONF_SPEAKER: (cast or spelers)[0].entity_id}

    # Personen

    def personen(self) -> list[dict[str, Any]]:
        uit = []
        for staat in sorted(self.hass.states.async_all("person"), key=lambda s: s.name):
            uit.append(
                {
                    "naam": staat.name,
                    "persoon": staat.entity_id,
                    "alarmcode": staat.name,
                    "kind": False,
                    "onderwerpen": [],
                }
            )
        return uit


def aanvullen(huidig: dict[str, Any], voorstel: dict[str, Any]) -> dict[str, Any]:
    """Het voorstel alleen voor wat nog leeg is; wat je zelf koos, blijft staan."""
    uit = dict(huidig)
    for sleutel, waarde in voorstel.items():
        if uit.get(sleutel) in (None, "", []):
            uit[sleutel] = waarde
    return uit
