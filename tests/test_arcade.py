"""Arcade en oorlogen: de lijst in het paneel, de vertaling, en het adres waarmee de browser ververst."""

from __future__ import annotations

import os
import re

from custom_components.trinity_begroeting import paneel

PANEEL = (paneel.MAP / "sterrenhemel.js").read_text(encoding="utf-8")
ARCADE = (paneel.MAP / "arcade.js").read_text(encoding="utf-8")
OORLOG = PANEEL.split("\nconst OORLOGKREET", 1)[1].split("\nconst ARCADE_LIJST", 1)[0]
ENGELS = PANEEL.split("\nconst EN = {", 1)[1].split("\n};", 1)[0]


def _lijst() -> dict[str, str]:
    blok = PANEEL.split("const ARCADE_LIJST = [", 1)[1].split("];", 1)[0]
    return dict(re.findall(r'\["(arcade_\w+)", "([^"]+)"', blok))


def _in_beeld(code: str) -> set[str]:
    """Wat er in beeld geroepen wordt, staat in hoofdletters in de code."""
    zonder_uitleg = re.sub(r"(?m)^\s*//.*$", "", code)
    teksten = set(re.findall(r'"([^"\n]*)"', zonder_uitleg))
    pixels = re.compile(r"[.GR#o ]+")
    return {
        t
        for t in teksten
        if re.search(r"[A-ZÀ-Ý]{2}", t) and t == t.upper() and "#" not in t and not pixels.fullmatch(t)
    }


def _zonder_engels(teksten: set[str]) -> list[str]:
    return sorted(t for t in teksten if f'"{t}": ' not in ENGELS and not re.search(rf"(?<!\w){re.escape(t)}: ", ENGELS))


def test_elke_scene_uit_de_lijst_bestaat() -> None:
    gemaakt = re.findall(r"SCENES\.(arcade_\w+) =", ARCADE)
    assert len(gemaakt) == 16
    assert sorted(gemaakt) == sorted(_lijst())


def test_elke_tekst_kan_ook_in_het_engels() -> None:
    arcade, oorlog = _in_beeld(ARCADE), _in_beeld(OORLOG)
    assert len(arcade) > 150
    assert len(oorlog) > 200
    assert _zonder_engels(arcade | oorlog | set(_lijst().values())) == []


def test_elke_oorlog_heeft_een_naam_en_een_verloop() -> None:
    namen = re.findall(r'naam: "(Oorlog (\d) · [^"]+)"', OORLOG)
    assert [int(n) for _, n in namen] == list(range(1, 8))
    assert _zonder_engels({naam for naam, _ in namen}) == []
    verloop = re.findall(r"(?m)^  (\w+): \{ stil:", OORLOG)
    assert verloop == ["chaos", "kampen", "slag"]
    for stijlen in re.findall(r"stijlen: \[([^\]]+)\]", OORLOG):
        assert set(re.findall(r'"(\w+)"', stijlen)) <= set(verloop)


def test_geen_enkele_oorlog_eindigt_met_knielen() -> None:
    eindes = OORLOG.split("const OORLOGSEINDE = {", 1)[1].split("\n};", 1)[0]
    assert len(re.findall(r"(?m)^  (\w+): \(O\) =>", eindes)) == 6
    assert not re.search(r"kniel|aanbid|HEIL|TRINITY", eindes, re.IGNORECASE)


def test_elke_schakelaar_heeft_een_beginstand() -> None:
    schakelaars = set(re.findall(r'_schakel\("(\w+)"', PANEEL))
    assert {"arcade", "lichtjes", "schieten"} <= schakelaars
    assert schakelaars <= set(paneel.WEERGAVE_STANDAARD)


def test_versie_volgt_het_nieuwste_bestand(tmp_path, monkeypatch) -> None:
    for naam, tijd in (("sterrenhemel.js", 1000), ("arcade.js", 2000), ("iets.txt", 9000)):
        (tmp_path / naam).write_text("")
        os.utime(tmp_path / naam, (tijd, tijd))
    monkeypatch.setattr(paneel, "MAP", tmp_path)
    assert paneel._versie() == "2000"
    for bestand in tmp_path.glob("*.js"):
        bestand.unlink()
    assert paneel._versie() == "0"
