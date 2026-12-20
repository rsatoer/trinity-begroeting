"""Het einde van de lijn (zwart gat of supernova) kiest waar Trinity spreekt; eigen sterren en planeten."""

from __future__ import annotations

import copy
from datetime import datetime
from zoneinfo import ZoneInfo

from pytest_homeassistant_custom_component.common import async_mock_service

from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr

from custom_components.trinity_begroeting.const import DOMAIN

from .conftest import ALARM

TZ = ZoneInfo("Europe/Amsterdam")
KEUKEN = "media_player.keuken"


async def _vraag(client, **bericht):
    await client.send_json_auto_id(bericht)
    antwoord = await client.receive_json()
    assert antwoord["success"], antwoord
    return antwoord["result"]


def _einde(sb: dict) -> str:
    return next(k for k, v in sb["lichamen"].items() if v["soort"] == "satelliet")


async def _klaar(hass: HomeAssistant) -> None:
    await hass.async_block_till_done(wait_background_tasks=True)


async def test_einde_kiest_de_speaker(hass: HomeAssistant, freezer, entry, vraag) -> None:
    spreek = async_mock_service(hass, "tts", "speak")
    hass.states.async_set("tts.piper", "unknown")
    hass.states.async_set(KEUKEN, "idle", {"friendly_name": "Keuken"})
    opslag = entry.runtime_data.opslag
    middag = copy.deepcopy(opslag.sterrenbeeld("middag"))
    middag["lichamen"][_einde(middag)]["speaker"] = KEUKEN
    await opslag.zet_sterrenbeelden({"middag": middag})

    freezer.move_to(datetime(2026, 12, 19, 15, 0, tzinfo=TZ))
    hass.states.async_set(ALARM, "armed_away")
    await _klaar(hass)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": "Robert"})
    await _klaar(hass)
    assert vraag == []
    assert len(spreek) == 1
    assert spreek[0].data["media_player_entity_id"] == KEUKEN
    assert entry.runtime_data.motor.laatste["uitkomst"].startswith(f"uitgesproken op {KEUKEN}")


async def test_muziek_op_de_speaker_van_het_einde(hass: HomeAssistant, freezer, entry, vraag) -> None:
    hass.states.async_set(KEUKEN, "playing")
    opslag = entry.runtime_data.opslag
    middag = copy.deepcopy(opslag.sterrenbeeld("middag"))
    middag["lichamen"][_einde(middag)]["speaker"] = KEUKEN
    await opslag.zet_sterrenbeelden({"middag": middag})
    freezer.move_to(datetime(2026, 12, 19, 15, 0, tzinfo=TZ))
    hass.states.async_set(ALARM, "armed_away")
    await _klaar(hass)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": "Salina"})
    await _klaar(hass)
    assert vraag == []
    assert entry.runtime_data.motor.laatste["uitkomst"] == f"overgeslagen: er speelt muziek op {KEUKEN}"


async def test_proef_op_een_andere_speaker(hass: HomeAssistant, freezer, entry, vraag, hass_ws_client) -> None:
    spreek = async_mock_service(hass, "tts", "speak")
    hass.states.async_set("tts.piper", "unknown")
    hass.states.async_set(KEUKEN, "idle", {"friendly_name": "Keuken"})
    client = await hass_ws_client(hass)
    freezer.move_to(datetime(2026, 12, 19, 15, 0, tzinfo=TZ))
    uit = await _vraag(client, type=f"{DOMAIN}/proef", moment="middag", persoon="Robert", spreken=True, speaker=KEUKEN)
    assert uit["speaker"] == KEUKEN and uit["luisteren"] is False
    assert len(spreek) == 1 and vraag == []
    # Zonder keuze: zoals het einde (hier niets gekozen, dus de wandtablet).
    uit = await _vraag(client, type=f"{DOMAIN}/proef", moment="middag", persoon="Robert", spreken=True)
    assert uit["speaker"] == "wandtablet" and len(vraag) == 1


async def test_eigen_planeet_en_voorwaarde(hass: HomeAssistant, freezer, entry, hass_ws_client) -> None:
    hass.states.async_set("sensor.wasmachine", "klaar")
    hass.states.async_set("sensor.wasmachine_tijd", "0", {"unit_of_measurement": "min"})
    hass.states.async_set("sensor.buiten", "3.5", {"unit_of_measurement": "°C"})
    client = await hass_ws_client(hass)
    data = await _vraag(client, type=f"{DOMAIN}/lees")
    assert data["speakers"] == [] or all("entity_id" in s for s in data["speakers"])
    middag = copy.deepcopy(data["sterrenbeelden"]["middag"])
    L = middag["lichamen"]
    einde = _einde(middag)
    L["p_was"] = {
        "soort": "planeet",
        "bron": "eigen",
        "naam": "Wasmachine",
        "vorm": "ring",
        "entiteiten": [
            {"entity_id": "sensor.wasmachine", "woord": "status"},
            {"entity_id": "sensor.wasmachine_tijd", "woord": "nog"},
        ],
        "x": 10,
        "y": 10,
    }
    L["s_was"] = {
        "soort": "ster",
        "naam": "Was",
        "tekst": "De was is {{ wasmachine.status }}, nog {{ wasmachine.nog }}. Buiten {{ waarde('sensor.buiten') }}.",
        "regels": {"als": {"entity": "sensor.wasmachine", "op": "is", "waarde": "klaar"}},
        "x": 20,
        "y": 10,
    }
    L["s_koud"] = {
        "soort": "ster",
        "naam": "Koud",
        "tekst": "Het vriest bijna.",
        "regels": {"als": {"entity": "sensor.buiten", "op": "onder", "waarde": "2"}},
        "x": 30,
        "y": 10,
    }
    zon = next(k for k, v in L.items() if v["soort"] == "zon")
    middag["lijnen"] = [
        {"van": zon, "naar": "p_was"},
        {"van": "p_was", "naar": "s_was"},
        {"van": "s_was", "naar": "s_koud"},
        {"van": "s_koud", "naar": einde},
    ]
    freezer.move_to(datetime(2026, 12, 19, 15, 0, tzinfo=TZ))
    uit = await _vraag(client, type=f"{DOMAIN}/proef", moment="middag", persoon="Robert", sterrenbeeld=middag)
    assert "De was is klaar, nog 0 min. Buiten 3.5 °C." in uit["opdracht"]
    assert "Het vriest bijna" not in uit["opdracht"]
    stappen = {r["naam"]: r["bijdrage"] for r in uit["route"]}
    assert stappen["Wasmachine"] == "status = klaar, nog = 0 min"
    assert stappen["Koud"].startswith("overgeslagen: sensor.buiten is 3.5")


async def test_eigen_bibliotheek(hass: HomeAssistant, entry, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    fout = await _vraag(
        client, type=f"{DOMAIN}/eigen", eigen=[{"soort": "planeet", "bron": "eigen", "naam": "X", "entiteiten": []}]
    )
    assert fout["bewaard"] is False
    goed = await _vraag(
        client,
        type=f"{DOMAIN}/eigen",
        eigen=[{"soort": "ster", "naam": "Koud", "tekst": "Brr", "vorm": "pulsar", "kleur": "blauw"}],
    )
    assert goed["bewaard"] is True
    data = await _vraag(client, type=f"{DOMAIN}/lees")
    assert data["eigen"][0]["naam"] == "Koud"


async def test_tablet_kiezen_in_het_paneel(hass: HomeAssistant, entry, hass_ws_client) -> None:
    from pytest_homeassistant_custom_component.common import MockConfigEntry

    trinity = MockConfigEntry(domain="trinity", title="Trinity")
    trinity.add_to_hass(hass)
    tablet = dr.async_get(hass).async_get_or_create(
        config_entry_id=trinity.entry_id, identifiers={("trinity", "pad")}, name="Wandtablet woonkamer"
    )
    client = await hass_ws_client(hass)
    data = await _vraag(client, type=f"{DOMAIN}/lees")
    assert data["tablets"] == [{"id": tablet.id, "naam": "Wandtablet woonkamer"}]
    await client.send_json_auto_id({"type": f"{DOMAIN}/tablet", "tablet": "nep"})
    assert (await client.receive_json())["success"] is False
    await _vraag(client, type=f"{DOMAIN}/tablet", tablet=tablet.id)
    await hass.async_block_till_done()
    assert entry.options["tablet"] == tablet.id
