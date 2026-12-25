"""Het sterrenhemel-paneel: de websocket-opdrachten die het gebruikt."""

from __future__ import annotations

import copy
from datetime import datetime
from zoneinfo import ZoneInfo

from homeassistant.core import HomeAssistant

from custom_components.trinity_begroeting.const import DOMAIN


async def _vraag(client, **bericht):
    await client.send_json_auto_id(bericht)
    antwoord = await client.receive_json()
    assert antwoord["success"], antwoord
    return antwoord["result"]


async def test_lezen(hass: HomeAssistant, entry, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    data = await _vraag(client, type=f"{DOMAIN}/lees")
    assert set(data["sterrenbeelden"]) == {"ochtend", "middag", "avond", "nacht"}
    assert [p["naam"] for p in data["personen"]] == ["Robert", "Salina", "Flinn"]
    assert data["momenten"]["ochtend"]["van"] == "05:30:00"
    assert "zon_advies" in data["sjablonen"]["sterren"]
    assert data["weergave"]["drift"] is True
    assert data["weergave"]["arcade"] is True and data["weergave"]["lichtjes"] is True


async def test_opslaan_controleert_eerst(hass: HomeAssistant, entry, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    fout = await _vraag(
        client,
        type=f"{DOMAIN}/bewaar",
        sterrenbeelden={"avond": {"lichamen": {"x": {"soort": "komeet"}}, "lijnen": []}},
    )
    assert fout["bewaard"] is False and fout["fouten"]
    data = await _vraag(client, type=f"{DOMAIN}/lees")
    avond = data["sterrenbeelden"]["avond"]
    zon = next(k for k, v in avond["lichamen"].items() if v["soort"] == "zon")
    avond["lichamen"][zon]["x"] = 120
    goed = await _vraag(client, type=f"{DOMAIN}/bewaar", sterrenbeelden={"avond": avond})
    assert goed == {"bewaard": True, "fouten": []}
    assert entry.runtime_data.opslag.sterrenbeeld("avond")["lichamen"][zon]["x"] == 120
    assert entry.runtime_data.opslag.data["aangepast"]["avond"] is True
    hersteld = await _vraag(client, type=f"{DOMAIN}/herstel", moment="avond")
    assert hersteld["sterrenbeeld"]["lichamen"]
    assert entry.runtime_data.opslag.data["aangepast"]["avond"] is False


async def test_proef_met_wijziging_die_nog_niet_is_opgeslagen(
    hass: HomeAssistant, freezer, entry, hass_ws_client, vraag
) -> None:
    client = await hass_ws_client(hass)
    freezer.move_to(datetime(2026, 12, 15, 15, 0, tzinfo=ZoneInfo("Europe/Amsterdam")))
    data = await _vraag(client, type=f"{DOMAIN}/lees")
    middag = copy.deepcopy(data["sterrenbeelden"]["middag"])
    groet = next(
        k for k, v in middag["lichamen"].items() if v["soort"] == "ster" and "kindertaal" in (v.get("tekst") or "")
    )
    middag["lichamen"][groet]["tekst"] = "Zeg tegen {{ persoon }} dat de draak op hem wacht."
    uit = await _vraag(client, type=f"{DOMAIN}/proef", moment="middag", persoon="Flinn", sterrenbeeld=middag)
    assert "draak" in uit["opdracht"]
    assert all("id" in stap for stap in uit["route"])
    assert uit["route"][0]["soort"] == "zon"
    assert vraag == []
    # Opgeslagen is er niets.
    assert "draak" not in str(entry.runtime_data.opslag.sterrenbeeld("middag"))


async def test_weergave(hass: HomeAssistant, entry, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    uit = await _vraag(client, type=f"{DOMAIN}/weergave", weergave={"drift": False, "snelheid": "levendig", "onzin": 1})
    assert uit["drift"] is False and uit["snelheid"] == "levendig" and "onzin" not in uit
    opnieuw = await _vraag(client, type=f"{DOMAIN}/weergave")
    assert opnieuw["drift"] is False
