"""Sterrenbeelden: de basisvoorbeelden, de route en de regels van een ster."""

from __future__ import annotations

from custom_components.trinity_begroeting.sterrenbeelden import (
    Keuzes,
    MOMENTEN,
    PersoonInfo,
    controleer,
    kies_optie,
    route,
    standaard,
    ster_doet_mee,
)

PERSONEN = [
    PersoonInfo("Robert", onderwerpen=["verbruik", "meldingen", "planten", "sensoren", "herkomst", "grapje"]),
    PersoonInfo("Salina", onderwerpen=["zon_advies", "energie_week", "herkomst", "ideeen", "thee_weekend"]),
    PersoonInfo("Flinn", kind=True),
]


def _namen(sb, pad):
    return [sb["lichamen"][s].get("naam") for s in pad]


def test_basisvoorbeelden_kloppen():
    for moment in MOMENTEN:
        assert controleer(standaard(moment, PERSONEN)) == []


def test_ochtend_route_per_persoon():
    sb = standaard("ochtend", PERSONEN)
    salina = _namen(sb, route(sb, Keuzes(persoon="Salina", dag=0)))
    assert salina[:3] == ["Opgestaan", "Wie?", "Groet"]
    assert "Zon-advies" in salina and "Energie vorige week" in salina
    assert "Verbruik vertellen" not in salina
    robert = _namen(sb, route(sb, Keuzes(persoon="robert", dag=0)))
    assert "Verbruik vertellen" in robert and "Meldingen voorlezen" in robert
    assert robert[-1] == "Einde"


def test_onbekende_code_krijgt_alleen_welkom():
    sb = standaard("middag", PERSONEN)
    namen = _namen(sb, route(sb, Keuzes(persoon="Oma", dag=2)))
    assert "Welkom gast" in namen
    assert "Planten" not in namen


def test_kind_krijgt_kindertaal():
    sb = standaard("middag", PERSONEN)
    pad = route(sb, Keuzes(persoon="Flinn", dag=2))
    sterren = [sb["lichamen"][s] for s in pad if sb["lichamen"][s]["soort"] == "ster"]
    assert "kindertaal" in sterren[0]["tekst"]
    assert any(s.get("vraag") for s in sterren)


def test_nevel_met_dag_en_herkomst():
    sb = {
        "lichamen": {
            "z": {"soort": "zon"},
            "n": {"soort": "nevel", "keuze": "herkomst"},
            "a": {"soort": "ster", "naam": "A", "tekst": ""},
            "b": {"soort": "ster", "naam": "B", "tekst": ""},
            "s": {"soort": "satelliet"},
        },
        "lijnen": [
            {"van": "z", "naar": "n"},
            {"van": "n", "naar": "a", "als": "Massagepraktijk, kimmie"},
            {"van": "n", "naar": "b", "als": "*"},
            {"van": "a", "naar": "s"},
            {"van": "b", "naar": "s"},
        ],
    }
    assert route(sb, Keuzes(persoon="x", dag=0, herkomst="massagepraktijk")) == ["z", "n", "a", "s"]
    assert route(sb, Keuzes(persoon="x", dag=0, herkomst=None)) == ["z", "n", "b", "s"]
    sb["lijnen"][1]["als"] = "label:werk"
    assert route(sb, Keuzes(persoon="x", dag=0, herkomst="curium", labels=["werk"])) == ["z", "n", "a", "s"]
    assert route(sb, Keuzes(persoon="x", dag=0, herkomst="curium", labels=["familie"])) == ["z", "n", "b", "s"]


def test_regels_van_een_ster():
    ster = {"regels": {"dagen": ["za", "zo"], "van": "06:30", "kans": 50}}
    assert ster_doet_mee(ster, 5, 7 * 60, lambda: 0.1) == (True, "")
    assert ster_doet_mee(ster, 2, 7 * 60, lambda: 0.1)[0] is False
    assert ster_doet_mee(ster, 5, 6 * 60, lambda: 0.1)[0] is False
    assert ster_doet_mee(ster, 5, 7 * 60, lambda: 0.9)[0] is False


def test_nooit_twee_keer_hetzelfde_idee():
    for vorige in range(5):
        for k in (0.0, 0.5, 0.99):
            assert kies_optie(["a", "b", "c", "d", "e"], vorige, lambda k=k: k) != vorige


def test_controle_vindt_fouten():
    assert controleer({"lichamen": {}, "lijnen": []})
    fouten = controleer(
        {"lichamen": {"z": {"soort": "zon"}, "x": {"soort": "komeet"}}, "lijnen": [{"van": "z", "naar": "q"}]}
    )
    assert any("komeet" in f for f in fouten)
    assert any("einde" in f for f in fouten)
    assert any("Lijn 1" in f for f in fouten)


def test_voorwaarde_en_eigen_planeet_controleren() -> None:
    from custom_components.trinity_begroeting.sterrenbeelden import slug, voldoet

    sb = {
        "lichamen": {
            "z": {"soort": "zon"},
            "p": {"soort": "planeet", "bron": "eigen", "naam": "Was", "entiteiten": [{"entity_id": "sensor.was"}]},
            "s": {
                "soort": "ster",
                "tekst": "x",
                "regels": {"als": {"entity": "sensor.was", "op": "boven", "waarde": "a"}},
            },
            "e": {"soort": "satelliet", "vorm": "komeet"},
        },
        "lijnen": [],
    }
    fouten = " ".join(controleer(sb))
    assert "woord" in fouten and "getal" in fouten and "zwart gat" in fouten
    assert voldoet("21,5", "boven", "20") and not voldoet("19", "boven", "20")
    assert voldoet("Klaar", "is", "klaar") and voldoet("unavailable", "niet", "klaar")
    assert not voldoet("unavailable", "is", "klaar")
    assert slug("Was machine!") == "was_machine" and slug("2e") == "p_2e"
