"""De vier momenten: wie wordt wanneer begroet."""

from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

from freezegun.api import FrozenDateTimeFactory

from homeassistant.core import HomeAssistant

from custom_components.trinity_begroeting.const import DOMAIN

from .conftest import ALARM, DEUR, LADER_ROBERT, LADER_SALINA, PIR

TZ = ZoneInfo("Europe/Amsterdam")


def _op(freezer: FrozenDateTimeFactory, uur: int, minuut: int = 0) -> None:
    # 15 december 2026 is een dinsdag.
    freezer.move_to(datetime(2026, 12, 15, uur, minuut, tzinfo=TZ))


async def _klaar(hass: HomeAssistant) -> None:
    await hass.async_block_till_done(wait_background_tasks=True)


async def test_ochtend_lader_beweging_alarm(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 6, 50)
    hass.states.async_set(ALARM, "armed_home")
    await _klaar(hass)
    hass.states.async_set(LADER_ROBERT, "off")
    await _klaar(hass)
    hass.states.async_set(PIR, "on")
    await _klaar(hass)
    assert vraag == []  # het alarm staat nog aan
    _op(freezer, 6, 52)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": "Robert"})
    await _klaar(hass)
    assert len(vraag) == 1
    assert vraag[0].data["tablet"] == "tablet-device-id"
    assert "Robert" in vraag[0].data["tekst"]
    assert "goedemorgen" in vraag[0].data["tekst"]
    assert vraag[0].data["reserve_tekst"]


async def test_tweede_persoon_binnen_tien_minuten(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 7, 0)
    hass.states.async_set(LADER_ROBERT, "off")
    await _klaar(hass)
    _op(freezer, 7, 4)
    hass.states.async_set(LADER_SALINA, "none")
    await _klaar(hass)
    hass.states.async_set(PIR, "on")
    await _klaar(hass)
    assert len(vraag) == 1
    assert "Robert" in vraag[0].data["tekst"]


async def test_tweede_persoon_later_wel(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 7, 0)
    hass.states.async_set(LADER_ROBERT, "off")
    hass.states.async_set(PIR, "on")
    await _klaar(hass)
    hass.states.async_set(PIR, "off")
    _op(freezer, 7, 25)
    hass.states.async_set(LADER_SALINA, "none")
    await _klaar(hass)
    hass.states.async_set(PIR, "on")
    await _klaar(hass)
    assert [("Salina" in c.data["tekst"]) for c in vraag] == [False, True]


async def test_niet_buiten_de_ochtend(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 4, 30)
    hass.states.async_set(LADER_ROBERT, "off")
    hass.states.async_set(PIR, "on")
    await _klaar(hass)
    assert vraag == []


async def test_avond_thuiskomst_wacht_op_deur(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 17, 0)
    hass.states.async_set("person.salina", "massagepraktijk")
    await _klaar(hass)
    _op(freezer, 19, 0)
    hass.states.async_set("person.salina", "not_home")
    await _klaar(hass)
    _op(freezer, 19, 20)
    hass.states.async_set("person.salina", "home")
    await _klaar(hass)
    assert vraag == []
    hass.states.async_set(DEUR, "on")
    await _klaar(hass)
    assert len(vraag) == 1
    assert "Salina" in vraag[0].data["tekst"]
    assert "massagepraktijk" in vraag[0].data["tekst"]
    assert vraag[0].data["luisteren"] is True  # de ster Waar vandaan stelt een vraag


async def test_middag_alarm_met_code_van_kind(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 15, 30)
    hass.states.async_set(ALARM, "armed_away")
    await _klaar(hass)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": "Flinn"})
    await _klaar(hass)
    assert len(vraag) == 1
    assert "kindertaal" in vraag[0].data["tekst"]


async def test_geen_begroeting_na_een_alarm(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 15, 30)
    hass.states.async_set(ALARM, "triggered")
    await _klaar(hass)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": "Robert"})
    await _klaar(hass)
    assert vraag == []


async def test_nachtwens_voor_wie_aan_de_lader_ligt(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 22, 40)
    hass.states.async_set(LADER_ROBERT, "on")
    hass.states.async_set(LADER_SALINA, "wireless")
    hass.states.async_set(ALARM, "arming")
    await _klaar(hass)
    hass.states.async_set(ALARM, "armed_home")
    await _klaar(hass)
    assert len(vraag) == 1
    assert "Robert en Salina" in vraag[0].data["tekst"]
    assert vraag[0].data["luisteren"] is False


async def test_muziek_laat_de_begroeting_vervallen(hass: HomeAssistant, freezer, entry, vraag) -> None:
    opties = dict(entry.options)
    opties["middag"] = {"muziekspeler": "media_player.woonkamer", "muziek_annuleren": True}
    hass.config_entries.async_update_entry(entry, options=opties)
    await _klaar(hass)
    hass.states.async_set("media_player.woonkamer", "playing")
    _op(freezer, 14, 0)
    hass.states.async_set(ALARM, "armed_away")
    await _klaar(hass)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": "Robert"})
    await _klaar(hass)
    assert vraag == []
    staat = hass.states.get("sensor.trinity_begroeting_last_greeting")
    assert staat is not None and "muziek" in staat.attributes["uitkomst"]


async def test_proefbegroeting(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 7, 15)
    antwoord = await hass.services.async_call(
        DOMAIN, "proefbegroeting", {"moment": "ochtend", "persoon": "Salina"}, blocking=True, return_response=True
    )
    namen = [r["naam"] for r in antwoord["route"]]
    assert namen[:3] == ["Opgestaan", "Wie?", "Groet"]
    assert "Weer" in namen and "Zon-advies" in namen
    assert "half bewolkt" in antwoord["opdracht"]
    assert antwoord["speaker"] == "wandtablet"
    assert vraag == []  # een proef praat alleen als je dat vraagt


async def test_exporteren_en_importeren(hass: HomeAssistant, entry) -> None:
    uit = await hass.services.async_call(DOMAIN, "sterrenbeelden_exporteren", {}, blocking=True, return_response=True)
    avond = uit["sterrenbeelden"]["avond"]
    avond["lichamen"] = {k: v for k, v in avond["lichamen"].items()}
    await hass.services.async_call(
        DOMAIN, "sterrenbeelden_importeren", {"sterrenbeelden": {"avond": avond}}, blocking=True
    )
    assert entry.runtime_data.opslag.data["aangepast"]["avond"] is True
    await hass.services.async_call(DOMAIN, "sterrenbeelden_herstellen", {"momenten": ["avond"]}, blocking=True)
    assert entry.runtime_data.opslag.data["aangepast"]["avond"] is False
