"""Trinity Begroeting: Trinity begroet wie opstaat, thuiskomt of naar bed gaat."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType

from . import paneel
from .const import DOMAIN
from .logboek import Logboek
from .motor import Motor, personen_uit
from .opslag import Opslag
from .sterrenbeelden import MOMENTEN, controleer

_LOGGER = logging.getLogger(__name__)

PLATFORMS = [Platform.SENSOR, Platform.SWITCH]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

DIENST_PROEF = "proefbegroeting"
DIENST_EXPORT = "sterrenbeelden_exporteren"
DIENST_IMPORT = "sterrenbeelden_importeren"
DIENST_HERSTEL = "sterrenbeelden_herstellen"


@dataclass
class Gegevens:
    motor: Motor
    opslag: Opslag
    logboek: Logboek


type BegroetingEntry = ConfigEntry[Gegevens]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    _registreer_diensten(hass)
    await paneel.async_registreer_statisch(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: BegroetingEntry) -> bool:
    personen = personen_uit(entry)
    opslag = Opslag(hass, entry.entry_id)
    await opslag.laad([p.info() for p in personen])
    logboek = Logboek(hass, entry.entry_id)
    await logboek.laad()
    motor = Motor(hass, entry, opslag, logboek)
    entry.runtime_data = Gegevens(motor=motor, opslag=opslag, logboek=logboek)
    motor.start()
    entry.async_on_unload(motor.stop)
    entry.async_on_unload(entry.add_update_listener(_herlaad))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await paneel.async_toon_paneel(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: BegroetingEntry) -> bool:
    paneel.verberg_paneel(hass)
    await entry.runtime_data.logboek.bewaar()
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def _herlaad(hass: HomeAssistant, entry: BegroetingEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)


def _gegevens(hass: HomeAssistant) -> Gegevens:
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        return entry.runtime_data
    raise ServiceValidationError(
        "Trinity Begroeting is niet geladen.", translation_domain=DOMAIN, translation_key="niet_geladen"
    )


def _registreer_diensten(hass: HomeAssistant) -> None:
    async def proef(call: ServiceCall) -> ServiceResponse:
        gegevens = _gegevens(hass)
        moment = gegevens.motor.moment_bij_naam(call.data["moment"])
        if moment is None:
            raise ServiceValidationError(f"Onbekend moment '{call.data['moment']}'.")
        return await gegevens.motor.proef(moment, call.data["persoon"], call.data["spreken"])

    async def exporteer(call: ServiceCall) -> ServiceResponse:
        return {"sterrenbeelden": _gegevens(hass).opslag.data["sterrenbeelden"]}

    async def importeer(call: ServiceCall) -> None:
        gegevens = _gegevens(hass)
        nieuw: dict[str, Any] = call.data["sterrenbeelden"]
        if "sterrenbeelden" in nieuw and isinstance(nieuw["sterrenbeelden"], dict):
            nieuw = nieuw["sterrenbeelden"]
        fouten: list[str] = []
        for moment, sb in nieuw.items():
            if not gegevens.opslag.bestaat(moment):
                fouten.append(f"Onbekend moment '{moment}'.")
                continue
            fouten.extend(f"{moment}: {fout}" for fout in controleer(sb))
        if fouten:
            raise ServiceValidationError(
                " ".join(fouten),
                translation_domain=DOMAIN,
                translation_key="sterrenbeeld_fout",
                translation_placeholders={"fouten": " ".join(fouten)},
            )
        await gegevens.opslag.zet_sterrenbeelden(nieuw)

    async def herstel(call: ServiceCall) -> None:
        gegevens = _gegevens(hass)
        momenten = call.data.get("momenten") or list(MOMENTEN)
        await gegevens.opslag.herstel(momenten, [p.info() for p in gegevens.motor.personen])

    hass.services.async_register(
        DOMAIN,
        DIENST_PROEF,
        proef,
        schema=vol.Schema(
            {
                vol.Required("moment"): cv.string,
                vol.Required("persoon"): cv.string,
                vol.Optional("spreken", default=False): cv.boolean,
            }
        ),
        supports_response=SupportsResponse.OPTIONAL,
    )
    hass.services.async_register(DOMAIN, DIENST_EXPORT, exporteer, supports_response=SupportsResponse.ONLY)
    hass.services.async_register(
        DOMAIN, DIENST_IMPORT, importeer, schema=vol.Schema({vol.Required("sterrenbeelden"): dict})
    )
    hass.services.async_register(
        DOMAIN,
        DIENST_HERSTEL,
        herstel,
        schema=vol.Schema({vol.Optional("momenten"): vol.All(cv.ensure_list, [vol.In(MOMENTEN)])}),
    )
