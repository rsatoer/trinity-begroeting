"""Opslag: de sterrenbeelden en wat de integratie moet onthouden (wie vandaag al begroet is, herkomst)."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from .const import DOMAIN
from .momenten import BASIS, BED, OPSTAAN, THUIS
from .sterrenbeelden import MOMENTEN, PersoonInfo, alle_standaard, eindes_bijwerken, standaard, standaard_eigen

VERSIE = 1
BEWAREN_DAGEN = 2


class Opslag:
    """Eén bestand in .storage per integratie."""

    def __init__(self, hass: HomeAssistant, entry_id: str) -> None:
        self._store: Store[dict[str, Any]] = Store(hass, VERSIE, f"{DOMAIN}.{entry_id}")
        self.data: dict[str, Any] = {}

    async def laad(self, personen: list[PersoonInfo]) -> None:
        self.data = await self._store.async_load() or {}
        self.data.setdefault("sterrenbeelden", {})
        self.data.setdefault("aangepast", {})
        self.data.setdefault("begroet", {})
        self.data.setdefault("herkomst", {})
        self.data.setdefault("opties", {})
        self.data.setdefault("weergave", {})
        self.data.setdefault("eigen", [])
        self.data.setdefault("momenten", {})
        self.data.setdefault("bezoeken", {})
        self.data.setdefault("bezoek_instellingen", {})
        # Eenmalig: oude supernova's waren een uiterlijk, geen 'alle speakers'.
        if not self.data.get("eindes_bijgewerkt"):
            for sb in self.data["sterrenbeelden"].values():
                eindes_bijwerken(sb, altijd=True)
            self.data["eindes_bijgewerkt"] = True
        # Basisvoorbeelden die nog niet met de hand zijn aangepast, volgen de personen in de instellingen.
        for moment, sb in alle_standaard(personen).items():
            if not self.data["aangepast"].get(moment) or moment not in self.data["sterrenbeelden"]:
                self.data["sterrenbeelden"][moment] = sb
                self.data["aangepast"][moment] = False
        self._ruim_op()
        await self.bewaar()

    async def bewaar(self) -> None:
        await self._store.async_save(self.data)

    def bewaar_later(self) -> None:
        self._store.async_delay_save(lambda: self.data, 5)

    # Sterrenbeelden

    def sterrenbeeld(self, moment: str) -> dict[str, Any]:
        return self.data["sterrenbeelden"][moment]

    async def zet_sterrenbeelden(self, nieuw: dict[str, dict[str, Any]]) -> None:
        for moment, sb in nieuw.items():
            eindes_bijwerken(sb)  # een oude export
            self.data["sterrenbeelden"][moment] = sb
            self.data["aangepast"][moment] = True
        await self.bewaar()

    async def herstel(self, momenten: list[str], personen: list[PersoonInfo]) -> None:
        for moment in momenten:
            if moment in self.momenten:
                self._begin(moment, personen)
                continue
            self.data["sterrenbeelden"][moment] = standaard(moment, personen)
            self.data["aangepast"][moment] = False
        await self.bewaar()

    # Eigen momenten

    @property
    def momenten(self) -> dict[str, dict[str, Any]]:
        return self.data["momenten"]

    def bestaat(self, moment: str) -> bool:
        return moment in MOMENTEN or moment in self.momenten

    async def zet_moment(self, sleutel: str, moment: dict[str, Any], personen: list[PersoonInfo]) -> None:
        oud = self.momenten.get(sleutel)
        self.momenten[sleutel] = moment
        if sleutel not in self.data["sterrenbeelden"]:
            self._begin(sleutel, personen)
        elif oud and oud["naam"] != moment["naam"]:
            for l in self.data["sterrenbeelden"][sleutel]["lichamen"].values():
                if l.get("soort") == "zon" and l.get("naam") == oud["naam"]:
                    l["naam"] = moment["naam"]
        await self.bewaar()

    async def weg_moment(self, sleutel: str) -> None:
        for deel in ("momenten", "sterrenbeelden", "aangepast"):
            self.data[deel].pop(sleutel, None)
        await self.bewaar()

    def _begin(self, sleutel: str, personen: list[PersoonInfo]) -> None:
        m = self.momenten[sleutel]
        basis = BASIS[m["trigger"]] if m["trigger"] in (OPSTAAN, THUIS, BED) else None
        self.data["sterrenbeelden"][sleutel] = standaard_eigen(basis, m["naam"], personen)
        self.data["aangepast"][sleutel] = False

    # Wie is al begroet

    def al_begroet(self, dag: date, moment: str, naam: str) -> bool:
        return naam.lower() in self.data["begroet"].get(dag.isoformat(), {}).get(moment, [])

    def markeer_begroet(self, dag: date, moment: str, naam: str) -> None:
        lijst = self.data["begroet"].setdefault(dag.isoformat(), {}).setdefault(moment, [])
        if naam.lower() not in lijst:
            lijst.append(naam.lower())
        self._ruim_op()
        self.bewaar_later()

    def _ruim_op(self) -> None:
        grens = (dt_util.now().date() - timedelta(days=BEWAREN_DAGEN)).isoformat()
        for dag in [d for d in self.data["begroet"] if d < grens]:
            del self.data["begroet"][dag]

    # Herkomst: de laatste zone waar iemand was

    def zet_herkomst(
        self, naam: str, zone: str, binnen: datetime, verlaten: datetime, zone_id: str | None = None
    ) -> None:
        self.data["herkomst"][naam.lower()] = {
            "zone": zone,
            "zone_id": zone_id,
            "binnen": binnen.isoformat(),
            "verlaten": verlaten.isoformat(),
        }
        self.bewaar_later()

    def herkomst(self, naam: str) -> dict[str, Any] | None:
        return self.data["herkomst"].get(naam.lower())

    # De laatst gekozen optie per ster (om niet twee keer hetzelfde idee te geven)

    async def zet_alle_speakers(self, speakers: list[str]) -> None:
        self.data["alle_speakers"] = speakers
        await self.bewaar()

    @property
    def bezoeken(self) -> dict[str, dict[str, Any]]:
        return self.data["bezoeken"]

    @property
    def bezoek_instellingen(self) -> dict[str, Any]:
        """code: de naam van de gastencode, pir: de bewegingssensoren (None = zoals bij de rest), telefoon."""
        return self.data["bezoek_instellingen"]

    async def zet_eigen(self, eigen: list[dict[str, Any]]) -> None:
        """De eigen sterren en planeten in de lijst links in het paneel."""
        self.data["eigen"] = eigen
        await self.bewaar()

    def vorige_optie(self, sleutel: str) -> int | None:
        return self.data["opties"].get(sleutel)

    def zet_optie(self, sleutel: str, index: int) -> None:
        self.data["opties"][sleutel] = index
        self.bewaar_later()


MOMENT_LIJST = list(MOMENTEN)
