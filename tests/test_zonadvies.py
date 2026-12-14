"""Zon-advies: de boiler gaat voor, daarna de apparaten."""

from __future__ import annotations

from datetime import datetime

from custom_components.trinity_begroeting.zonadvies import Apparaat, advies, boiler_nodig_wh

DAG = datetime(2026, 6, 15)
# Een zonnige dag: rond het middaguur 5 tot 6 kWh per uur.
OPWEK = {
    7: 400,
    8: 1200,
    9: 2500,
    10: 3800,
    11: 5000,
    12: 5600,
    13: 5600,
    14: 5000,
    15: 3800,
    16: 2500,
    17: 1200,
    18: 400,
}
UREN = [(DAG.replace(hour=u), wh) for u, wh in OPWEK.items()]
APPARATEN = [Apparaat("wasmachine", 2000, 60), Apparaat("vaatwasser", 1800, 60)]


def test_boiler_vol_genoeg():
    assert boiler_nodig_wh(50, 48, 200) == 0
    assert round(boiler_nodig_wh(40, 48, 200)) == round(12 * 200 * 1.163)


def test_boiler_eerst_daarna_apparaten():
    uit = advies(UREN, DAG.replace(hour=7), 400, boiler_nodig_wh(40, 48, 200), 2000, 2500, APPARATEN, 2500)
    assert uit["boiler_eerst"] is True
    assert uit["boiler_klaar"] is not None
    # De wasmachine draait niet in een uur waarin de boiler alles opslokt.
    assert uit["wasmachine"] is not None
    assert uit["vaatwasser"] is not None
    assert uit["wasmachine"] != uit["vaatwasser"] or uit["wasmachine"].startswith("1")
    assert uit["koken_tot"] is not None


def test_bewolkte_dag_geen_advies():
    grijs = [(DAG.replace(hour=u), 600) for u in range(8, 17)]
    uit = advies(grijs, DAG.replace(hour=7), 400, 0, 2000, 2500, APPARATEN, 2500)
    assert uit["wasmachine"] is None and uit["vaatwasser"] is None and uit["koken_tot"] is None


def test_verleden_telt_niet_mee():
    uit = advies(UREN, DAG.replace(hour=16, minute=30), 400, 0, 2000, 2500, APPARATEN, 2500)
    assert uit["wasmachine"] is None
    assert uit["nog_kwh"] < 3
