"""De telefoon van een persoon: welke sensor zegt of hij aan de lader ligt.

De integratie zoekt de laadsensor zelf via de persoon: de device_trackers van de persoon, het apparaat
achter elke tracker, en op dat apparaat de beste laadsensor. Bij een nieuwe telefoon hoeft er dus niets
omgezet te worden, zolang de nieuwe telefoon onder de persoon hangt.
"""

from __future__ import annotations

from homeassistant.core import HomeAssistant, State
from homeassistant.helpers import entity_registry as er

ONBEKEND = ("unknown", "unavailable", "")


def _rang(entry: er.RegistryEntry) -> int | None:
    """Hoe goed een entity als laadsensor is: lager is beter, None = geen laadsensor."""
    eid = entry.entity_id
    klasse = entry.device_class or entry.original_device_class
    if eid.startswith("binary_sensor.") and (klasse == "battery_charging" or eid.endswith("_is_charging")):
        return 0
    if eid.startswith("sensor.") and eid.endswith("_charger_type"):
        return 1
    if eid.startswith("sensor.") and eid.endswith("_battery_state"):
        return 2
    return None


def laadsensoren(hass: HomeAssistant, persoon: str | None) -> list[str]:
    """De laadsensor van elke telefoon die onder de persoon hangt."""
    if not persoon:
        return []
    staat = hass.states.get(persoon)
    if staat is None:
        return []
    register = er.async_get(hass)
    gevonden: list[str] = []
    for tracker in staat.attributes.get("device_trackers") or []:
        entry = register.async_get(tracker)
        if entry is None or entry.device_id is None:
            continue
        kandidaten = []
        for kandidaat in er.async_entries_for_device(register, entry.device_id):
            if kandidaat.disabled_by is not None:
                continue
            rang = _rang(kandidaat)
            if rang is not None:
                kandidaten.append((rang, kandidaat.entity_id))
        if kandidaten:
            gevonden.append(min(kandidaten)[1])
    return gevonden


def aan_lader(staat: State | None) -> bool | None:
    """Ligt de telefoon aan de lader? None als de sensor niets bruikbaars zegt (oude telefoon, geen verbinding)."""
    if staat is None or staat.state in ONBEKEND:
        return None
    waarde = staat.state.lower()
    if staat.entity_id.startswith("binary_sensor."):
        return waarde == "on"
    if staat.entity_id.endswith("_battery_state"):
        return waarde in ("charging", "full")
    return waarde != "none"
