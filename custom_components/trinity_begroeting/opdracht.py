"""De opdracht voor Trinity: de route langs het sterrenbeeld, met per ster een stukje tekst."""

from __future__ import annotations

import copy
import logging
import random
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.template import Template

from .momenten import ENTITEIT, VAST
from .opslag import Opslag
from .planeten import LEGE_GEGEVENS, Planeten
from .planeten import waarde_tekst
from .sterrenbeelden import ALLE, TABLET, Keuzes, kies_optie, route_en_lijnen, ster_doet_mee, voldoet
from .volume import Volume

_LOGGER = logging.getLogger(__name__)

GROETEN = ((12, "Goedemorgen"), (18, "Goedemiddag"), (24, "Goedenavond"))
PLEK = {
    "opstaan": ("die net is opgestaan", "die net zijn opgestaan"),
    "thuis": ("die net thuiskomt", "die net thuiskomen"),
    "bezoek": ("die op bezoek komt en net binnenkomt", "die op bezoek komen en net binnenkomen"),
    "bed": ("die naar bed gaat", "die naar bed gaan"),
}


@dataclass
class Wie:
    """Voor wie de begroeting is. Bij de nachtwens kunnen het twee mensen samen zijn."""

    naam: str
    kind: bool = False
    huisgenoten: list[str] = field(default_factory=list)


@dataclass
class Opdracht:
    tekst: str
    reserve: str
    route: list[dict[str, str]]
    luisteren_bij_vraag: bool
    geen_luisteren: bool
    # De eindes van de route, met hun volume: "alle" (supernova), "tablet", een media_player, of None (zoals
    # eerder bij het moment ingesteld).
    eindes: list[tuple[str | None, Volume]] = field(default_factory=list)
    # De lijnen die meedoen, als [van, naar], voor de proef in het paneel.
    lijnen: list[list[str]] = field(default_factory=list)


def _groet(nu: datetime) -> str:
    return next(woord for uur, woord in GROETEN if nu.hour < uur)


class Opdrachtmaker:
    """Loopt de route af en maakt de opdracht en de reservetekst."""

    def __init__(self, hass: HomeAssistant, opslag: Opslag, planeten: Planeten) -> None:
        self.hass = hass
        self.opslag = opslag
        self.planeten = planeten

    async def _render(self, sjabloon: str, variabelen: dict[str, Any]) -> str:
        if not sjabloon:
            return ""
        tekst = Template(sjabloon, self.hass).async_render(variabelen, parse_result=False)
        return " ".join(str(tekst).split())

    async def maak(
        self,
        moment: str,
        wie: Wie,
        nu: datetime,
        herkomst: str | None = None,
        labels: list[str] | None = None,
        kans: Callable[[], float] = random.random,
        sterrenbeeld: dict[str, Any] | None = None,
        titel: str | None = None,
        trigger: str | None = None,
    ) -> Opdracht:
        titel = titel or moment
        trigger = trigger or VAST.get(moment, ENTITEIT)
        sb = sterrenbeeld or self.opslag.sterrenbeeld(moment)
        lichamen = sb["lichamen"]
        pad, lijnen = route_en_lijnen(
            sb, Keuzes(persoon=wie.naam, dag=nu.weekday(), herkomst=herkomst, labels=labels or [], kans=kans)
        )
        minuut = nu.hour * 60 + nu.minute

        variabelen: dict[str, Any] = copy.deepcopy(LEGE_GEGEVENS)
        variabelen.update(
            {
                "persoon": wie.naam,
                "tijd": nu.strftime("%H:%M"),
                "groet": _groet(nu),
                "moment": titel,
                "kind": wie.kind,
                "huisgenoten": wie.huisgenoten,
                "huisgenoot": wie.huisgenoten[0] if wie.huisgenoten else "een huisgenoot",
                "keuze": "",
                "waarde": lambda entity_id: waarde_tekst(self.hass, str(entity_id)),
            }
        )
        zon: dict[str, Any] = {}
        eindes: list[tuple[str | None, Volume]] = []

        stukken: list[str] = []
        reserves: list[str] = []
        verslag: list[dict[str, str]] = []
        vraag = False
        geen_luisteren = False
        opgehaald: set[str] = set()

        for sleutel in pad:
            lichaam = lichamen[sleutel]
            soort = lichaam.get("soort")
            naam = lichaam.get("naam") or soort
            if soort == "zon":
                zon = lichaam
                stil = f" · volume {zon['volume']}%" if zon.get("volume") is not None else ""
                verslag.append({"id": sleutel, "soort": soort, "naam": naam, "bijdrage": titel + stil})
            elif soort == "nevel":
                verslag.append({"id": sleutel, "soort": soort, "naam": naam, "bijdrage": wie.naam})
            elif soort == "planeet":
                bron = lichaam.get("bron", "")
                sleutel_bron = f"eigen:{sleutel}" if bron == "eigen" else bron
                if sleutel_bron in opgehaald:
                    continue
                if bron == "eigen":
                    gegevens, samenvatting = self.planeten.eigen(lichaam)
                else:
                    gegevens, samenvatting = await self.planeten.haal(bron, wie.naam, nu)
                variabelen.update(gegevens)
                opgehaald.add(sleutel_bron)
                verslag.append({"id": sleutel, "soort": soort, "naam": naam, "bijdrage": samenvatting})
            elif soort == "ster":
                doet_mee, reden = ster_doet_mee(lichaam, nu.weekday(), minuut, kans)
                als = (lichaam.get("regels") or {}).get("als")
                if doet_mee and als:
                    staat = self.hass.states.get(als["entity"])
                    waarde = staat.state if staat else None
                    if not voldoet(waarde, als["op"], als.get("waarde", "")):
                        doet_mee = False
                        reden = f"{als['entity']} is {waarde}, niet {als['op']} {als.get('waarde', '')}".replace(
                            " niet niet ", " niet "
                        )
                if not doet_mee:
                    verslag.append({"id": sleutel, "soort": soort, "naam": naam, "bijdrage": f"overgeslagen: {reden}"})
                    continue
                opties = lichaam.get("opties") or []
                if opties:
                    index = kies_optie(opties, self.opslag.vorige_optie(f"{moment}.{sleutel}.{wie.naam}"), kans)
                    if index is not None:
                        self.opslag.zet_optie(f"{moment}.{sleutel}.{wie.naam}", index)
                        variabelen["keuze"] = await self._render(opties[index], variabelen)
                try:
                    stuk = await self._render(lichaam.get("tekst", ""), variabelen)
                    reserve = await self._render(lichaam.get("reserve", ""), variabelen)
                except Exception as fout:  # noqa: BLE001 - een kapotte ster slaan we over
                    _LOGGER.warning("Ster %s (%s) gaf een fout: %s", naam, sleutel, fout)
                    verslag.append({"id": sleutel, "soort": soort, "naam": naam, "bijdrage": f"fout: {fout}"})
                    continue
                if stuk:
                    stukken.append(stuk)
                    vraag = vraag or bool(lichaam.get("vraag"))
                    geen_luisteren = geen_luisteren or bool(lichaam.get("geen_luisteren"))
                if reserve:
                    reserves.append(reserve)
                verslag.append({"id": sleutel, "soort": soort, "naam": naam, "bijdrage": stuk or "zegt nu niets"})
            elif soort == "satelliet":
                speaker = ALLE if lichaam.get("vorm") == "supernova" else lichaam.get("speaker") or None
                eindes.append((speaker, Volume.uit(zon, lichaam)))
                waar = (
                    "alle speakers"
                    if speaker == ALLE
                    else "wandtablet"
                    if speaker == TABLET
                    else speaker or "zoals ingesteld bij het moment"
                )
                verslag.append({"id": sleutel, "soort": soort, "naam": naam, "bijdrage": waar})

        if plek := PLEK.get(trigger):
            begin, vorm = f"begroet {wie.naam}, {plek[1 if ' en ' in wie.naam else 0]}", "begroeting"
        else:
            begin, vorm = f"hebt een mededeling voor {wie.naam}", "mededeling"
        kop = (
            f"Je bent Trinity en {begin}. "
            f"Het is {nu.strftime('%H:%M')}. "
            f"Maak van de punten hieronder één korte, natuurlijke {vorm} in het Nederlands, zonder opsomming "
            "en zonder de punten letterlijk voor te lezen. Gebruik alleen de gegevens die hier staan en verzin "
            "geen getallen."
        )
        tekst = kop + "\n" + "\n".join(f"- {stuk}" for stuk in stukken)
        return Opdracht(
            tekst=tekst,
            reserve=" ".join(reserves) or f"{_groet(nu)} {wie.naam}.",
            route=verslag,
            luisteren_bij_vraag=vraag,
            geen_luisteren=geen_luisteren,
            eindes=eindes or [(None, Volume.uit(zon, {}))],
            lijnen=[[sb["lijnen"][i]["van"], sb["lijnen"][i]["naar"]] for i in lijnen],
        )
