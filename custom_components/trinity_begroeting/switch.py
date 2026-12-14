"""Schakelaar Begroetingen: alle begroetingen in één keer aan of uit."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.helpers.restore_state import RestoreEntity

from . import BegroetingEntry
from .sensor import apparaat


async def async_setup_entry(
    hass: HomeAssistant, entry: BegroetingEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    async_add_entities([BegroetingenAan(entry)])


class BegroetingenAan(SwitchEntity, RestoreEntity):
    _attr_has_entity_name = True
    _attr_translation_key = "aan"
    _attr_should_poll = False

    def __init__(self, entry: BegroetingEntry) -> None:
        self._motor = entry.runtime_data.motor
        self._attr_unique_id = f"{entry.entry_id}_aan"
        self._attr_device_info = apparaat(entry)

    async def async_added_to_hass(self) -> None:
        vorige = await self.async_get_last_state()
        if vorige is not None:
            self._motor.aan = vorige.state != "off"

    @property
    def is_on(self) -> bool:
        return self._motor.aan

    async def async_turn_on(self, **kwargs: Any) -> None:
        self._motor.aan = True
        self.async_write_ha_state()

    async def async_turn_off(self, **kwargs: Any) -> None:
        self._motor.aan = False
        self.async_write_ha_state()
