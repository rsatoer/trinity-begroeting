"""De laadsensor vanzelf vinden via de persoon, ook na een nieuwe telefoon."""

from __future__ import annotations

from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.trinity_begroeting.telefoon import aan_lader, laadsensoren


def _telefoon(hass: HomeAssistant, naam: str, met_is_charging: bool) -> str:
    app = MockConfigEntry(domain="mobile_app")
    app.add_to_hass(hass)
    apparaat = dr.async_get(hass).async_get_or_create(config_entry_id=app.entry_id, identifiers={("mobile_app", naam)})
    reg = er.async_get(hass)
    tracker = reg.async_get_or_create(
        "device_tracker", "mobile_app", f"{naam}_tracker", device_id=apparaat.id, suggested_object_id=naam
    )
    reg.async_get_or_create(
        "sensor", "mobile_app", f"{naam}_charger", device_id=apparaat.id, suggested_object_id=f"{naam}_charger_type"
    )
    reg.async_get_or_create(
        "sensor", "mobile_app", f"{naam}_state", device_id=apparaat.id, suggested_object_id=f"{naam}_battery_state"
    )
    if met_is_charging:
        reg.async_get_or_create(
            "binary_sensor",
            "mobile_app",
            f"{naam}_charging",
            device_id=apparaat.id,
            suggested_object_id=f"{naam}_is_charging",
        )
    return tracker.entity_id


async def test_charger_type_als_er_geen_is_charging_is(hass: HomeAssistant) -> None:
    tracker = _telefoon(hass, "samsung_s25", met_is_charging=False)
    hass.states.async_set("person.salina", "home", {"device_trackers": [tracker]})
    assert laadsensoren(hass, "person.salina") == ["sensor.samsung_s25_charger_type"]


async def test_is_charging_gaat_voor_en_nieuwe_telefoon_volgt(hass: HomeAssistant) -> None:
    oud = _telefoon(hass, "motorola_signature", met_is_charging=True)
    hass.states.async_set("person.rsatoer", "home", {"device_trackers": [oud]})
    assert laadsensoren(hass, "person.rsatoer") == ["binary_sensor.motorola_signature_is_charging"]
    nieuw = _telefoon(hass, "pixel_11", met_is_charging=True)
    hass.states.async_set("person.rsatoer", "home", {"device_trackers": [nieuw]})
    assert laadsensoren(hass, "person.rsatoer") == ["binary_sensor.pixel_11_is_charging"]


async def test_aan_lader(hass: HomeAssistant) -> None:
    hass.states.async_set("binary_sensor.a_is_charging", "on")
    hass.states.async_set("sensor.b_charger_type", "none")
    hass.states.async_set("sensor.c_battery_state", "full")
    hass.states.async_set("sensor.d_charger_type", "unavailable")
    assert aan_lader(hass.states.get("binary_sensor.a_is_charging")) is True
    assert aan_lader(hass.states.get("sensor.b_charger_type")) is False
    assert aan_lader(hass.states.get("sensor.c_battery_state")) is True
    assert aan_lader(hass.states.get("sensor.d_charger_type")) is None
