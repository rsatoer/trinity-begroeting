"""Verwacht bezoek: deur, gastencode en beweging terwijl er niemand thuis is."""

from __future__ import annotations

from datetime import date, datetime
from zoneinfo import ZoneInfo

import pytest
from pytest_homeassistant_custom_component.common import async_fire_time_changed, async_mock_service

from homeassistant.core import HomeAssistant

from custom_components.trinity_begroeting import bezoek
from custom_components.trinity_begroeting.const import DOMAIN

from .conftest import ALARM, DEUR, PIR

TZ = ZoneInfo("Europe/Amsterdam")
GANG = "binary_sensor.pir_gang"
KIM = {
    "naam": "Kim",
    "boodschappen": ["Kim komt Leila uitlaten. Bedank haar."],
    "soort": "dag",
    "datum": "2026-12-28",
    "van": "12:00",
    "tot": "15:00",
}


class Huis:
    def __init__(self, hass, freezer, entry, client) -> None:
        self.hass, self.freezer, self.entry, self.client = hass, freezer, entry, client

    async def ws(self, soort: str, **bericht):
        await self.client.send_json_auto_id({"type": f"{DOMAIN}/{soort}", **bericht})
        antwoord = await self.client.receive_json()
        assert antwoord["success"], antwoord
        return antwoord["result"]

    async def zet(self, entity: str, staat: str, **attrs) -> None:
        self.hass.states.async_set(entity, staat, attrs)
        await self.hass.async_block_till_done(wait_background_tasks=True)

    def om(self, uur: int, minuut: int = 0, dag: int = 28) -> None:
        self.freezer.move_to(datetime(2026, 12, dag, uur, minuut, tzinfo=TZ))

    async def deur(self) -> None:
        await self.zet(DEUR, "off")
        await self.zet(DEUR, "on")

    async def code(self, naam: str = "gast") -> None:
        await self.zet(ALARM, "armed_away")
        await self.zet(ALARM, "disarmed", changed_by=naam)

    async def beweging(self, entity: str = PIR) -> None:
        await self.zet(entity, "off")
        await self.zet(entity, "on")

    @property
    def log(self) -> str:
        return " | ".join(r["tekst"] for r in self.entry.runtime_data.logboek.lees())


@pytest.fixture
async def huis(hass: HomeAssistant, freezer, entry, vraag, hass_ws_client) -> Huis:
    h = Huis(hass, freezer, entry, await hass_ws_client(hass))
    h.om(9)
    await h.zet("person.rsatoer", "not_home")
    await h.zet("person.salina", "not_home")
    hass.states.async_set(GANG, "off", {"device_class": "motion", "friendly_name": "Gang"})
    assert (await h.ws("bezoek_instellingen", code="Gast", pir=[PIR, GANG]))["bewaard"]
    return h


async def test_kim_wordt_begroet(huis: Huis, vraag) -> None:
    uit = await huis.ws("bezoek", bezoek=KIM)
    assert uit["bewaard"] and uit["bezoek"]["waarschuwingen"] == []
    huis.om(13)
    await huis.beweging()  # de hond, voordat er een deur opengaat
    await huis.deur()
    await huis.code()
    assert vraag == []
    await huis.beweging(GANG)
    assert len(vraag) == 1
    tekst = vraag[0].data["tekst"]
    assert "Kim" in tekst and "Leila uitlaten" in tekst and "op bezoek komt" in tekst
    assert "wat fijn dat je er bent" in vraag[0].data["reserve_tekst"]
    # Later die dag nog eens: geen tweede begroeting, ook niet als gewone gast.
    huis.om(14, 30)
    await huis.deur()
    await huis.code()
    await huis.beweging()
    assert len(vraag) == 1 and "al begroet" in huis.log


async def test_beweging_voor_de_code(huis: Huis, vraag) -> None:
    await huis.ws("bezoek", bezoek=KIM)
    huis.om(13)
    await huis.deur()
    await huis.beweging()
    assert vraag == []
    await huis.code()
    assert len(vraag) == 1


async def test_alleen_als_alles_klopt(hass: HomeAssistant, huis: Huis, vraag) -> None:
    await huis.ws("bezoek", bezoek=KIM)
    # Geen code: na vijf minuten staat in het logboek waarom.
    huis.om(13)
    await huis.zet(ALARM, "disarmed")
    await huis.deur()
    await huis.beweging()
    huis.om(13, 6)
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert vraag == [] and "niet op tijd de gastencode. Het alarm stond niet aan" in huis.log
    # Robert is thuis: geen verwacht bezoek.
    await huis.zet("person.rsatoer", "home")
    huis.om(14)
    await huis.deur()
    assert "Robert is thuis" in huis.log
    # De eigen code van Salina is nooit Kim.
    await huis.zet("person.rsatoer", "not_home")
    await huis.deur()
    await huis.code("Salina")
    await huis.beweging()
    assert all("Kim" not in v.data["tekst"] for v in vraag)
    vraag.clear()
    # Buiten de tijd: gewoon welkom voor een gast (hier de middaggroet voor de naam van de code).
    huis.om(16)
    await huis.deur()
    await huis.code()
    assert len(vraag) == 1 and "Kim" not in vraag[0].data["tekst"]


async def test_elk_bezoek_wisselt_en_meldt(hass: HomeAssistant, huis: Huis, vraag) -> None:
    push = async_mock_service(hass, "notify", "mobile_app_robert")
    uit = await huis.ws("bezoek_instellingen", telefoon="mobile_app_robert")
    assert uit["bezoek"]["telefoons"] == ["mobile_app_robert"]
    vakantie = {
        **KIM,
        "soort": "periode",
        "van_datum": "2026-12-27",
        "tot_datum": "2026-12-30",
        "hele_dag": True,
        "herhaal": "elke",
        "melding": True,
        "boodschappen": ["Eerste.", "Tweede."],
    }
    sleutel = (await huis.ws("bezoek", bezoek=vakantie))["sleutel"]
    for uur, minuut in ((9, 0), (9, 40), (18, 0)):  # 9:40 is terug van het rondje
        huis.om(uur, minuut)
        await huis.deur()
        await huis.code()
        await huis.beweging()
    assert len(vraag) == 2 and len(push) == 2 and push[0].data["title"] == "Kim is binnen"
    teksten = [v.data["tekst"] for v in vraag]
    assert ("Eerste." in teksten[0]) != ("Eerste." in teksten[1])
    # Na de laatste dag gaat hij vanzelf uit.
    huis.om(0, 10, dag=31)
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert huis.entry.runtime_data.opslag.bezoeken[sleutel]["aan"] is False


async def test_controle_en_proef(huis: Huis, vraag) -> None:
    fouten = (await huis.ws("bezoek", bezoek={"soort": "week", "van": "15:00", "tot": "12:00"}))["fouten"]
    assert len(fouten) == 4
    assert "al voorbij" in (await huis.ws("bezoek", bezoek={**KIM, "datum": "2026-12-01"}))["fouten"][0]
    assert "code van Robert" in (await huis.ws("bezoek_instellingen", code="robert"))["fouten"][0]
    await huis.ws("bezoek", bezoek=KIM)
    buur = {**KIM, "naam": "Buurman", "soort": "week", "dagen": ["ma"], "van": "14:00", "tot": "16:00"}
    uit = await huis.ws("bezoek", bezoek=buur)
    assert "Kim en Buurman" in uit["bezoek"]["waarschuwingen"][0]
    proef = await huis.ws("bezoek_proef", bezoek=KIM)
    assert "Leila" in proef["opdracht"] and vraag == []
    assert (await huis.ws("bezoek_proef", bezoek=KIM, spreken=True))["uitkomst"] and len(vraag) == 1
    assert (await huis.ws("bezoek", sleutel=uit["sleutel"], weg=True))["bezoek"]["waarschuwingen"] == []


def test_dagen() -> None:
    week = {"soort": "week", "dagen": ["di"], "van": "10:00", "tot": "11:00", "aan": True}
    assert bezoek.op_dag(week, date(2026, 12, 29)) and not bezoek.op_dag(week, date(2026, 12, 28))
    periode = {"soort": "periode", "dagen": [], "van_datum": "2026-12-28", "tot_datum": "2027-01-03"}
    assert bezoek.op_dag(periode, date(2027, 1, 3)) and not bezoek.op_dag(periode, date(2027, 1, 4))
