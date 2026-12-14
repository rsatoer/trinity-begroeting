"""Sensor Laatste begroeting: wie, wanneer, en wat Trinity moest zeggen."""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import BegroetingEntry
from .const import DOMAIN, NAAM, SIGNAAL_BIJGEWERKT


def apparaat(entry: BegroetingEntry) -> DeviceInfo:
    return DeviceInfo(identifiers={(DOMAIN, entry.entry_id)}, name=NAAM, entry_type=DeviceEntryType.SERVICE)


async def async_setup_entry(
    hass: HomeAssistant, entry: BegroetingEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    async_add_entities([LaatsteBegroeting(entry)])


class LaatsteBegroeting(SensorEntity):
    _attr_has_entity_name = True
    _attr_translation_key = "laatste"
    _attr_should_poll = False

    def __init__(self, entry: BegroetingEntry) -> None:
        self._motor = entry.runtime_data.motor
        self._attr_unique_id = f"{entry.entry_id}_laatste"
        self._attr_device_info = apparaat(entry)

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(async_dispatcher_connect(self.hass, SIGNAAL_BIJGEWERKT, self._bijgewerkt))

    @callback
    def _bijgewerkt(self) -> None:
        self.async_write_ha_state()

    @property
    def native_value(self) -> str | None:
        laatste = self._motor.laatste
        if not laatste:
            return None
        return f"{laatste['persoon']} · {laatste['moment']}"[:255]

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        return self._motor.laatste
