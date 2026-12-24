"""Spreken: via de wandtablet (trinity.vraag) of zelf via een andere speaker."""

from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass, field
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


@dataclass
class Doel:
    """Eén plek waar Trinity spreekt: een media_player, of None voor de wandtablet."""

    speaker: str | None
    volume: Volume = field(default_factory=Volume)

    @property
    def naam(self) -> str:
        return self.speaker or "wandtablet"


async def spreek(
    hass: HomeAssistant,
    opties: dict[str, Any],
    doelen: list[Doel],
    tekst: str,
    reserve: str,
    luisteren: bool,
) -> str:
    """Laat Trinity op alle plekken tegelijk spreken. Geeft terug hoe het ging.

    Alle speakers krijgen dezelfde zin. De wandtablet bedenkt zijn eigen zin, want die praat zelf met Trinity.
    """
    zin, gebruikt_reserve = "", False
    if any(d.speaker for d in doelen):
        zin, gebruikt_reserve = await _zin(hass, opties, tekst, reserve)

    async def een(doel: Doel) -> str:
        try:
            if not doel.speaker:
                return await _op_tablet(hass, opties, tekst, reserve, luisteren)
            speaker = doel.speaker
            return await met_volume(
                hass, speaker, doel.volume, lambda: _op_speaker(hass, opties, speaker, zin, gebruikt_reserve)
            )
        except Exception as fout:  # noqa: BLE001 - de andere plekken gaan door
            _LOGGER.warning("Spreken op %s lukte niet: %s", doel.naam, fout)
            return f"fout: {fout}" if len(doelen) == 1 else f"fout op {doel.naam}: {fout}"

    return " + ".join(await asyncio.gather(*(een(d) for d in doelen)))


async def _op_tablet(hass: HomeAssistant, opties: dict[str, Any], tekst: str, reserve: str, luisteren: bool) -> str:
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


async def _zin(hass: HomeAssistant, opties: dict[str, Any], tekst: str, reserve: str) -> tuple[str, bool]:
    """Trinity om de zin vragen. Geeft de zin, en of het de reservetekst is."""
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
    return zin or reserve, not zin


async def _op_speaker(
    hass: HomeAssistant, opties: dict[str, Any], speaker: str, zin: str, gebruikt_reserve: bool
) -> tuple[str, int]:
    """De zin op de speaker laten horen. Geeft de uitkomst en het aantal tekens."""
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
