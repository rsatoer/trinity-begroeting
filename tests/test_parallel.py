"""Meerdere lijnen tegelijk: parallelle takken, meerdere eindes, en de supernova voor alle speakers."""

from __future__ import annotations

import copy

import pytest

from homeassistant.core import HomeAssistant, ServiceCall

from custom_components.trinity_begroeting.const import DOMAIN
from custom_components.trinity_begroeting.sterrenbeelden import Keuzes, eindes_bijwerken, route, route_en_lijnen

A, B, TV = "media_player.flinn", "media_player.slaapkamer", "media_player.tv"


def _sb(lijnen: list[tuple], **lichamen) -> dict:
    y = {"a": 10, "b": 50, "c": 90}
    alles = {
        "zon": {"soort": "zon"},
        **{k: {"soort": "ster", "naam": k, "tekst": f"tekst {k}", "x": 0, "y": y[k]} for k in "abc"},
        **lichamen,
    }
    return {"lichamen": alles, "lijnen": [dict(zip(("van", "naar", "als"), l, strict=False)) for l in lijnen]}


def _k(persoon: str = "Robert") -> Keuzes:
    return Keuzes(persoon=persoon, dag=0, herkomst=None, labels=[], kans=lambda: 0.5)


def test_takken_van_boven_naar_beneden_en_samenkomen() -> None:
    e = {"soort": "satelliet", "y": 0}
    sb = _sb([("zon", "b"), ("zon", "a"), ("b", "c"), ("a", "c"), ("c", "e")], e=e)
    assert route(sb, _k()) == ["zon", "a", "b", "c", "e"]
    # Een kring loopt niet vast, en een losse ster doet niet mee.
    sb = _sb([("zon", "a"), ("a", "b"), ("b", "a"), ("b", "e")], e=e)
    assert route(sb, _k()) == ["zon", "a", "b", "e"]


def test_nevel_kiest_met_gelijke_voorwaarden_samen() -> None:
    n = {"soort": "nevel", "keuze": "persoon"}
    sb = _sb([("zon", "n"), ("n", "a", "Robert"), ("n", "b", "robert"), ("n", "c", "*")], n=n)
    assert route_en_lijnen(sb, _k()) == (["zon", "n", "a", "b"], [0, 1, 2])
    assert route(sb, _k("Salina")) == ["zon", "n", "c"]


def test_oude_supernova_wordt_zwart_gat() -> None:
    sb = _sb(
        [], e={"soort": "satelliet", "vorm": "supernova", "speaker": B}, f={"soort": "satelliet", "vorm": "supernova"}
    )
    eindes_bijwerken(sb)
    assert sb["lichamen"]["e"] == {"soort": "satelliet", "vorm": "zwart_gat", "speaker": B}
    assert sb["lichamen"]["f"]["vorm"] == "supernova"


@pytest.fixture
def geluid(hass: HomeAssistant) -> list:
    gedaan: list = []

    async def volume(call: ServiceCall) -> None:
        for e in call.data["entity_id"] if isinstance(call.data["entity_id"], list) else [call.data["entity_id"]]:
            gedaan.append((e, call.data["volume_level"]))

    async def praat(call: ServiceCall) -> None:
        gedaan.append((call.data["media_player_entity_id"], call.data["message"]))

    hass.services.async_register("media_player", "volume_set", volume)
    hass.services.async_register("tts", "speak", praat)
    hass.states.async_set("tts.piper", "unknown")
    hass.states.async_set(A, "idle", {"volume_level": 0.2, "supported_features": 512})
    hass.states.async_set(B, "idle", {"volume_level": 0.4, "supported_features": 512})
    hass.states.async_set(TV, "idle", {"volume_level": 0.5, "supported_features": 512, "device_class": "tv"})
    return gedaan


async def _proef(client, *eindes: dict) -> dict:
    async def vraag(**bericht):
        await client.send_json_auto_id(bericht)
        antwoord = await client.receive_json()
        assert antwoord["success"], antwoord
        return antwoord["result"]

    sb = copy.deepcopy(
        _sb(
            [("zon", "a"), *(("a", f"e{i}") for i in range(len(eindes)))],
            **{f"e{i}": {"soort": "satelliet", "vorm": "zwart_gat", **e} for i, e in enumerate(eindes)},
        )
    )
    sb["lichamen"]["zon"]["volume"] = 60
    sb["lichamen"]["a"]["reserve"] = "Hallo"
    return await vraag(type=f"{DOMAIN}/proef", moment="middag", persoon="Robert", spreken=True, sterrenbeeld=sb)


async def test_twee_zwarte_gaten_elk_hun_geheugen(hass, entry, geluid, vraag, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    uit = await _proef(client, {"speaker": A}, {"speaker": B})
    per = {s: [w for e, w in geluid if e == s] for s in (A, B)}
    assert per[A] == [0.6, "Hallo", 0.2] and per[B] == [0.6, "Hallo", 0.4]
    assert A in uit["speaker"] and B in uit["speaker"] and ["a", "e1"] in uit["lijnen"]
    # Muziek op de ene speaker laat alleen die vervallen.
    geluid.clear()
    hass.states.async_set(A, "playing", {"volume_level": 0.2})
    uit = await _proef(client, {"speaker": A}, {"speaker": B})
    assert {e for e, _ in geluid} == {B} and f"muziek op {A}" in uit["uitkomst"]


async def test_supernova_alle_speakers(hass, entry, geluid, vraag, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    nova = {"vorm": "supernova", "volume_na": "vast", "volume_vast": 30}
    await _proef(client, nova, {"speaker": A})
    per = {s: [w for e, w in geluid if e == s] for s in (A, B, TV)}
    # A heeft een eigen zwart gat: één keer, terug naar zijn geheugen. De tv hoort er niet bij.
    assert per == {A: [0.6, "Hallo", 0.2], B: [0.6, "Hallo", 0.3], TV: []}
    geluid.clear()
    await client.send_json_auto_id({"type": f"{DOMAIN}/alle_speakers", "speakers": [B, "tablet", "media_player.nep"]})
    assert (await client.receive_json())["result"] == {"alle_speakers": [B, "tablet"]}
    await _proef(client, nova)
    assert {e for e, _ in geluid} == {B} and len(vraag) == 1
    await client.send_json_auto_id({"type": f"{DOMAIN}/alle_speakers", "speakers": []})
    await client.receive_json()
    assert "geen speakers aangevinkt" in (await _proef(client, nova))["uitkomst"]


def test_dagen_en_geen_in_het_engels() -> None:
    n = {"soort": "nevel", "keuze": "dag"}
    sb = _sb([("zon", "n"), ("n", "a", "sat,sun"), ("n", "b", "monday,3"), ("n", "c", "*")], n=n)
    assert route(sb, _k()) == ["zon", "n", "b"]  # dag 0 is maandag
    n["keuze"] = "herkomst"
    sb = _sb([("zon", "n"), ("n", "a", "none"), ("n", "c", "*")], n=n)
    assert route(sb, _k()) == ["zon", "n", "a"]
