"""Het sterrenhemel-paneel: een eigen paneel in de zijbalk van HA, en de websocket-opdrachten die het gebruikt."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any
from uuid import uuid4

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from homeassistant.helpers import device_registry as dr

from .const import CONF_TABLET, DOMAIN
from . import speakers
from .momenten import schoon
from .sterrenbeelden import (
    STER_UITERLIJK,
    BRONNEN,
    KEUZES,
    MOMENTEN,
    ONDERWERPEN,
    PLANEET_NAMEN,
    STERREN,
    GROET,
    controleer,
)
from .logboek import als_tekst
from .logboek import kop as logboek_kop

_LOGGER = logging.getLogger(__name__)

URL_PAD = "trinity-begroeting"
STATISCH = f"/{DOMAIN}"
ELEMENT = "trinity-sterrenhemel"
MAP = Path(__file__).parent / "www"

WEERGAVE_STANDAARD = {
    "drift": True,
    "adem": True,
    "gas": True,
    "vallend": True,
    "twinkel": True,
    "draai": True,
    "route": True,
    "planeten": True,
    "fonkel": True,
    "einde": True,
    "bezoekers": True,
    "ontmoetingen": True,
    "avonturen": True,
    "schieten": True,
    "rm": True,
    "snelheid": "rustig",
}

NEVELS = {
    "persoon": "Wie?",
    "dag": "Welke dag?",
    "herkomst": "Waar vandaan?",
    "kans": "Kans",
}

VELDEN = [
    "persoon",
    "tijd",
    "groet",
    "huisgenoot",
    "weer.soort",
    "weer.laag",
    "weer.hoog",
    "glad",
    "zon.wasmachine",
    "zon.vaatwasser",
    "zon.boiler_klaar",
    "zon.koken_tot",
    "verbruik.gisteren",
    "verbruik.verschil",
    "herkomst.zone",
    "herkomst.duur",
    "herkomst.beschrijving",
    "planten.lijst",
    "sensoren.lijst",
    "meldingen.lijst",
    "keuze",
]


def _versie() -> str:
    bestand = MAP / "sterrenhemel.js"
    return str(int(bestand.stat().st_mtime)) if bestand.exists() else "0"


async def async_registreer_statisch(hass: HomeAssistant) -> None:
    """Het JavaScript van het paneel serveren en de websocket-opdrachten registreren (één keer)."""
    for opdracht in (
        ws_lees,
        ws_bewaar,
        ws_proef,
        ws_herstel,
        ws_weergave,
        ws_logboek,
        ws_eigen,
        ws_tablet,
        ws_moment,
        ws_alle_speakers,
    ):
        websocket_api.async_register_command(hass, opdracht)
    if hass.http is None:
        return
    from homeassistant.components.http import StaticPathConfig

    await hass.http.async_register_static_paths([StaticPathConfig(STATISCH, str(MAP), cache_headers=False)])


async def async_toon_paneel(hass: HomeAssistant) -> None:
    """Het paneel in de zijbalk zetten."""
    if hass.http is None or "frontend" not in hass.config.components:
        return
    try:
        from homeassistant.components import panel_custom

        await panel_custom.async_register_panel(
            hass,
            frontend_url_path=URL_PAD,
            webcomponent_name=ELEMENT,
            sidebar_title="Begroetingen",
            sidebar_icon="mdi:star-four-points",
            module_url=f"{STATISCH}/sterrenhemel.js?v={_versie()}",
            require_admin=True,
            config={},
        )
    except Exception as fout:  # noqa: BLE001 - zonder paneel werkt de rest gewoon
        _LOGGER.warning("Het paneel Begroetingen kon niet in de zijbalk: %s", fout)


@callback
def verberg_paneel(hass: HomeAssistant) -> None:
    if "frontend" not in hass.config.components:
        return
    from homeassistant.components import frontend

    frontend.async_remove_panel(hass, URL_PAD, warn_if_unknown=False)


def _gegevens(hass: HomeAssistant):
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        return entry.runtime_data
    return None


def _momenten(motor) -> dict[str, dict[str, Any]]:
    return {m: motor.moment_opties(m) for m in (*MOMENTEN, *motor.eigen)}


def _tablets(hass: HomeAssistant) -> list[dict[str, str]]:
    """De Trinity-tablets (apparaten van de integratie Trinity)."""
    ids = {e.entry_id for e in hass.config_entries.async_entries("trinity")}
    if not ids:
        return []
    return sorted(
        (
            {"id": d.id, "naam": d.name_by_user or d.name or d.id}
            for d in dr.async_get(hass).devices.values()
            if d.config_entries & ids
        ),
        key=lambda t: t["naam"].lower(),
    )


def _weergave(gegevens) -> dict[str, Any]:
    return {**WEERGAVE_STANDAARD, **gegevens.opslag.data.get("weergave", {})}


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/lees"})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_lees(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    motor = gegevens.motor
    connection.send_result(
        msg["id"],
        {
            "sterrenbeelden": gegevens.opslag.data["sterrenbeelden"],
            "aangepast": gegevens.opslag.data["aangepast"],
            "momenten": _momenten(motor),
            "personen": [{"naam": p.naam, "kind": p.kind} for p in motor.personen],
            "weergave": _weergave(gegevens),
            "speakers": speakers.lijst(hass),
            "alle_speakers": speakers.alle(hass, gegevens.opslag),
            "tablets": _tablets(hass),
            "tablet": motor.opties.get(CONF_TABLET),
            "eigen": gegevens.opslag.data.get("eigen", []),
            "sjablonen": {
                "sterren": {k: {**v} for k, v in STERREN.items()},
                "groet": GROET,
                "planeten": {b: PLANEET_NAMEN[b] for b in BRONNEN},
                "nevels": {k: NEVELS[k] for k in KEUZES},
                "velden": VELDEN,
                "onderwerpen": list(ONDERWERPEN),
                "uiterlijk": STER_UITERLIJK,
            },
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/bewaar", vol.Required("sterrenbeelden"): dict})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_bewaar(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    nieuw = msg["sterrenbeelden"]
    fouten = []
    for moment, sb in nieuw.items():
        if not gegevens.opslag.bestaat(moment):
            fouten.append(f"Onbekend moment '{moment}'.")
            continue
        fouten.extend(f"{moment}: {fout}" for fout in controleer(sb))
    if fouten:
        connection.send_result(msg["id"], {"bewaard": False, "fouten": fouten})
        return
    await gegevens.opslag.zet_sterrenbeelden(nieuw)
    connection.send_result(msg["id"], {"bewaard": True, "fouten": []})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/proef",
        vol.Required("moment"): str,
        vol.Required("persoon"): str,
        vol.Optional("spreken", default=False): bool,
        vol.Optional("sterrenbeeld"): dict,
        vol.Optional("speaker"): vol.Any(None, str),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_proef(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    if not gegevens.opslag.bestaat(msg["moment"]):
        connection.send_error(msg["id"], "onbekend", "Dat moment bestaat niet (meer).")
        return
    sb = msg.get("sterrenbeeld")
    if sb is not None and (fouten := controleer(sb)):
        connection.send_result(msg["id"], {"fouten": fouten})
        return
    uitkomst = await gegevens.motor.proef(
        msg["moment"], msg["persoon"], msg["spreken"], sterrenbeeld=sb, speaker=msg.get("speaker") or None
    )
    connection.send_result(msg["id"], uitkomst)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/herstel", vol.Required("moment"): str})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_herstel(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    if not gegevens.opslag.bestaat(msg["moment"]):
        connection.send_error(msg["id"], "onbekend", "Dat moment bestaat niet (meer).")
        return
    await gegevens.opslag.herstel([msg["moment"]], [p.info() for p in gegevens.motor.personen])
    connection.send_result(msg["id"], {"sterrenbeeld": gegevens.opslag.sterrenbeeld(msg["moment"])})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/weergave", vol.Optional("weergave"): dict})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_weergave(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    if "weergave" in msg:
        nieuw = {k: v for k, v in msg["weergave"].items() if k in WEERGAVE_STANDAARD}
        gegevens.opslag.data["weergave"] = {**gegevens.opslag.data.get("weergave", {}), **nieuw}
        await gegevens.opslag.bewaar()
    connection.send_result(msg["id"], _weergave(gegevens))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/logboek",
        vol.Optional("dag"): vol.Any(None, str),
        vol.Optional("persoon"): vol.Any(None, str),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_logboek(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    dag, persoon = msg.get("dag") or None, msg.get("persoon") or None
    regels = gegevens.logboek.lees(dag, persoon)
    k = await logboek_kop(hass, gegevens.motor)
    connection.send_result(
        msg["id"],
        {
            "dagen": gegevens.logboek.dagen(),
            "regels": regels,
            "kop": k,
            "tekst": als_tekst(k, regels, dag, persoon),
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/eigen", vol.Required("eigen"): list})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_eigen(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """De eigen sterren en planeten bewaren (de lijst links onder Eigen)."""
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    eigen = [e for e in msg["eigen"] if isinstance(e, dict) and e.get("soort") in ("ster", "planeet")]
    # Controleren met dezelfde regels als een sterrenbeeld.
    proef = {
        "lichamen": {
            "zon": {"soort": "zon"},
            "einde": {"soort": "satelliet"},
            **{f"e{i}": {k: v for k, v in e.items() if k not in ("x", "y")} for i, e in enumerate(eigen)},
        },
        "lijnen": [],
    }
    if fouten := controleer(proef):
        connection.send_result(msg["id"], {"bewaard": False, "fouten": fouten})
        return
    await gegevens.opslag.zet_eigen(eigen)
    connection.send_result(msg["id"], {"bewaard": True, "eigen": eigen})


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/tablet", vol.Required("tablet"): str})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_tablet(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """De wandtablet kiezen vanuit het paneel (hetzelfde als Configure › General › Wall tablet)."""
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    if msg["tablet"] not in {t["id"] for t in _tablets(hass)}:
        connection.send_error(msg["id"], "onbekend", "Dat is geen Trinity-tablet.")
        return
    entry = gegevens.motor.entry
    connection.send_result(msg["id"], {"tablet": msg["tablet"]})
    hass.config_entries.async_update_entry(entry, options={**entry.options, CONF_TABLET: msg["tablet"]})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/moment",
        vol.Optional("sleutel"): vol.Any(None, str),
        vol.Optional("moment"): dict,
        vol.Optional("weg", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_moment(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Een eigen moment maken, wijzigen of weggooien."""
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    opslag, motor = gegevens.opslag, gegevens.motor
    sleutel = msg.get("sleutel")
    if sleutel and sleutel not in opslag.momenten:
        connection.send_error(msg["id"], "onbekend", "Dat eigen moment bestaat niet (meer).")
        return
    if msg["weg"]:
        if not sleutel:
            connection.send_error(msg["id"], "onbekend", "Kies een eigen moment om weg te gooien.")
            return
        await opslag.weg_moment(sleutel)
        motor.herlaad_momenten()
        connection.send_result(msg["id"], {"bewaard": True, "momenten": _momenten(motor)})
        return
    moment, fouten = schoon(msg.get("moment") or {}, [p.naam for p in motor.personen])
    if any(s != sleutel and m["naam"].lower() == moment["naam"].lower() for s, m in opslag.momenten.items()):
        fouten.append(f"Er is al een moment {moment['naam']}.")
    if fouten:
        connection.send_result(msg["id"], {"bewaard": False, "fouten": fouten})
        return
    sleutel = sleutel or f"eigen_{uuid4().hex[:8]}"
    await opslag.zet_moment(sleutel, moment, [p.info() for p in motor.personen])
    motor.herlaad_momenten()
    connection.send_result(
        msg["id"],
        {
            "bewaard": True,
            "sleutel": sleutel,
            "momenten": _momenten(motor),
            "sterrenbeeld": opslag.sterrenbeeld(sleutel),
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/alle_speakers", vol.Required("speakers"): [str]})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_alle_speakers(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Welke speakers bij een supernova horen."""
    gegevens = _gegevens(hass)
    if gegevens is None:
        connection.send_error(msg["id"], "niet_geladen", "Trinity Begroeting is niet geladen.")
        return
    bekend = {"tablet", *(s["entity_id"] for s in speakers.lijst(hass))}
    await gegevens.opslag.zet_alle_speakers([s for s in msg["speakers"] if s in bekend])
    connection.send_result(msg["id"], {"alle_speakers": speakers.alle(hass, gegevens.opslag)})
