"""Welke speakers er zijn, en welke bij een supernova ('alle speakers') horen."""

from __future__ import annotations

import re
from typing import Any

from homeassistant.core import HomeAssistant, State
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er

from .opslag import Opslag
from .sterrenbeelden import TABLET

SPEEL_MEDIA = 512  # MediaPlayerEntityFeature.PLAY_MEDIA
GEEN_SPEAKER = {"tv", "receiver", "projector"}
# Geen losse speakers: groepen, tv's en apps.
GEEN_PLATFORM = {
    "androidtv", "androidtv_remote", "apple_tv", "group", "kodi", "plex", "samsungtv", "spotify", "trinity",
    "universal", "webostv",
}  # fmt: skip
GEEN_MODEL = re.compile(r"\b(tv|chromecast|shield|group|groep)\b", re.IGNORECASE)


def _losse_speaker(hass: HomeAssistant, staat: State) -> bool:
    if staat.attributes.get("device_class") in GEEN_SPEAKER or isinstance(staat.attributes.get("entity_id"), list):
        return False
    if not int(staat.attributes.get("supported_features") or 0) & SPEEL_MEDIA:
        return False
    entiteit = er.async_get(hass).async_get(staat.entity_id)
    if entiteit is None:
        return True
    apparaat = dr.async_get(hass).async_get(entiteit.device_id) if entiteit.device_id else None
    return entiteit.platform not in GEEN_PLATFORM and not (apparaat and GEEN_MODEL.search(apparaat.model or ""))


def lijst(hass: HomeAssistant) -> list[dict[str, Any]]:
    uit = [
        {"entity_id": s.entity_id, "naam": str(s.attributes.get("friendly_name") or s.entity_id)}
        for s in hass.states.async_all("media_player")
    ]
    return sorted(uit, key=lambda s: s["naam"].lower())


def alle(hass: HomeAssistant, opslag: Opslag) -> list[str]:
    """De aangevinkte speakers; tot er iets is aangevinkt alle losse speakers, zonder tv's en groepen."""
    gekozen = opslag.data.get("alle_speakers")
    if gekozen is not None:
        return [s for s in gekozen if s == TABLET or hass.states.get(s)]
    return [s.entity_id for s in hass.states.async_all("media_player") if _losse_speaker(hass, s)]
