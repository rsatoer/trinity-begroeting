"""Download diagnostics: de kop en het logboek, zodat je kunt zien waarom er (niet) begroet werd."""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .logboek import kop


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    gegevens = entry.runtime_data
    return {
        "kop": await kop(hass, gegevens.motor),
        "laatste_begroeting": gegevens.motor.laatste,
        "logboek": gegevens.logboek.lees(),
    }
