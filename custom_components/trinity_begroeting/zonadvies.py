"""Zon-advies: wanneer kunnen grote apparaten op zonnestroom, rekening houdend met de boiler.

De rekensom, per uur van vandaag:
- overschot = voorspelde opwek (Forecast.Solar) min het basisverbruik van het huis;
- de boiler gaat voor: zolang hij nog warmte nodig heeft en het overschot boven de startgrens van
  het zonneladen komt, gaat het overschot (tot zijn laadvermogen) naar de boiler;
- daarna krijgt elk apparaat het eerste blok uren waarin het overschot het apparaat grotendeels dekt;
- koken op inductie kan tot het laatste uur (voor 19:00) met genoeg overschot.

Dit bestand gebruikt niets van Home Assistant, zodat het los te testen is.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

UUR = timedelta(hours=1)
WARMTE_WATER = 1.163  # Wh per liter per graad
BOILER_VOL = 52.0  # °C: zo ver laadt de warmtepomp-ESP de boiler met zonneladen
DEKKING = 0.8  # een apparaat mag voor 20 % uit het net komen
KOKEN_UITERLIJK = 19  # uur


@dataclass
class Apparaat:
    naam: str
    vermogen_w: float
    duur_min: int


def boiler_nodig_wh(temperatuur: float | None, grens: float, liters: float) -> float:
    """Hoeveel warmte de boiler nog wil, als hij onder de grens voor zonneladen zit."""
    if temperatuur is None or temperatuur >= grens:
        return 0.0
    return max(0.0, (BOILER_VOL - temperatuur) * liters * WARMTE_WATER)


def _tijd(t: datetime) -> str:
    return t.strftime("%H:%M")


def advies(
    uren: list[tuple[datetime, float]],
    nu: datetime,
    basis_w: float,
    boiler_wh: float,
    boiler_w: float,
    boiler_start_w: float,
    apparaten: list[Apparaat],
    koken_w: float,
) -> dict[str, Any]:
    """Het advies voor de rest van vandaag. `uren`: (begin van het uur, Wh in dat uur), oplopend."""
    blokken: list[list[Any]] = []  # [begin, overschot W, deel van het uur dat nog komt]
    nog_wh = 0.0
    vandaag = nu.date()
    for begin, wh in sorted(uren):
        if begin.date() != vandaag or begin + UUR <= nu:
            continue
        deel = 1.0 if begin >= nu else (begin + UUR - nu) / UUR
        nog_wh += wh * deel
        blokken.append([begin, wh - basis_w, deel])

    uitkomst: dict[str, Any] = {
        "boiler_eerst": boiler_wh > 0,
        "boiler_klaar": None,
        "koken_tot": None,
        "nog_kwh": round(nog_wh / 1000, 1),
    }

    # De boiler gaat voor.
    nodig = boiler_wh
    for blok in blokken:
        if nodig <= 0:
            break
        begin, over, deel = blok
        if over < boiler_start_w:
            continue
        gebruik = min(boiler_w, over)
        energie = gebruik * deel
        start = max(begin, nu)
        if energie >= nodig:
            klaar = start + timedelta(minutes=nodig / gebruik * 60)
            uitkomst["boiler_klaar"] = _tijd(klaar)
            nodig = 0
        else:
            nodig -= energie
        blok[1] = over - gebruik
    if boiler_wh > 0 and nodig > 0:
        uitkomst["boiler_klaar"] = None

    # Daarna de apparaten, elk in het eerste blok uren dat past.
    for apparaat in apparaten:
        uitkomst[apparaat.naam] = None
        for i in range(len(blokken)):
            # Zoveel uren als het apparaat nodig heeft, vanaf dit uur (het huidige uur telt maar deels).
            reeks: list[list[Any]] = []
            minuten = 0.0
            for blok in blokken[i:]:
                reeks.append(blok)
                minuten += blok[2] * 60
                if minuten >= apparaat.duur_min:
                    break
            if minuten < apparaat.duur_min:
                break
            if all(b[1] >= apparaat.vermogen_w * DEKKING for b in reeks):
                start = max(reeks[0][0], nu)
                eind = start + timedelta(minutes=apparaat.duur_min)
                uitkomst[apparaat.naam] = f"{_tijd(start)} en {_tijd(eind)}"
                for b in reeks:
                    b[1] -= apparaat.vermogen_w
                break

    # Koken op inductie: tot het laatste uur met genoeg overschot.
    for begin, over, deel in blokken:
        if begin.hour < KOKEN_UITERLIJK and deel >= 0.5 and over >= koken_w * DEKKING:
            uitkomst["koken_tot"] = _tijd(begin + UUR)

    return uitkomst
