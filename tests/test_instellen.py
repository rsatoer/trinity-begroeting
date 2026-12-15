"""Instellen: de integratie toevoegen, opties per moment en een persoon toevoegen."""

from __future__ import annotations

from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from custom_components.trinity_begroeting.const import DOMAIN

from .conftest import ALARM, WEER


async def test_toevoegen(hass: HomeAssistant) -> None:
    resultaat = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert resultaat["type"] is FlowResultType.FORM
    resultaat = await hass.config_entries.flow.async_configure(
        resultaat["flow_id"], {"tablet": "tablet-id", "alarm": ALARM, "weer": WEER}
    )
    assert resultaat["type"] is FlowResultType.CREATE_ENTRY
    entry = resultaat["result"]
    assert entry.options["alarm"] == ALARM
    assert entry.options["basis_w"] == 400


async def test_opties_ochtend(hass: HomeAssistant, entry) -> None:
    resultaat = await hass.config_entries.options.async_init(entry.entry_id)
    assert resultaat["type"] is FlowResultType.MENU
    resultaat = await hass.config_entries.options.async_configure(resultaat["flow_id"], {"next_step_id": "ochtend"})
    assert resultaat["type"] is FlowResultType.FORM
    resultaat = await hass.config_entries.options.async_configure(
        resultaat["flow_id"],
        {
            "van": "06:00:00",
            "tot": "09:30:00",
            "dagen": ["ma", "di", "wo", "do", "vr"],
            "muziek_annuleren": True,
            "luisteren": "nooit",
            "pir_minuten": 20,
            "tweede_minuten": 10,
        },
    )
    assert resultaat["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options["ochtend"]["van"] == "06:00:00"
    assert entry.options["alarm"] == ALARM


async def test_persoon_toevoegen(hass: HomeAssistant, entry) -> None:
    resultaat = await hass.config_entries.subentries.async_init(
        (entry.entry_id, "persoon"), context={"source": config_entries.SOURCE_USER}
    )
    assert resultaat["type"] is FlowResultType.FORM
    resultaat = await hass.config_entries.subentries.async_configure(
        resultaat["flow_id"], {"naam": "Oma", "kind": False, "onderwerpen": ["grapje"]}
    )
    assert resultaat["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert any(s.title == "Oma" for s in entry.subentries.values())


async def test_opties_plaatsen(hass: HomeAssistant, entry) -> None:
    resultaat = await hass.config_entries.options.async_init(entry.entry_id)
    resultaat = await hass.config_entries.options.async_configure(resultaat["flow_id"], {"next_step_id": "plaatsen"})
    assert resultaat["type"] is FlowResultType.FORM
    resultaat = await hass.config_entries.options.async_configure(
        resultaat["flow_id"], {"herkomst_minuten": 45, "herkomst_telt_minuten": 90}
    )
    assert resultaat["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert entry.options["herkomst_minuten"] == 45
    assert entry.options["herkomst_telt_minuten"] == 90
