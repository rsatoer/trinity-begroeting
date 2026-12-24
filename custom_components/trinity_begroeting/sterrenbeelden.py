"""Sterrenbeelden: per moment een route langs hemellichamen die samen één begroeting maken.

Soorten hemellichamen:
- zon: het begin van een moment. Wanneer het moment begint, regelt de motor (opstaan, alarm, thuiskomst).
- nevel: een keuze. Elke lijn uit een nevel heeft een voorwaarde ("als"); de eerste die past wint.
- planeet: haalt gegevens op of rekent iets uit (zie planeten.py), voor de sterren erna.
- ster: een stukje opdracht voor Trinity (Jinja), met een reservetekst als Trinity niet antwoordt.
- satelliet: het einde van de route.

Dit bestand gebruikt niets van Home Assistant, zodat het los te testen is.
"""

from __future__ import annotations

import random
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

VERSIE = 1

MOMENTEN = ("ochtend", "middag", "avond", "nacht")
SOORTEN = ("zon", "nevel", "planeet", "ster", "satelliet")
KEUZES = ("persoon", "dag", "herkomst", "kans")
BRONNEN = ("weer", "zon", "verbruik", "herkomst", "planten", "sensoren", "meldingen", "eigen")
# Hoe een hemellichaam eruitziet (alleen voor het paneel).
STERVORMEN = ("fonkel", "straal", "pulsar", "komeet", "hoop")
STERKLEUREN = ("wit", "blauw", "geel", "rood", "groen", "paars")
PLANEETVORMEN = ("banden", "ring", "maantje", "maantjes", "wolken", "kraters", "stippen")
EINDES = ("zwart_gat", "supernova")
VOLUME_NA = ("geheugen", "vast", "laten")
# Het einde van de lijn: waar Trinity spreekt.
TABLET = "tablet"
ALLE = "alle"  # een supernova
VERGELIJKINGEN = ("is", "niet", "boven", "onder")
ONDERWERPEN = (
    "zon_advies",
    "energie_week",
    "verbruik",
    "meldingen",
    "planten",
    "sensoren",
    "herkomst",
    "ideeen",
    "thee_weekend",
    "grapje",
)
DAGEN = ("ma", "di", "wo", "do", "vr", "za", "zo")
ANDERS = ("*", "anders")


# ---------------------------------------------------------------------------
# De teksten van de basissterren. Personen staan er niet in: die komen uit de instellingen.
# ---------------------------------------------------------------------------

GROET = {
    "ochtend": "Wens {{ persoon }} goedemorgen en noem de tijd ({{ tijd }}), niet de datum.",
    "middag": "Wens {{ persoon }} een fijne middag en noem de tijd ({{ tijd }}).",
    "avond": "Wens {{ persoon }} een fijne avond en noem de tijd ({{ tijd }}).",
    "nacht": "Wens {{ persoon }} welterusten, kort en warm.",
}
GROET_RESERVE = {
    "ochtend": "Goedemorgen {{ persoon }}, het is {{ tijd }}.",
    "middag": "Goedemiddag {{ persoon }}, het is {{ tijd }}.",
    "avond": "Goedenavond {{ persoon }}, het is {{ tijd }}.",
    "nacht": "Welterusten {{ persoon }}.",
}
GROET_KIND = (
    "{{ persoon }} is een kind. Begroet {{ persoon }} vrolijk en kort, in kindertaal, en noem de tijd ({{ tijd }})."
)

STERREN: dict[str, dict[str, Any]] = {
    "weerbericht": {
        "naam": "Weerbericht",
        "tekst": (
            "Vertel op een ludieke manier het weer van vandaag: {{ weer.soort }}, nu {{ weer.nu }} graden, "
            "vandaag tussen {{ weer.laag }} en {{ weer.hoog }} graden"
            "{% if weer.regen is not none %}, {{ weer.regen }} procent kans op regen{% endif %}."
            "{% if glad %} Waarschuw dat het glad kan zijn: pas op dat je niet uitglijdt op de brug, "
            "of trek je schaatsen maar aan.{% endif %}"
        ),
        "reserve": (
            "Het wordt {{ weer.soort }}, tussen {{ weer.laag }} en {{ weer.hoog }} graden."
            "{% if glad %} Pas op, het kan glad zijn.{% endif %}"
        ),
        "regels": {"van": "06:30"},
    },
    "weer_kind": {
        "naam": "Weer voor een kind",
        "tekst": "Vertel in kindertaal wat voor weer het vandaag wordt: {{ weer.soort }}, {{ weer.laag }} tot {{ weer.hoog }} graden.",
        "reserve": "Het wordt {{ weer.soort }}.",
    },
    "vrolijk": {
        "naam": "Vrolijk",
        "tekst": (
            "Zeg iets vrolijks: een korte grap, een wist-je-datje of een urban legend. "
            "Geen nieuws, want dat kun je niet controleren."
        ),
        "reserve": "",
        "regels": {"van": "06:30"},
    },
    "zon_advies": {
        "naam": "Zon-advies",
        "tekst": (
            "{% if zon.boiler_eerst %}Vertel dat de zon eerst de boiler vult"
            "{% if zon.boiler_klaar %}, tot ongeveer {{ zon.boiler_klaar }}{% endif %}. {% endif %}"
            "Vertel {{ persoon }} wanneer apparaten op zonnestroom kunnen draaien. "
            "Wasmachine: {% if zon.wasmachine %}tussen {{ zon.wasmachine }}{% else %}vandaag niet op de zon{% endif %}. "
            "Vaatwasser: {% if zon.vaatwasser %}tussen {{ zon.vaatwasser }}{% else %}vandaag niet op de zon{% endif %}. "
            "{% if zon.koken_tot %}Koken op inductie kan op de zon tot ongeveer {{ zon.koken_tot }}. {% endif %}"
            "{% if zon.vandaag_kwh is not none %}Verwachte zonne-energie vandaag: {{ zon.vandaag_kwh }} kWh.{% endif %}"
        ),
        "reserve": "{% if zon.wasmachine %}De wasmachine kan op de zon tussen {{ zon.wasmachine }}.{% endif %}",
    },
    "energie_week": {
        "naam": "Energie vorige week",
        "tekst": (
            "{% if verbruik.week.vorige is not none %}Vertel hoe het gezin het vorige week deed met energie: "
            "{{ verbruik.week.vorige }} kWh verbruikt"
            "{% if verbruik.week.verschil_ervoor is not none %}, {{ verbruik.week.verschil_ervoor }} procent "
            "ten opzichte van de week ervoor{% endif %}"
            "{% if verbruik.week.verschil_vorig_jaar is not none %} en {{ verbruik.week.verschil_vorig_jaar }} procent "
            "ten opzichte van dezelfde week vorig jaar{% endif %}"
            "{% if verbruik.week.eigen_zon is not none %}, waarvan {{ verbruik.week.eigen_zon }} procent eigen zonnestroom{% endif %}. "
            "Een positief verschil is meer verbruik. Zeg of we goed bezig zijn.{% endif %}"
        ),
        "reserve": "",
        "regels": {"dagen": ["ma"], "van": "06:30"},
    },
    "verbruik": {
        "naam": "Verbruik vertellen",
        "tekst": (
            "{% if verbruik.gisteren is not none %}Vertel {{ persoon }} dat we gisteren {{ verbruik.gisteren }} kWh "
            "verbruikten{% if verbruik.verschil is not none %}, {{ verbruik.verschil }} procent ten opzichte van "
            "een gewone {{ verbruik.dag }}{% endif %}"
            "{% if verbruik.eigen_zon is not none %}, met {{ verbruik.eigen_zon }} procent eigen zonnestroom{% endif %}. "
            "Een positief verschil is meer verbruik. Zeg kort en eerlijk of dat goed is.{% endif %}"
        ),
        "reserve": "{% if verbruik.gisteren is not none %}Gisteren verbruikten we {{ verbruik.gisteren }} kWh.{% endif %}",
    },
    "meldingen": {
        "naam": "Meldingen voorlezen",
        "tekst": "{% if meldingen.aantal %}Noem kort deze meldingen: {{ meldingen.lijst | join('; ') }}.{% endif %}",
        "reserve": "{% if meldingen.aantal %}Er {{ 'is' if meldingen.aantal == 1 else 'zijn' }} {{ meldingen.aantal }} {{ 'melding' if meldingen.aantal == 1 else 'meldingen' }}.{% endif %}",
    },
    "herkomst": {
        "naam": "Waar vandaan",
        "tekst": (
            "{% if herkomst.zone %}{{ persoon }} komt net van {{ herkomst.zone }} en was daar {{ herkomst.duur }}. "
            "Wat we over deze plek weten: {{ herkomst.beschrijving }}. "
            "Heet {{ persoon }} welkom thuis en vraag op een persoonlijke, passende manier hoe het was.{% endif %}"
        ),
        "reserve": "",
        "vraag": True,
    },
    "idee": {
        "naam": "Idee",
        "tekst": "Doe {{ persoon }} spontaan één voorstel, met dit als idee: {{ keuze }}.",
        "reserve": "",
        "regels": {"kans": 33},
        "opties": [
            "wat er vanavond gekookt kan worden",
            "iets leuks om samen met {{ huisgenoten | join(' en ') }} te doen",
            "een leuk uitje",
            "een vriendin of vriend even bellen",
            "een plagerig grapje over {{ huisgenoot }} aan het werk zetten: de afwas, de was ophangen, leren strijken of een klusje",
        ],
    },
    "planten": {
        "naam": "Planten",
        "tekst": (
            "{% if planten.lijst %}Vertel welke planten aandacht nodig hebben: {{ planten.lijst | join(', ') }}."
            "{% else %}Zeg kort dat de planten het goed doen.{% endif %}"
        ),
        "reserve": "{% if planten.lijst %}Deze planten hebben aandacht nodig: {{ planten.lijst | join(', ') }}.{% endif %}",
    },
    "sensoren": {
        "naam": "Sensoren",
        "tekst": (
            "{% if sensoren.lijst %}Deze sensoren reageren niet meer of hebben een bijna lege batterij: "
            "{{ sensoren.lijst | join(', ') }}. Zeg dat de batterij misschien vervangen moet worden.{% endif %}"
        ),
        "reserve": "",
    },
    "thee": {
        "naam": "Thee",
        "tekst": "Zeg {{ persoon }} dat er tijd is voor een kop thee, met de voetjes op de bank.",
        "reserve": "",
        "regels": {"dagen": ["za", "zo"]},
    },
    "grapje": {
        "naam": "Grapje",
        "tekst": "Maak een opbeurende, vrolijke of grappige opmerking.",
        "reserve": "",
    },
    "dag_kind": {
        "naam": "Hoe was je dag",
        "tekst": "Vraag {{ persoon }} in kindertaal hoe de dag was.",
        "reserve": "",
        "vraag": True,
    },
    "gast": {
        "naam": "Welkom gast",
        "tekst": "Heet {{ persoon }} kort welkom. Vertel niets over het huis, de bewoners of het alarm.",
        "reserve": "Welkom {{ persoon }}.",
        "geen_luisteren": True,
    },
}

# Per onderwerp: (moment, planeet ervoor of None, ster)
ONDERWERP_STERREN: dict[str, list[tuple[str, str | None, str]]] = {
    "zon_advies": [("ochtend", "zon", "zon_advies")],
    "energie_week": [("ochtend", "verbruik", "energie_week")],
    "verbruik": [("ochtend", "verbruik", "verbruik")],
    "meldingen": [("ochtend", "meldingen", "meldingen")],
    "herkomst": [("middag", "herkomst", "herkomst"), ("avond", "herkomst", "herkomst")],
    "ideeen": [("middag", None, "idee")],
    "planten": [("middag", "planten", "planten")],
    "sensoren": [("middag", "sensoren", "sensoren")],
    "thee_weekend": [("avond", None, "thee")],
    "grapje": [("avond", None, "grapje")],
}

PLANEET_NAMEN = {
    "weer": "Weer",
    "zon": "Zon en boiler",
    "verbruik": "Verbruik",
    "herkomst": "Herkomst",
    "planten": "Planten",
    "sensoren": "Sensoren",
    "meldingen": "Meldingen",
    "eigen": "Eigen planeet",
}

ZON_NAMEN = {"ochtend": "Opgestaan", "middag": "Thuiskomst", "avond": "Thuiskomst", "nacht": "Naar bed"}


# ---------------------------------------------------------------------------
# De basisvoorbeelden, opgebouwd uit de personen in de instellingen
# ---------------------------------------------------------------------------


@dataclass
class PersoonInfo:
    """Wat een sterrenbeeld van een persoon moet weten."""

    naam: str
    kind: bool = False
    onderwerpen: list[str] = field(default_factory=list)


class _Bouwer:
    def __init__(self) -> None:
        self.lichamen: dict[str, dict[str, Any]] = {}
        self.lijnen: list[dict[str, Any]] = []
        self._teller = 0

    def voeg(self, soort: str, x: float, y: float, **velden: Any) -> str:
        self._teller += 1
        sleutel = f"{soort}_{self._teller}"
        self.lichamen[sleutel] = {"soort": soort, "x": round(x), "y": round(y), **velden}
        return sleutel

    def lijn(self, van: str, naar: str, als: str | None = None) -> None:
        lijn: dict[str, Any] = {"van": van, "naar": naar}
        if als is not None:
            lijn["als"] = als
        self.lijnen.append(lijn)


# Vorm en kleur van de sterren in de basisvoorbeelden.
STER_UITERLIJK = {
    "weerbericht": ("fonkel", "blauw"),
    "weer_kind": ("fonkel", "blauw"),
    "vrolijk": ("komeet", "geel"),
    "grapje": ("komeet", "geel"),
    "idee": ("komeet", "paars"),
    "zon_advies": ("fonkel", "geel"),
    "energie_week": ("fonkel", "groen"),
    "verbruik": ("fonkel", "groen"),
    "meldingen": ("fonkel", "rood"),
    "sensoren": ("fonkel", "rood"),
    "planten": ("fonkel", "groen"),
    "thee": ("fonkel", "paars"),
    "gast": ("fonkel", "wit"),
}


def slug(tekst: str) -> str:
    """Een naam als variabele: 'Was machine!' → 'was_machine'."""
    uit = "".join(t if t.isalnum() else "_" for t in str(tekst).lower()).strip("_")
    while "__" in uit:
        uit = uit.replace("__", "_")
    if not uit or uit[0].isdigit():
        uit = f"p_{uit}"
    return uit


def _ster(sleutel: str, **extra: Any) -> dict[str, Any]:
    basis = STERREN[sleutel]
    vorm, kleur = STER_UITERLIJK.get(sleutel, ("pulsar" if basis.get("vraag") else "fonkel", "wit"))
    if basis.get("vraag"):
        vorm = "pulsar"
    ster = {
        "naam": basis["naam"],
        "tekst": basis["tekst"],
        "reserve": basis.get("reserve", ""),
        "vorm": vorm,
        "kleur": kleur,
    }
    for veld in ("regels", "opties", "vraag", "geen_luisteren"):
        if veld in basis:
            waarde = basis[veld]
            ster[veld] = (
                dict(waarde) if isinstance(waarde, dict) else list(waarde) if isinstance(waarde, list) else waarde
            )
    ster.update(extra)
    return ster


def standaard(moment: str, personen: list[PersoonInfo]) -> dict[str, Any]:
    """Het basissterrenbeeld voor een moment: een tak per persoon, met de onderwerpen van die persoon."""
    b = _Bouwer()
    zon = b.voeg("zon", 80, 280, naam=ZON_NAMEN[moment], maan=moment == "nacht")
    wie = b.voeg("nevel", 200, 280, naam="Wie?", keuze="persoon")
    b.lijn(zon, wie)
    satelliet = b.voeg("satelliet", 860, 280, naam="Einde", vorm="zwart_gat")

    takken: list[tuple[str, list[tuple[str, str | None, str, dict[str, Any]]]]] = []
    for persoon in personen:
        stappen: list[tuple[str, str | None, str, dict[str, Any]]] = []
        if persoon.kind:
            stappen.append(
                (
                    "ster",
                    None,
                    "",
                    {
                        "naam": "Groet",
                        "tekst": GROET_KIND,
                        "reserve": GROET_RESERVE[moment],
                        "vorm": "hoop",
                        "kleur": "geel",
                    },
                )
            )
            if moment == "ochtend":
                stappen.append(("ster", "weer", "weer_kind", {}))
            if moment in ("middag", "avond"):
                stappen.append(("ster", None, "dag_kind", {}))
        else:
            stappen.append(
                (
                    "ster",
                    None,
                    "",
                    {
                        "naam": "Groet",
                        "tekst": GROET[moment],
                        "reserve": GROET_RESERVE[moment],
                        "vorm": "straal",
                        "kleur": "geel",
                    },
                )
            )
            if moment == "ochtend":
                stappen.append(("ster", "weer", "weerbericht", {}))
                stappen.append(("ster", None, "vrolijk", {}))
            for onderwerp in ONDERWERPEN:
                if onderwerp not in persoon.onderwerpen:
                    continue
                for m, planeet, ster in ONDERWERP_STERREN[onderwerp]:
                    if m == moment:
                        stappen.append(("ster", planeet, ster, {}))
        takken.append((persoon.naam, stappen))

    # Iedereen anders (een gast met een eigen code, of samen naar bed): alleen een korte groet.
    if moment == "nacht":
        takken.append(
            (
                "*",
                [
                    (
                        "ster",
                        None,
                        "",
                        {
                            "naam": "Groet",
                            "tekst": GROET["nacht"],
                            "reserve": GROET_RESERVE["nacht"],
                            "vorm": "straal",
                            "kleur": "geel",
                        },
                    )
                ],
            )
        )
    else:
        takken.append(("*", [("ster", None, "gast", {})]))

    aantal = len(takken)
    for i, (naam, stappen) in enumerate(takken):
        y = 280 if aantal == 1 else 90 + i * (380 / (aantal - 1))
        vorige = wie
        x = 300
        eerste = True
        planeten_gehad: set[str] = set()
        for _, planeet, ster_sleutel, extra in stappen:
            if planeet and planeet not in planeten_gehad:
                p = b.voeg("planeet", x, y, naam=PLANEET_NAMEN[planeet], bron=planeet)
                b.lijn(vorige, p, naam if eerste else None)
                vorige, eerste = p, False
                planeten_gehad.add(planeet)
                x += 70
            ster = _ster(ster_sleutel, **extra) if ster_sleutel else {"reserve": "", **extra}
            s = b.voeg("ster", x, y, **ster)
            b.lijn(vorige, s, naam if eerste else None)
            vorige, eerste = s, False
            x += 70
        b.lijn(vorige, satelliet)

    return {"versie": VERSIE, "moment": moment, "lichamen": b.lichamen, "lijnen": b.lijnen}


def standaard_eigen(basis: str | None, naam: str, personen: list[PersoonInfo]) -> dict[str, Any]:
    """Het begin van een eigen moment: een kopie van het vaste moment waar het op lijkt, of één ster."""
    if basis:
        sb = standaard(basis, personen)
        next(l for l in sb["lichamen"].values() if l["soort"] == "zon")["naam"] = naam
        return sb
    b = _Bouwer()
    zon = b.voeg("zon", 100, 240, naam=naam)
    ster = b.voeg(
        "ster",
        320,
        240,
        naam="Mededeling",
        tekst=f"Vertel dit: {naam}.",
        reserve=f"{naam}.",
        vorm="straal",
        kleur="geel",
    )
    einde = b.voeg("satelliet", 560, 240, naam="Einde", vorm="zwart_gat", speaker=TABLET)
    b.lijn(zon, ster)
    b.lijn(ster, einde)
    return {"versie": VERSIE, "lichamen": b.lichamen, "lijnen": b.lijnen}


def alle_standaard(personen: list[PersoonInfo]) -> dict[str, dict[str, Any]]:
    return {moment: standaard(moment, personen) for moment in MOMENTEN}


# ---------------------------------------------------------------------------
# Controleren
# ---------------------------------------------------------------------------


def _procent_of_leeg(waarde: Any) -> bool:
    return waarde is None or (isinstance(waarde, int | float) and not isinstance(waarde, bool) and 0 <= waarde <= 100)


def controleer(sb: Any) -> list[str]:
    """Fouten in een sterrenbeeld, in gewone taal. Leeg = goed."""
    fouten: list[str] = []
    if not isinstance(sb, dict):
        return ["Een sterrenbeeld moet een object zijn."]
    lichamen = sb.get("lichamen")
    lijnen = sb.get("lijnen")
    if not isinstance(lichamen, dict) or not lichamen:
        return ["Er staan geen hemellichamen in."]
    if not isinstance(lijnen, list):
        return ["'lijnen' moet een lijst zijn."]
    zonnen = [k for k, v in lichamen.items() if isinstance(v, dict) and v.get("soort") == "zon"]
    if len(zonnen) != 1:
        fouten.append(f"Er moet precies één zon zijn, er zijn er {len(zonnen)}.")
    if not any(isinstance(v, dict) and v.get("soort") == "satelliet" for v in lichamen.values()):
        fouten.append("Er moet minstens één einde zijn (zwart gat of supernova).")
    for sleutel, lichaam in lichamen.items():
        if not isinstance(lichaam, dict):
            fouten.append(f"{sleutel}: moet een object zijn.")
            continue
        soort = lichaam.get("soort")
        if soort not in SOORTEN:
            fouten.append(f"{sleutel}: onbekende soort '{soort}'.")
        elif soort == "ster":
            if not isinstance(lichaam.get("tekst", ""), str):
                fouten.append(f"{sleutel}: 'tekst' moet tekst zijn.")
            als = (lichaam.get("regels") or {}).get("als")
            if als is not None and (
                not isinstance(als, dict) or not als.get("entity") or als.get("op") not in VERGELIJKINGEN
            ):
                fouten.append(f"{sleutel}: de voorwaarde heeft een entiteit en is/niet/boven/onder nodig.")
            elif als and als.get("op") in ("boven", "onder") and _getal(als.get("waarde")) is None:
                fouten.append(f"{sleutel}: bij boven of onder moet de waarde een getal zijn.")
        elif soort == "nevel" and lichaam.get("keuze") not in KEUZES:
            fouten.append(f"{sleutel}: onbekende keuze '{lichaam.get('keuze')}'.")
        elif soort == "planeet" and lichaam.get("bron") not in BRONNEN:
            fouten.append(f"{sleutel}: onbekende bron '{lichaam.get('bron')}'.")
        elif soort == "planeet" and lichaam.get("bron") == "eigen":
            entiteiten = lichaam.get("entiteiten")
            if not isinstance(entiteiten, list) or not entiteiten:
                fouten.append(f"{sleutel}: een eigen planeet heeft minstens één entiteit nodig.")
            elif any(not isinstance(e, dict) or not e.get("entity_id") or not e.get("woord") for e in entiteiten):
                fouten.append(f"{sleutel}: elke entiteit van een eigen planeet heeft een woord nodig.")
        elif soort == "zon" and not _procent_of_leeg(lichaam.get("volume")):
            fouten.append("Het volume van de zon moet tussen 0 en 100 liggen.")
        elif soort == "satelliet":
            if lichaam.get("vorm", "zwart_gat") not in EINDES:
                fouten.append(f"{sleutel}: een einde is een zwart gat of een supernova.")
            if lichaam.get("volume_na", "geheugen") not in VOLUME_NA:
                fouten.append(f"{sleutel}: onbekende keuze voor het volume daarna.")
            elif lichaam.get("volume_na") == "vast" and lichaam.get("volume_vast") is None:
                fouten.append(f"{sleutel}: vul het vaste volume in.")
            if not _procent_of_leeg(lichaam.get("volume_vast")):
                fouten.append(f"{sleutel}: het vaste volume moet tussen 0 en 100 liggen.")
    for i, lijn in enumerate(lijnen):
        if not isinstance(lijn, dict) or lijn.get("van") not in lichamen or lijn.get("naar") not in lichamen:
            fouten.append(f"Lijn {i + 1} verbindt hemellichamen die niet bestaan.")
    return fouten


# ---------------------------------------------------------------------------
# De route
# ---------------------------------------------------------------------------


@dataclass
class Keuzes:
    """Waar de nevels naar kijken."""

    persoon: str
    dag: int  # 0 = maandag
    herkomst: str | None = None
    labels: list[str] = field(default_factory=list)
    kans: Callable[[], float] = field(default=random.random)


DAGEN_EN = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


def _dag_nummer(woord: str) -> int | None:
    """Een dag, in het Nederlands of Engels: za, zaterdag, sat of saturday."""
    kort = woord.strip().lower()
    if kort[:3] in DAGEN_EN:
        return DAGEN_EN.index(kort[:3])
    if kort[:2] in DAGEN:
        return DAGEN.index(kort[:2])
    return int(kort) % 7 if kort.isdigit() else None


def _past(keuze: str, als: str, k: Keuzes) -> bool:
    waarden = [w.strip().lower() for w in str(als).split(",") if w.strip()]
    if keuze == "persoon":
        return k.persoon.strip().lower() in waarden
    if keuze == "dag":
        return k.dag in {_dag_nummer(w) for w in waarden}
    if keuze == "herkomst":
        if k.herkomst is None:
            return "geen" in waarden or "none" in waarden
        labels = {f"label:{label.strip().lower()}" for label in k.labels}
        return k.herkomst.strip().lower() in waarden or bool(labels & set(waarden))
    if keuze == "kans":
        try:
            return k.kans() * 100 < float(waarden[0])
        except (ValueError, IndexError):
            return False
    return False


def _norm(als: Any) -> str:
    tekst = "*" if als is None else str(als).strip().lower()
    return "*" if tekst in ANDERS else tekst


def _takken(sb: dict[str, Any], sleutel: str, k: Keuzes) -> list[int]:
    """De lijnen die vanaf dit hemellichaam meedoen, van boven naar beneden in de hemel.

    Normaal doen alle lijnen mee. Een nevel kiest: de eerste voorwaarde die past (of anders *), met alle lijnen
    die precies diezelfde voorwaarde hebben.
    """
    lichamen = sb["lichamen"]
    uit = [(i, l) for i, l in enumerate(sb["lijnen"]) if l.get("van") == sleutel and l.get("naar") in lichamen]
    lichaam = lichamen[sleutel]
    if lichaam.get("soort") == "satelliet":
        return []
    if lichaam.get("soort") == "nevel":
        keuze = lichaam.get("keuze", "persoon")
        raak = next(
            (_norm(l.get("als")) for _, l in uit if _norm(l.get("als")) != "*" and _past(keuze, l["als"], k)), "*"
        )
        uit = [(i, l) for i, l in uit if _norm(l.get("als")) == raak]
    plek = {i: lichamen[l["naar"]] for i, l in uit}
    return sorted(plek, key=lambda i: (plek[i].get("y") or 0, plek[i].get("x") or 0))


def route_en_lijnen(sb: dict[str, Any], k: Keuzes) -> tuple[list[str], list[int]]:
    """De hemellichamen op de route vanaf de zon, elk één keer, en de lijnen die meedoen.

    Alles komt pas aan de beurt na wat ervoor zit, ook als takken weer samenkomen. Een kring wordt doorgeknipt.
    """
    start = next((s for s, l in sb["lichamen"].items() if l.get("soort") == "zon"), None)
    if start is None:
        return [], []
    klaar: list[str] = []
    gezien = {start}
    lijnen: list[int] = []
    # Diepte eerst, van onder naar boven; achterstevoren gelezen staat de bovenste tak dan vooraan.
    stapel = [(start, _takken(sb, start, k))]
    lijnen += stapel[0][1]
    while stapel:
        sleutel, open_takken = stapel[-1]
        if not open_takken:
            klaar.append(sleutel)
            stapel.pop()
            continue
        naar = sb["lijnen"][open_takken[-1]]["naar"]
        stapel[-1] = (sleutel, open_takken[:-1])
        if naar not in gezien:
            gezien.add(naar)
            takken = _takken(sb, naar, k)
            lijnen += takken
            stapel.append((naar, takken))
    return klaar[::-1], lijnen


def route(sb: dict[str, Any], k: Keuzes) -> list[str]:
    return route_en_lijnen(sb, k)[0]


def eindes_bijwerken(sb: dict[str, Any], altijd: bool = False) -> None:
    """Een supernova was eerst alleen een ander uiterlijk, met één speaker. Zo'n oude supernova wordt een zwart
    gat met dezelfde speaker; anders zou hij ineens in het hele huis klinken."""
    for l in sb.get("lichamen", {}).values():
        if isinstance(l, dict) and l.get("soort") == "satelliet" and l.get("vorm") == "supernova":
            if altijd or l.get("speaker"):
                l["vorm"] = "zwart_gat"


def _getal(waarde: Any) -> float | None:
    try:
        return float(str(waarde).replace(",", "."))
    except (TypeError, ValueError):
        return None


def voldoet(staat: str | None, op: str, waarde: Any) -> bool:
    """Klopt de voorwaarde van een ster? Onbekend of onbereikbaar telt als nee (behalve bij 'is niet')."""
    if staat is None or staat in ("unknown", "unavailable"):
        return op == "niet" and str(waarde).strip().lower() not in ("unknown", "unavailable", "")
    if op in ("is", "niet"):
        gelijk = staat.strip().lower() == str(waarde).strip().lower()
        return gelijk if op == "is" else not gelijk
    a, b = _getal(staat), _getal(waarde)
    if a is None or b is None:
        return False
    return a > b if op == "boven" else a < b


def _minuten(tijd: str | None) -> int | None:
    if not tijd:
        return None
    try:
        uur, minuut = str(tijd).split(":")[:2]
        return int(uur) * 60 + int(minuut)
    except ValueError:
        return None


def ster_doet_mee(ster: dict[str, Any], dag: int, minuut: int, kans: Callable[[], float]) -> tuple[bool, str]:
    """Doet een ster mee op deze dag en dit tijdstip? Met de reden als hij niet meedoet."""
    regels = ster.get("regels") or {}
    dagen = regels.get("dagen") or []
    if dagen and dag not in {_dag_nummer(str(d)) for d in dagen}:
        return False, "niet op deze dag"
    van, tot = _minuten(regels.get("van")), _minuten(regels.get("tot"))
    if van is not None and minuut < van:
        return False, f"pas vanaf {regels.get('van')}"
    if tot is not None and minuut >= tot:
        return False, f"alleen tot {regels.get('tot')}"
    procent = regels.get("kans")
    if procent is not None and kans() * 100 >= float(procent):
        return False, f"kans {procent} %, nu niet"
    return True, ""


def kies_optie(opties: list[str], vorige: int | None, kans: Callable[[], float]) -> int | None:
    """Een willekeurige optie, nooit twee keer achter elkaar dezelfde."""
    if not opties:
        return None
    if len(opties) == 1:
        return 0
    keuzes = [i for i in range(len(opties)) if i != vorige]
    return keuzes[min(int(kans() * len(keuzes)), len(keuzes) - 1)]
