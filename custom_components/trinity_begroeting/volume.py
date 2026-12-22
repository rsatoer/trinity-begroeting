"""Het volume van een speaker: onthouden, zetten voor de begroeting, en daarna terug.

De zon (begin) zegt welk volume en of het huidige onthouden wordt. Het einde (zwart gat of supernova) zegt
waar het op terugvalt: uit het geheugen, een vast percentage, of zo laten.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_component import DATA_INSTANCES

_LOGGER = logging.getLogger(__name__)

GEHEUGEN = "geheugen"
VAST = "vast"
LATEN = "laten"

# Seconden. Losse waarden, zodat de tests niet hoeven te wachten.
STAP = 0.5
WACHT_OP_START = 20
WACHT_OP_EINDE = 120
NA_EINDE = 1
TEKENS_PER_SECONDE = 13

SPEELT = ("playing", "buffering")


@dataclass
class Volume:
    """Wat de zon en het einde van de route over het volume zeggen."""

    zet: int | None = None
    onthouden: bool = True
    daarna: str = GEHEUGEN
    vast: int | None = None

    @classmethod
    def uit(cls, zon: dict[str, Any], einde: dict[str, Any]) -> Volume:
        return cls(
            zet=zon.get("volume"),
            onthouden=zon.get("onthouden", True) is not False,
            daarna=einde.get("volume_na") or GEHEUGEN,
            vast=einde.get("volume_vast"),
        )

    @property
    def doet_iets(self) -> bool:
        return self.zet is not None or (self.daarna == VAST and self.vast is not None)


def huidig(hass: HomeAssistant, speaker: str) -> tuple[float | None, bool | None]:
    """Volume (0–1) en gedempt. Een speaker in rust (stand 'off') laat zijn volume niet in de staat zien,
    maar weet het vaak wel; daarom ook bij de entiteit zelf kijken."""
    staat = hass.states.get(speaker)
    if staat is None or staat.state == "unavailable":
        return None, None
    niveau = staat.attributes.get("volume_level")
    gedempt = staat.attributes.get("is_volume_muted")
    component = hass.data.get(DATA_INSTANCES, {}).get("media_player")
    entiteit = component.get_entity(speaker) if component else None
    if entiteit is not None:
        if niveau is None:
            niveau = getattr(entiteit, "volume_level", None)
        if gedempt is None:
            gedempt = getattr(entiteit, "is_volume_muted", None)
    return (float(niveau) if isinstance(niveau, int | float) else None), (
        gedempt if isinstance(gedempt, bool) else None
    )


async def _dienst(hass: HomeAssistant, dienst: str, speaker: str, **data: Any) -> None:
    await hass.services.async_call("media_player", dienst, {"entity_id": speaker, **data}, blocking=True)


async def _wacht_tot_klaar(hass: HomeAssistant, speaker: str, tekens: int, speelde_al: bool) -> None:
    """Wachten tot de speaker klaar is met praten. Meldt hij niets, dan schatten we de duur uit de tekst."""

    def speelt() -> bool:
        staat = hass.states.get(speaker)
        return staat is not None and staat.state in SPEELT

    gewacht = 0.0
    if not speelde_al:
        while not speelt() and gewacht < WACHT_OP_START:
            await asyncio.sleep(STAP)
            gewacht += STAP
        if speelt():
            gewacht = 0.0
            while speelt() and gewacht < WACHT_OP_EINDE:
                await asyncio.sleep(STAP)
                gewacht += STAP
            await asyncio.sleep(NA_EINDE)
            return
    await asyncio.sleep(max(0.0, min(WACHT_OP_EINDE, tekens / TEKENS_PER_SECONDE + 3) - gewacht))


async def met_volume(
    hass: HomeAssistant, speaker: str, volume: Volume | None, doe: Callable[[], Awaitable[tuple[str, int]]]
) -> str:
    """Voert `doe` uit (geeft uitkomst en aantal tekens) op het gevraagde volume, en zet het daarna terug."""
    if volume is None or not volume.doet_iets:
        return (await doe())[0]

    niveau, gedempt = huidig(hass, speaker) if volume.onthouden else (None, None)
    if volume.zet is not None and volume.onthouden and volume.daarna == GEHEUGEN and niveau is None:
        uitkomst, _ = await doe()
        return f"{uitkomst} · volume niet aangepast: het huidige volume is niet bekend"

    staat = hass.states.get(speaker)
    speelde_al = staat is not None and staat.state in SPEELT
    verslag: list[str] = []
    try:
        if volume.zet is not None:
            try:
                await _dienst(hass, "volume_set", speaker, volume_level=volume.zet / 100)
                was = f"{round(niveau * 100)}% → " if niveau is not None else ""
                verslag.append(f"volume {was}{volume.zet}%")
                if gedempt:
                    await _dienst(hass, "volume_mute", speaker, is_volume_muted=False)
                    verslag.append("dempen eraf")
            except Exception as fout:  # noqa: BLE001 - dan maar op het gewone volume
                _LOGGER.warning("Volume van %s zetten lukte niet: %s", speaker, fout)
                verslag.append(f"volume zetten lukte niet ({fout})")
        uitkomst, tekens = await doe()
        if not uitkomst.startswith("niet gesproken") and volume.daarna != LATEN:
            await _wacht_tot_klaar(hass, speaker, tekens, speelde_al)
    finally:
        # Ook na een fout: de speaker mag niet op het volume van de begroeting blijven staan.
        terug: float | None = None
        if volume.daarna == VAST and volume.vast is not None:
            terug = volume.vast / 100
        elif volume.daarna == GEHEUGEN and volume.zet is not None:
            terug = niveau
        if terug is not None:
            try:
                await _dienst(hass, "volume_set", speaker, volume_level=terug)
                if volume.daarna == GEHEUGEN and gedempt:
                    await _dienst(hass, "volume_mute", speaker, is_volume_muted=True)
                    verslag.append("daarna weer gedempt")
                verslag.append(f"daarna {'terug naar' if volume.daarna == GEHEUGEN else 'naar'} {round(terug * 100)}%")
            except Exception as fout:  # noqa: BLE001 - melden in het logboek
                _LOGGER.warning("Volume van %s terugzetten lukte niet: %s", speaker, fout)
                verslag.append(f"volume terugzetten lukte niet ({fout})")
        elif volume.zet is not None:
            verslag.append("daarna zo gelaten")
    return f"{uitkomst} · {', '.join(verslag)}"
