"""De vier momenten: wie wordt wanneer begroet."""

from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

from freezegun.api import FrozenDateTimeFactory

from homeassistant.core import HomeAssistant

from custom_components.trinity_begroeting.const import DOMAIN

from .conftest import ALARM, DEUR, LADER_ROBERT, LADER_SALINA, PIR, zone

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
    zone(hass, "massagepraktijk", "massagepraktijk", "werk", "werkplek; begroet plagerig")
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
    assert vraag == []  # de deur zet alleen op scherp
    await _beweging(hass)
    assert len(vraag) == 1
    assert "Salina" in vraag[0].data["tekst"]
    assert "massagepraktijk" in vraag[0].data["tekst"]
    assert "werk: werkplek; begroet plagerig" in vraag[0].data["tekst"]
    assert "2 uur" in vraag[0].data["tekst"]
    assert vraag[0].data["luisteren"] is True  # de ster Waar vandaan stelt een vraag


async def _deur(hass: HomeAssistant) -> None:
    hass.states.async_set(DEUR, "on")
    await _klaar(hass)
    hass.states.async_set(DEUR, "off")
    await _klaar(hass)


async def _beweging(hass: HomeAssistant) -> None:
    hass.states.async_set(PIR, "on")
    await _klaar(hass)
    hass.states.async_set(PIR, "off")
    await _klaar(hass)


async def _thuis(hass, freezer, persoon, stappen) -> None:
    for uur, minuut, staat in stappen:
        _op(freezer, uur, minuut)
        hass.states.async_set(persoon, staat)
        await _klaar(hass)
    await _deur(hass)
    await _beweging(hass)


async def test_geen_beweging_na_de_deur_dan_later_opnieuw(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 13, 0)
    hass.states.async_set("person.rsatoer", "not_home")
    await _klaar(hass)
    _op(freezer, 14, 0)
    hass.states.async_set("person.rsatoer", "home")
    await _klaar(hass)
    _op(freezer, 14, 1)
    await _deur(hass)
    _op(freezer, 14, 7)  # meer dan 5 minuten na de deur: niet meer op scherp
    await _beweging(hass)
    assert vraag == []
    _op(freezer, 15, 0)  # terug uit de schuur
    await _deur(hass)
    _op(freezer, 15, 1)
    await _beweging(hass)
    assert len(vraag) == 1
    assert "fijne middag" in vraag[0].data["tekst"]
    _op(freezer, 15, 30)
    await _deur(hass)
    await _beweging(hass)
    assert len(vraag) == 1  # begroet is begroet


async def test_doorschuiven_naar_de_avond(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 17, 0)
    hass.states.async_set("person.rsatoer", "not_home")
    await _klaar(hass)
    _op(freezer, 17, 50)
    hass.states.async_set("person.rsatoer", "home")
    await _klaar(hass)
    _op(freezer, 17, 52)
    await _deur(hass)
    _op(freezer, 18, 30)
    await _beweging(hass)
    assert vraag == []
    await _deur(hass)
    _op(freezer, 18, 31)
    await _beweging(hass)
    assert len(vraag) == 1
    assert "fijne avond" in vraag[0].data["tekst"]


async def test_beweging_zonder_deur_begroet_niet(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 13, 0)
    hass.states.async_set("person.salina", "not_home")
    await _klaar(hass)
    _op(freezer, 14, 0)
    hass.states.async_set("person.salina", "home")
    await _klaar(hass)
    await _beweging(hass)
    assert vraag == []


async def test_weer_weg_dan_geen_begroeting(hass: HomeAssistant, freezer, entry, vraag) -> None:
    await _thuis(hass, freezer, "person.salina", [(13, 0, "not_home"), (14, 0, "home"), (14, 10, "not_home")])
    assert vraag == []


async def test_samen_thuis_alleen_de_eerste(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 13, 0)
    hass.states.async_set("person.rsatoer", "not_home")
    hass.states.async_set("person.salina", "not_home")
    await _klaar(hass)
    _op(freezer, 14, 0)
    hass.states.async_set("person.rsatoer", "home")
    await _klaar(hass)
    _op(freezer, 14, 2)
    hass.states.async_set("person.salina", "home")
    await _klaar(hass)
    for minuut in (3, 4, 5):
        _op(freezer, 14, minuut)
        await _deur(hass)
        await _beweging(hass)
    assert len(vraag) == 1
    assert "Robert" in vraag[0].data["tekst"]


async def test_alarm_uit_via_de_telefoon(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 13, 0)
    hass.states.async_set("person.rsatoer", "not_home")
    hass.states.async_set("person.salina", "not_home")
    hass.states.async_set(ALARM, "armed_away")
    await _klaar(hass)
    _op(freezer, 14, 0)
    hass.states.async_set("person.rsatoer", "home")
    await _klaar(hass)
    _op(freezer, 14, 1)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": ""})
    await _klaar(hass)
    assert vraag == []
    await _deur(hass)
    await _beweging(hass)
    assert len(vraag) == 1
    assert "Robert" in vraag[0].data["tekst"]


async def test_kind_wordt_niet_begroet_bij_thuiskomst(hass: HomeAssistant, freezer, entry, vraag) -> None:
    motor = entry.runtime_data.motor
    _op(freezer, 15, 0)
    flinn = motor.persoon_bij_naam("Flinn")
    motor.thuisgekomen(flinn, datetime(2026, 12, 15, 15, 0, tzinfo=TZ))
    await _deur(hass)
    await _beweging(hass)
    assert vraag == []


async def test_familie_uit_de_beschrijving_van_het_label(hass: HomeAssistant, freezer, entry, vraag) -> None:
    zone(
        hass, "Chris en truus", "chris_en_truus", "familie", "Chris en Truus zijn de bonusvader en de moeder van Salina"
    )
    await _thuis(hass, freezer, "person.salina", [(13, 0, "Chris en truus"), (16, 10, "not_home"), (16, 40, "home")])
    assert len(vraag) == 1
    assert "Chris en truus" in vraag[0].data["tekst"]
    assert "bonusvader" in vraag[0].data["tekst"]


async def test_doorrijden_overschrijft_de_plek_niet(hass: HomeAssistant, freezer, entry, vraag) -> None:
    zone(hass, "curium", "curium", "werk", "werkplek")
    zone(hass, "streetrun", "streetrun")
    await _thuis(
        hass,
        freezer,
        "person.rsatoer",
        [(13, 0, "curium"), (17, 0, "not_home"), (17, 20, "streetrun"), (17, 25, "not_home"), (17, 45, "home")],
    )
    assert len(vraag) == 1
    assert "curium" in vraag[0].data["tekst"]
    assert "streetrun" not in vraag[0].data["tekst"]


async def test_plek_zonder_label_telt_niet(hass: HomeAssistant, freezer, entry, vraag) -> None:
    zone(hass, "kimmie", "kimmie")
    await _thuis(hass, freezer, "person.salina", [(13, 0, "kimmie"), (15, 0, "not_home"), (15, 20, "home")])
    assert len(vraag) == 1
    assert "kimmie" not in vraag[0].data["tekst"]


async def test_te_kort_of_te_lang_geleden(hass: HomeAssistant, freezer, entry, vraag) -> None:
    zone(hass, "kimmie", "kimmie", "vrienden", "vrienden van Salina")
    # 20 minuten bij kimmie: te kort
    await _thuis(hass, freezer, "person.salina", [(12, 30, "kimmie"), (12, 50, "not_home"), (13, 10, "home")])
    # Robert: 2 uur weg, maar pas na 90 minuten thuis: te lang geleden
    zone(hass, "curium", "curium", "werk", "werkplek")
    await _thuis(hass, freezer, "person.rsatoer", [(13, 0, "curium"), (15, 0, "not_home"), (16, 30, "home")])
    assert len(vraag) == 2
    assert all("kimmie" not in c.data["tekst"] and "curium" not in c.data["tekst"] for c in vraag)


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
