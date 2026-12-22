"""Spreken: via de wandtablet (trinity.vraag) of zelf via een andere speaker."""

from __future__ import annotations

import asyncio
import logging
from typing import Any

from homeassistant.core import Context, HomeAssistant

from .const import (
    CONF_ASSISTENT,
    CONF_MUZIEK_ANNULEREN,
    CONF_MUZIEKSPELER,
    CONF_SPEAKER,
    CONF_TABLET,
    CONF_TTS,
    WACHT_OP_ANTWOORD,
)

from .volume import Volume, met_volume

_LOGGER = logging.getLogger(__name__)

# trinity.vraag neemt teksten tot 2000 tekens aan.
MAX_TEKST = 2000


def _kort(tekst: str) -> str:
    if len(tekst) <= MAX_TEKST:
        return tekst
    _LOGGER.warning("De opdracht voor Trinity was %s tekens; ingekort tot %s", len(tekst), MAX_TEKST)
    return tekst[: MAX_TEKST - 1].rsplit("\n", 1)[0]


def speaker_voor(moment_opties: dict[str, Any], einde: str | None) -> str | None:
    """Waar Trinity spreekt: een media_player, of None voor de wandtablet.

    Het einde van de route beslist ("tablet" of een media_player). Zonder keuze daar telt wat eerder bij het
    moment was ingesteld (leeg = wandtablet).
    """
    if einde is not None:
        return None if einde in ("", "tablet") else einde
    return moment_opties.get(CONF_SPEAKER) or None


def speelt_muziek(hass: HomeAssistant, moment_opties: dict[str, Any], speaker: str | None = None) -> str | None:
    """De speler die muziek speelt, als de begroeting daarom moet vervallen. Anders None."""
    if not moment_opties.get(CONF_MUZIEK_ANNULEREN, True):
        return None
    speler = speaker or moment_opties.get(CONF_MUZIEKSPELER)
    if not speler:
        return None
    staat = hass.states.get(speler)
    if staat is not None and staat.state == "playing":
        return speler
    return None


async def spreek(
    hass: HomeAssistant,
    opties: dict[str, Any],
    speaker: str | None,
    tekst: str,
    reserve: str,
    luisteren: bool,
    volume: Volume | None = None,
) -> str:
    """Laat Trinity de begroeting uitspreken (speaker None = de wandtablet). Geeft terug hoe het ging."""
    if not speaker:
        tablet = opties.get(CONF_TABLET)
        if not tablet:
            return "niet gesproken: geen wandtablet ingesteld"
        await hass.services.async_call(
            "trinity",
            "vraag",
            {"tablet": tablet, "tekst": _kort(tekst), "reserve_tekst": reserve[:MAX_TEKST], "luisteren": luisteren},
            blocking=True,
        )
        return "doorgegeven aan de wandtablet"

    return await met_volume(hass, speaker, volume, lambda: _op_speaker(hass, opties, speaker, tekst, reserve))


async def _op_speaker(
    hass: HomeAssistant, opties: dict[str, Any], speaker: str, tekst: str, reserve: str
) -> tuple[str, int]:
    """Trinity om de zin vragen en die op de speaker laten horen. Geeft de uitkomst en het aantal tekens."""
    zin = None
    try:
        from homeassistant.components import conversation

        resultaat = await asyncio.wait_for(
            conversation.async_converse(
                hass,
                text=tekst,
                conversation_id=None,
                context=Context(),
                language="nl",
                agent_id=opties.get(CONF_ASSISTENT),
            ),
            WACHT_OP_ANTWOORD,
        )
        antwoord = resultaat.response
        if getattr(antwoord, "response_type", None) and str(antwoord.response_type).endswith("ERROR"):
            raise RuntimeError("de assistent gaf een foutmelding")
        zin = (antwoord.speech or {}).get("plain", {}).get("speech")
    except Exception as fout:  # noqa: BLE001 - dan de reservetekst
        _LOGGER.warning("Trinity antwoordde niet op de begroeting, dus de reservetekst: %s", fout)
    gebruikt_reserve = not zin
    zin = zin or reserve

    tts = opties.get(CONF_TTS) or next(iter(hass.states.async_entity_ids("tts")), None)
    if not tts:
        return "niet gesproken: geen tekst-naar-spraak gevonden", 0
    await hass.services.async_call(
        "tts",
        "speak",
        {"media_player_entity_id": speaker, "message": zin, "cache": False},
        target={"entity_id": tts},
        blocking=True,
    )
    return f"uitgesproken op {speaker}" + (" (reservetekst)" if gebruikt_reserve else ""), len(zin)
