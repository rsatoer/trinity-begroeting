"""De arcadescènes: de lijst in het paneel, het bestand dat pas later laadt, en het adres waarmee de browser ververst."""

from __future__ import annotations

import os
import re

from custom_components.trinity_begroeting import paneel

PANEEL = (paneel.MAP / "sterrenhemel.js").read_text(encoding="utf-8")
ARCADE = (paneel.MAP / "arcade.js").read_text(encoding="utf-8")


def _lijst() -> dict[str, str]:
    blok = PANEEL.split("const ARCADE_LIJST = [", 1)[1].split("];", 1)[0]
    return dict(re.findall(r'\["(arcade_\w+)", "([^"]+)"', blok))


def test_elke_scene_uit_de_lijst_bestaat() -> None:
    gemaakt = re.findall(r'scene\("(arcade_\w+)"', ARCADE) + re.findall(r"SCENES\.(arcade_\w+) =", ARCADE)
    assert len(gemaakt) == 14
    assert sorted(gemaakt) == sorted(_lijst())


def test_elke_tekst_kan_ook_in_het_engels() -> None:
    engels = PANEEL.split("\nconst EN = {", 1)[1].split("\n};", 1)[0]
    teksten = set(_lijst().values())
    for patroon in (r'(?<!\w)V\("([^"]+)"\)', r'(?:praat|kop)(?:16)?\(S, "([^"]+)"', r'roep\((?:t[^,]*, )?"([^"]+)"'):
        teksten |= set(re.findall(patroon, ARCADE))
    assert len(teksten) > 70
    mist = [t for t in teksten if f'"{t}": ' not in engels and not re.search(rf"(?<!\w){re.escape(t)}: ", engels)]
    assert mist == []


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
