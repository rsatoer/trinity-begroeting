"""Vooraf invullen: de integratie zoekt de waarschijnlijke keuzes zelf."""

from __future__ import annotations

from pytest_homeassistant_custom_component.common import MockConfigEntry

from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import area_registry as ar
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from custom_components.trinity_begroeting.const import DOMAIN


def _entity(hass, domein, platform, object_id, staat="0", attributen=None, **extra):
    entry = er.async_get(hass).async_get_or_create(domein, platform, object_id, suggested_object_id=object_id, **extra)
    hass.states.async_set(entry.entity_id, staat, attributen or {})
    return entry


def _huis(hass: HomeAssistant) -> str:
    gebieden = ar.async_get(hass)
    woonkamer = gebieden.async_create("Woonkamer")
    keuken = gebieden.async_create("Keuken")
    schuur = gebieden.async_create("Schuur")
    slaapkamer = gebieden.async_create("Slaapkamer ouders")
    apparaten = dr.async_get(hass)
    ent = er.async_get(hass)

    trinity = MockConfigEntry(domain="trinity")
    trinity.add_to_hass(hass)
    tablet = apparaten.async_get_or_create(config_entry_id=trinity.entry_id, identifiers={("trinity", "wand")})
    apparaten.async_update_device(tablet.id, area_id=woonkamer.id)
    camera = apparaten.async_get_or_create(config_entry_id=trinity.entry_id, identifiers={("trinity", "cat")})
    ent.async_get_or_create("switch", "trinity", "wand_scherm", device_id=tablet.id, translation_key="scherm")
    ent.async_get_or_create("binary_sensor", "trinity", "cat_beweging", device_id=camera.id)

    _entity(hass, "alarm_control_panel", "alarmo", "huis", "disarmed")
    _entity(hass, "alarm_control_panel", "manual", "schuur", "disarmed")
    _entity(hass, "weather", "met", "forecast_home", "cloudy", {"supported_features": 0})
    _entity(hass, "weather", "buienradar", "buienradar", "cloudy", {"supported_features": 1})
    hass.states.async_set("conversation.trinity", "unknown", {"friendly_name": "Trinity"})
    hass.states.async_set("conversation.home_assistant", "unknown", {"friendly_name": "Home Assistant"})
    hass.states.async_set("tts.google_translate_nl", "unknown")
    hass.states.async_set("tts.piper", "unknown")
    hass.states.async_set("input_boolean.testing", "off")
    hass.states.async_set("person.rsatoer", "home", {"friendly_name": "Robert"})
    hass.states.async_set("person.salina", "home", {"friendly_name": "Salina"})

    pir = _entity(hass, "binary_sensor", "zha", "pir_woonkamer", "off", {"device_class": "motion"})
    ent.async_update_entity(pir.entity_id, area_id=woonkamer.id)
    pir_keuken = _entity(hass, "binary_sensor", "zha", "pir_keuken", "off", {"device_class": "occupancy"})
    ent.async_update_entity(pir_keuken.entity_id, area_id=keuken.id)
    pir_schuur = _entity(hass, "binary_sensor", "zha", "pir_schuur", "off", {"device_class": "motion"})
    ent.async_update_entity(pir_schuur.entity_id, area_id=schuur.id)
    _entity(hass, "binary_sensor", "zha", "voordeur_contact", "off", {"device_class": "door"})
    _entity(hass, "binary_sensor", "zha", "raam_keuken", "off", {"device_class": "window"})

    _entity(hass, "sensor", "homewizard", "p1_meter_energy_import")
    _entity(hass, "sensor", "homewizard", "p1_meter_energy_import_tariff_1")
    _entity(hass, "sensor", "homewizard", "p1_meter_energy_export")
    sma = MockConfigEntry(domain="sma")
    sma.add_to_hass(hass)
    omvormer = apparaten.async_get_or_create(config_entry_id=sma.entry_id, identifiers={("sma", "stp")})
    _entity(hass, "sensor", "sma", "stp_total_yield", device_id=omvormer.id)
    _entity(hass, "sensor", "sma", "stp_status", "Ok", device_id=omvormer.id)
    _entity(hass, "sensor", "esphome", "warmtepomp_controller_boiler_s6", "44", original_name="Boiler (S6)")
    _entity(hass, "sensor", "esphome", "wp_laadvermogen", "2100", original_name="Laadvermogen boiler (gemeten)")
    _entity(hass, "number", "esphome", "wp_zon_start", "2.5", original_name="Zonneladen start bij teruglevering")
    _entity(hass, "number", "esphome", "wp_zon_onder", "48", original_name="Zonneladen alleen als boiler onder")

    speaker = _entity(hass, "media_player", "cast", "slaapkamer_mini", "idle")
    ent.async_update_entity(speaker.entity_id, area_id=slaapkamer.id)
    return tablet.id


def _voorgesteld(schema, sleutel):
    for veld in schema.schema:
        if veld == sleutel:
            return (veld.description or {}).get("suggested_value")
    return None


async def test_toevoegen_met_alles_vooraf_ingevuld(hass: HomeAssistant) -> None:
    tablet = _huis(hass)
    resultaat = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    schema = resultaat["data_schema"]
    assert _voorgesteld(schema, "tablet") == tablet
    assert _voorgesteld(schema, "alarm") == "alarm_control_panel.huis"
    assert _voorgesteld(schema, "weer") == "weather.buienradar"
    assert _voorgesteld(schema, "assistent") == "conversation.trinity"
    assert _voorgesteld(schema, "tts") == "tts.piper"
    assert _voorgesteld(schema, "pauze") == "input_boolean.testing"

    resultaat = await hass.config_entries.flow.async_configure(
        resultaat["flow_id"], {"tablet": tablet, "alarm": "alarm_control_panel.huis", "weer": "weather.buienradar"}
    )
    assert resultaat["type"] is FlowResultType.CREATE_ENTRY
    opties = resultaat["result"].options
    assert opties["pir"] == ["binary_sensor.pir_keuken", "binary_sensor.pir_woonkamer"]
    assert opties["deuren"] == ["binary_sensor.voordeur_contact"]
    assert opties["p1_import"] == "sensor.p1_meter_energy_import"
    assert opties["p1_export"] == "sensor.p1_meter_energy_export"
    assert opties["opbrengst"] == "sensor.stp_total_yield"
    assert opties["omvormer_status"] == "sensor.stp_status"
    assert opties["boiler_temp"] == "sensor.warmtepomp_controller_boiler_s6"
    assert opties["boiler_vermogen"] == "sensor.wp_laadvermogen"
    assert opties["zon_start"] == "number.wp_zon_start"
    assert opties["zon_onder"] == "number.wp_zon_onder"
    assert opties["nacht"]["speaker"] == "media_player.slaapkamer_mini"
    personen = {s.title: dict(s.data) for s in resultaat["result"].subentries.values()}
    assert set(personen) == {"Robert", "Salina"}
    assert personen["Robert"]["persoon"] == "person.rsatoer"
    assert personen["Robert"]["alarmcode"] == "Robert"


async def test_eigen_keuze_blijft_staan(hass: HomeAssistant) -> None:
    from custom_components.trinity_begroeting.voorinvullen import aanvullen

    assert aanvullen({"pir": ["binary_sensor.eigen"], "deuren": []}, {"pir": ["x"], "deuren": ["y"]}) == {
        "pir": ["binary_sensor.eigen"],
        "deuren": ["y"],
    }
