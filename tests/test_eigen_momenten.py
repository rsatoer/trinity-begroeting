"""Eigen momenten en het volume van een speaker."""

from __future__ import annotations

import copy
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from pytest_homeassistant_custom_component.common import async_fire_time_changed

from homeassistant.core import HomeAssistant, ServiceCall

from custom_components.trinity_begroeting.const import DOMAIN
from custom_components.trinity_begroeting.volume import Volume, huidig, met_volume

from .conftest import ALARM, LADER_ROBERT, PIR

TZ = ZoneInfo("Europe/Amsterdam")
KEUKEN = "media_player.keuken"
WAS = "sensor.wasmachine"


def _op(freezer, uur: int, minuut: int = 0, dag: int = 22) -> datetime:
    tijd = datetime(2026, 12, dag, uur, minuut, tzinfo=TZ)
    freezer.move_to(tijd)
    return tijd


async def _klaar(hass: HomeAssistant) -> None:
    await hass.async_block_till_done(wait_background_tasks=True)


async def _zet(hass: HomeAssistant, entity: str, staat: str, **attr) -> None:
    hass.states.async_set(entity, staat, attr)
    await _klaar(hass)


async def _vraag(client, **bericht):
    await client.send_json_auto_id(bericht)
    antwoord = await client.receive_json()
    assert antwoord["success"], antwoord
    return antwoord["result"]


async def _maak(client, **moment) -> str:
    basis = {"naam": "Was klaar", "trigger": "entiteit", "van": "08:00", "tot": "22:00"}
    uit = await _vraag(client, type=f"{DOMAIN}/moment", moment={**basis, **moment})
    assert uit["bewaard"], uit
    return uit["sleutel"]


def _log(entry) -> str:
    return "\n".join(f"{r.get('moment')}: {r['tekst']}" for r in entry.runtime_data.logboek.lees())


async def test_entiteit_begroet_wie_thuis_is(hass: HomeAssistant, freezer, entry, vraag, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    _op(freezer, 15)
    await _zet(hass, WAS, "draait")
    await _maak(client, entity=WAS, op="is", waarde="klaar", herhaal="elke")
    await _zet(hass, WAS, "klaar")
    assert len(vraag) == 1
    assert "mededeling voor Robert en Salina" in vraag[0].data["tekst"]
    # Een storing is geen verandering, opnieuw klaar worden wel.
    await _zet(hass, WAS, "unavailable")
    await _zet(hass, WAS, "klaar")
    assert len(vraag) == 1
    await _zet(hass, WAS, "draait")
    await _zet(hass, WAS, "klaar")
    assert len(vraag) == 2
    _op(freezer, 23)
    await _zet(hass, WAS, "draait")
    await _zet(hass, WAS, "klaar")
    assert len(vraag) == 2
    assert "Was klaar: buiten de tijden" in _log(entry)


async def test_een_keer_per_dag_en_wie(hass: HomeAssistant, freezer, entry, vraag, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    _op(freezer, 15)
    await _zet(hass, WAS, "10")
    await _maak(client, entity=WAS, op="boven", waarde="20", wie=["Salina"])
    await _zet(hass, "person.salina", "not_home")
    await _zet(hass, WAS, "25")
    assert vraag == [] and "niet thuis: Salina" in _log(entry)
    await _zet(hass, "person.salina", "home")
    for waarde in ("10", "25", "26", "10", "25"):
        await _zet(hass, WAS, waarde)
    assert len(vraag) == 1 and "voor Salina" in vraag[0].data["tekst"]


async def test_vaste_tijd(hass: HomeAssistant, freezer, entry, vraag, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    _op(freezer, 17, 59)
    await _maak(client, naam="Eten", trigger="tijd", tijd="18:00", dagen=["di"])
    async_fire_time_changed(hass, _op(freezer, 18, 0) + timedelta(milliseconds=600))
    await _klaar(hass)
    assert len(vraag) == 1
    async_fire_time_changed(hass, _op(freezer, 18, 0, 23) + timedelta(milliseconds=600))
    await _klaar(hass)
    assert len(vraag) == 1  # woensdag niet


async def test_eigen_moment_gaat_voor(hass: HomeAssistant, freezer, entry, vraag, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    await _maak(client, naam="Lunch", trigger="thuis", van="12:00", tot="13:30")
    for uur in (12, 15):
        _op(freezer, uur, 10)
        await _zet(hass, ALARM, "armed_away")
        await _zet(hass, ALARM, "disarmed", changed_by="Robert")
    assert len(vraag) == 2
    log = _log(entry)
    assert "Lunch: Lunch (alarm uit" in log and "middag: middaggroet (alarm uit" in log


async def test_opstaan_en_thuis_tegelijk(hass: HomeAssistant, freezer, entry, vraag, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    await _maak(client, naam="Na de nachtdienst", trigger="thuis", van="06:00", tot="09:00")
    _op(freezer, 7)
    await _zet(hass, ALARM, "armed_home")
    await _zet(hass, LADER_ROBERT, "off")
    await _zet(hass, PIR, "on")
    await _zet(hass, ALARM, "disarmed", changed_by="Robert")
    assert "die net is opgestaan" in vraag[0].data["tekst"]
    await _zet(hass, ALARM, "armed_away")
    await _zet(hass, ALARM, "disarmed", changed_by="Salina")
    assert "die net thuiskomt" in vraag[1].data["tekst"]


async def test_wijzigen_weg_en_fouten(hass: HomeAssistant, freezer, entry, vraag, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    fout = await _vraag(client, type=f"{DOMAIN}/moment", moment={"naam": "Middag", "trigger": "entiteit"})
    assert not fout["bewaard"] and len(fout["fouten"]) >= 3
    sleutel = await _maak(client, entity=WAS, waarde="klaar")
    uit = await _vraag(
        client,
        type=f"{DOMAIN}/moment",
        sleutel=sleutel,
        moment={"naam": "Droger", "trigger": "entiteit", "van": "08:00", "tot": "20:00", "entity": WAS, "waarde": "x"},
    )
    assert uit["momenten"][sleutel]["naam"] == "Droger"
    assert "Droger" in [l["naam"] for l in uit["sterrenbeeld"]["lichamen"].values()]
    proef = await _vraag(client, type=f"{DOMAIN}/proef", moment=sleutel, persoon="Robert")
    assert "mededeling voor Robert" in proef["opdracht"]
    log = await _vraag(client, type=f"{DOMAIN}/logboek")
    assert "Droger: 08:00–20:00" in log["tekst"]
    # Blijft bestaan na opnieuw laden.
    await entry.runtime_data.opslag.bewaar()
    assert await hass.config_entries.async_reload(entry.entry_id)
    assert sleutel in entry.runtime_data.motor.eigen
    await _vraag(client, type=f"{DOMAIN}/moment", sleutel=sleutel, weg=True)
    _op(freezer, 15)
    await _zet(hass, WAS, "a")
    await _zet(hass, WAS, "x")
    assert vraag == []


@pytest.fixture
def speaker(hass: HomeAssistant) -> list[ServiceCall]:
    """Een speaker die luistert naar volume_set en volume_mute, en speelt na tts.speak."""
    gedaan: list = []

    async def zet(call: ServiceCall) -> None:
        gedaan.append(call.data["volume_level"])
        st = hass.states.get(KEUKEN)
        hass.states.async_set(KEUKEN, st.state, {**st.attributes, "volume_level": call.data["volume_level"]})

    async def demp(call: ServiceCall) -> None:
        gedaan.append(call.data["is_volume_muted"])

    async def praat(call: ServiceCall) -> None:
        gedaan.append("praat")

    hass.services.async_register("media_player", "volume_set", zet)
    hass.services.async_register("media_player", "volume_mute", demp)
    hass.services.async_register("tts", "speak", praat)
    hass.states.async_set("tts.piper", "unknown")
    hass.states.async_set(KEUKEN, "idle", {"volume_level": 0.35, "is_volume_muted": True})
    return gedaan


@pytest.mark.parametrize(
    ("zon", "einde", "verwacht"),
    [
        ({}, {}, ["praat"]),
        ({"volume": 60}, {}, [0.6, False, "praat", 0.35, True]),
        ({"volume": 60}, {"volume_na": "vast", "volume_vast": 20}, [0.6, False, "praat", 0.2]),
        ({"volume": 60}, {"volume_na": "laten"}, [0.6, False, "praat"]),
        ({"volume": 60, "onthouden": False}, {}, [0.6, False, "praat", 0.35, True]),
        ({}, {"volume_na": "vast", "volume_vast": 20}, ["praat", 0.2]),
    ],
)
async def test_volume_via_de_route(hass: HomeAssistant, entry, speaker, hass_ws_client, zon, einde, verwacht) -> None:
    client = await hass_ws_client(hass)
    data = await _vraag(client, type=f"{DOMAIN}/lees")
    sb = copy.deepcopy(data["sterrenbeelden"]["middag"])
    for l in sb["lichamen"].values():
        if l["soort"] == "zon":
            l.update(zon)
        if l["soort"] == "satelliet":
            l.update({"speaker": KEUKEN, **einde})
    uit = await _vraag(client, type=f"{DOMAIN}/proef", moment="middag", persoon="Robert", spreken=True, sterrenbeeld=sb)
    assert speaker == verwacht
    if zon.get("volume") and not einde and "onthouden" not in zon:
        assert "volume 35% → 60%" in uit["uitkomst"] and "terug naar 35%" in uit["uitkomst"]


async def test_volume_onbekend_en_fout(hass: HomeAssistant, speaker) -> None:
    async def goed():
        return "uitgesproken", 10

    async def mis():
        raise RuntimeError("kapot")

    with pytest.raises(RuntimeError):
        await met_volume(hass, KEUKEN, Volume(zet=60), mis)
    assert speaker == [0.6, False, 0.35, True]  # ook na een fout terug
    speaker.clear()
    hass.states.async_set(KEUKEN, "off")
    assert "niet bekend" in await met_volume(hass, KEUKEN, Volume(zet=60), goed)
    assert speaker == []


async def test_volume_van_een_speaker_in_rust(hass: HomeAssistant) -> None:
    """Cast staat in rust op 'off' en laat het volume dan niet zien in de staat."""
    from homeassistant.components.media_player import MediaPlayerEntity, MediaPlayerState
    from homeassistant.helpers.entity_component import EntityComponent

    class Stil(MediaPlayerEntity):
        _attr_should_poll = False
        _attr_state = MediaPlayerState.OFF
        _attr_volume_level = 0.42
        _attr_is_volume_muted = False
        entity_id = KEUKEN

    import logging

    component = EntityComponent(logging.getLogger("t"), "media_player", hass)
    await component.async_add_entities([Stil()])
    assert "volume_level" not in hass.states.get(KEUKEN).attributes
    assert huidig(hass, KEUKEN) == (0.42, False)


async def test_volume_wacht_tot_de_speaker_klaar_is(hass: HomeAssistant, speaker) -> None:
    async def praat():
        hass.states.async_set(KEUKEN, "playing", {"volume_level": 0.6})
        hass.loop.call_later(0.05, lambda: (speaker.append("klaar"), hass.states.async_set(KEUKEN, "idle")))
        return "uitgesproken", 10

    await met_volume(hass, KEUKEN, Volume(zet=60), praat)
    assert speaker == [0.6, False, "klaar", 0.35, True]
