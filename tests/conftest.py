"""Testopzet: Home Assistant met Trinity Begroeting, twee volwassenen en een kind."""

from __future__ import annotations

from types import MappingProxyType
from typing import Any

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant, ServiceCall, SupportsResponse
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import label_registry as lr

from custom_components.trinity_begroeting.const import DOMAIN

pytest_plugins = "pytest_homeassistant_custom_component"

ALARM = "alarm_control_panel.huis"
WEER = "weather.buienradar"
PIR = "binary_sensor.pir_woonkamer"
DEUR = "binary_sensor.voordeur_contact"
LADER_ROBERT = "binary_sensor.motorola_signature_is_charging"
LADER_SALINA = "sensor.samsung_s25_charger_type"


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    yield


@pytest.fixture(autouse=True)
def snel(monkeypatch: pytest.MonkeyPatch) -> None:
    """Geen wachttijden in de tests."""
    monkeypatch.setattr("custom_components.trinity_begroeting.motor.WACHT_NA_TABLET", 0)
    monkeypatch.setattr("custom_components.trinity_begroeting.motor.DEUR_VERTRAGING", 0)
    for naam, waarde in (("STAP", 0.01), ("WACHT_OP_START", 0.05), ("WACHT_OP_EINDE", 0.2), ("NA_EINDE", 0)):
        monkeypatch.setattr(f"custom_components.trinity_begroeting.volume.{naam}", waarde)


@pytest.fixture
async def tijdzone(hass: HomeAssistant) -> None:
    await hass.config.async_set_time_zone("Europe/Amsterdam")


@pytest.fixture
def vraag(hass: HomeAssistant) -> list[ServiceCall]:
    """Een nep-trinity.vraag die bijhoudt wat de tablet moest zeggen."""
    return async_mock_service(hass, "trinity", "vraag")


@pytest.fixture
def weer(hass: HomeAssistant) -> list[ServiceCall]:
    antwoord = {
        WEER: {
            "forecast": [{"condition": "partlycloudy", "templow": 5, "temperature": 9, "precipitation_probability": 10}]
        }
    }
    return async_mock_service(
        hass, "weather", "get_forecasts", response=antwoord, supports_response=SupportsResponse.ONLY
    )


def _persoon(naam: str, **data: Any) -> ConfigSubentryData:
    return ConfigSubentryData(
        data=MappingProxyType({"naam": naam, **data}),
        subentry_type="persoon",
        title=naam,
        unique_id=None,
    )


@pytest.fixture
def opties() -> dict[str, Any]:
    return {
        "tablet": "tablet-device-id",
        "alarm": ALARM,
        "weer": WEER,
        "pir": [PIR],
        "deuren": [DEUR],
        "sensor_uren": 6,
        "batterij_procent": 15,
        "boiler_liters": 200,
        "basis_w": 400,
        "wasmachine_w": 2000,
        "vaatwasser_w": 1800,
        "koken_w": 2500,
    }


@pytest.fixture
async def entry(hass: HomeAssistant, tijdzone: None, opties: dict[str, Any], vraag, weer) -> MockConfigEntry:
    hass.states.async_set(ALARM, "disarmed")
    hass.states.async_set(WEER, "partlycloudy", {"temperature": 6})
    hass.states.async_set(PIR, "off")
    hass.states.async_set(DEUR, "off")
    hass.states.async_set(LADER_ROBERT, "on")
    hass.states.async_set(LADER_SALINA, "ac")
    hass.states.async_set("person.rsatoer", "home")
    hass.states.async_set("person.salina", "home")
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Trinity Begroeting",
        data={},
        options=opties,
        subentries_data=[
            _persoon(
                "Robert",
                persoon="person.rsatoer",
                laadsensor=LADER_ROBERT,
                kind=False,
                onderwerpen=["verbruik", "meldingen", "planten", "sensoren", "herkomst", "grapje"],
            ),
            _persoon(
                "Salina",
                persoon="person.salina",
                laadsensor=LADER_SALINA,
                kind=False,
                onderwerpen=["zon_advies", "energie_week", "herkomst", "ideeen", "thee_weekend"],
            ),
            _persoon("Flinn", kind=True, onderwerpen=[]),
        ],
    )
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry


def zone(hass: HomeAssistant, naam: str, object_id: str, label: str | None = None, beschrijving: str = "") -> None:
    """Een zone op de kaart, eventueel met een label en de beschrijving van dat label."""
    register = er.async_get(hass)
    entry = register.async_get_or_create("zone", "zone", object_id, suggested_object_id=object_id)
    hass.states.async_set(entry.entity_id, "0", {"friendly_name": naam})
    if label:
        labels = lr.async_get(hass)
        gevonden = labels.async_get_label_by_name(label) or labels.async_create(label, description=beschrijving)
        register.async_update_entity(entry.entity_id, labels={gevonden.label_id})
