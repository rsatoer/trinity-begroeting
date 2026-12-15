"""Het logboek: elke stap en elke reden om niet te begroeten."""

from __future__ import annotations

from datetime import datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

from pytest_homeassistant_custom_component.common import async_fire_time_changed

from homeassistant.core import HomeAssistant

from custom_components.trinity_begroeting.const import DOMAIN
from custom_components.trinity_begroeting.diagnostics import async_get_config_entry_diagnostics
from custom_components.trinity_begroeting.logboek import Logboek

from .conftest import ALARM, DEUR, LADER_SALINA, PIR

TZ = ZoneInfo("Europe/Amsterdam")


def _op(freezer, uur: int, minuut: int = 0, seconde: int = 0) -> datetime:
    tijd = datetime(2026, 12, 15, uur, minuut, seconde, tzinfo=TZ)
    freezer.move_to(tijd)
    return tijd


async def _klaar(hass: HomeAssistant) -> None:
    await hass.async_block_till_done(wait_background_tasks=True)


def _teksten(entry) -> list[str]:
    return [f"{r['soort']}: {r.get('persoon', '-')}: {r['tekst']}" for r in reversed(entry.runtime_data.logboek.lees())]


async def test_thuiskomst_zonder_beweging_staat_in_het_logboek(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 15, 0)
    hass.states.async_set("person.rsatoer", "not_home")
    await _klaar(hass)
    _op(freezer, 16, 42)
    hass.states.async_set("person.rsatoer", "home")
    await _klaar(hass)
    _op(freezer, 16, 43)
    hass.states.async_set(DEUR, "on")
    await _klaar(hass)
    verlopen = _op(freezer, 16, 48, 2)
    async_fire_time_changed(hass, verlopen)
    await _klaar(hass)
    _op(freezer, 17, 20)
    hass.states.async_set(DEUR, "off")
    await _klaar(hass)
    hass.states.async_set(DEUR, "on")
    await _klaar(hass)
    _op(freezer, 17, 21)
    hass.states.async_set(PIR, "on")
    await _klaar(hass)

    regels = "\n".join(_teksten(entry))
    assert "wacht: Robert: thuis: wacht tot er een deur opengaat" in regels
    assert "gebeurtenis: -: deur open" in regels
    assert "wacht: Robert: op scherp tot 16:48" in regels
    assert "overgeslagen: Robert: geen beweging in woonkamer of keuken vóór 16:48" in regels
    assert "gebeurtenis: Robert: beweging: begroeting start" in regels
    assert "begroet: Robert: middaggroet (binnen na thuiskomst) → doorgegeven aan de wandtablet" in regels
    assert len(vraag) == 1


async def test_tekst_voor_kopieren_heeft_een_kop(hass: HomeAssistant, freezer, entry, hass_ws_client) -> None:
    client = await hass_ws_client(hass)
    _op(freezer, 15, 0)
    hass.states.async_set(ALARM, "armed_away")
    await _klaar(hass)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": "Flinn"})
    await _klaar(hass)
    await client.send_json_auto_id({"type": f"{DOMAIN}/logboek", "dag": "2026-12-15", "persoon": "Flinn"})
    antwoord = await client.receive_json()
    assert antwoord["success"], antwoord
    uit = antwoord["result"]
    assert uit["dagen"] == ["2026-12-15"]
    tekst = uit["tekst"]
    assert tekst.startswith("Trinity Begroeting · logboek")
    assert "Alarm: alarm_control_panel.huis = disarmed" in tekst
    assert "Beweging: binary_sensor.pir_woonkamer = off" in tekst
    assert "Flinn (kind)" in tekst
    assert "alarm armed_away → disarmed, door Flinn" in tekst
    assert "middaggroet (alarm uit met de eigen code)" in tekst
    # oudste bovenaan
    assert tekst.index("alarm armed_away") < tekst.index("middaggroet")


async def test_nacht_zonder_lader(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 22, 30)
    hass.states.async_set(LADER_SALINA, "none")
    await _klaar(hass)
    hass.states.async_set(ALARM, "armed_home")
    await _klaar(hass)
    regels = "\n".join(_teksten(entry))
    assert f"overgeslagen: Salina: telefoon niet aan de lader ({LADER_SALINA} = none)" in regels
    assert "begroet: Robert: nachtgroet (naar bed)" in regels


async def test_begroetingen_uit(hass: HomeAssistant, freezer, entry, vraag) -> None:
    entry.runtime_data.motor.aan = False
    _op(freezer, 15, 0)
    hass.states.async_set(ALARM, "armed_away")
    await _klaar(hass)
    hass.states.async_set(ALARM, "disarmed", {"changed_by": "Robert"})
    await _klaar(hass)
    assert "overgeslagen: -: alarm uit, maar begroetingen staan uit (schakelaar Begroetingen)" in _teksten(entry)
    assert vraag == []


async def test_fout_komt_in_het_logboek(hass: HomeAssistant, freezer, entry, vraag) -> None:
    _op(freezer, 15, 0)
    hass.states.async_set(ALARM, "armed_away")
    await _klaar(hass)
    with patch.object(entry.runtime_data.motor.maker, "maak", side_effect=RuntimeError("kapot")):
        hass.states.async_set(ALARM, "disarmed", {"changed_by": "Robert"})
        await _klaar(hass)
    assert "fout: Robert: begroeting (alarm uit met de eigen code) ging mis: RuntimeError: kapot" in _teksten(entry)


async def test_diagnostiek(hass: HomeAssistant, freezer, entry) -> None:
    _op(freezer, 15, 0)
    hass.states.async_set("person.salina", "not_home")
    await _klaar(hass)
    uit = await async_get_config_entry_diagnostics(hass, entry)
    assert uit["kop"]["alarm"]["entity"] == ALARM
    assert uit["logboek"][0]["tekst"] == "home → not_home"


async def test_bewaart_zeven_dagen(hass: HomeAssistant, freezer, entry) -> None:
    logboek = Logboek(hass, "proef")
    _op(freezer, 12, 0)
    logboek.schrijf("gebeurtenis", "oud")
    freezer.move_to(datetime(2026, 12, 15, 12, 0, tzinfo=TZ) + timedelta(days=8))
    logboek.schrijf("gebeurtenis", "nieuw")
    await logboek.bewaar()
    opnieuw = Logboek(hass, "proef")
    await opnieuw.laad()
    assert [r["tekst"] for r in opnieuw.lees()] == ["nieuw"]
