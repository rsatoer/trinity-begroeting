"""Verwacht bezoek: een gast zonder telefoon in Home Assistant, met een persoonlijke boodschap van Trinity.

De gast wordt herkend aan de gastencode in het alarm, binnen de tijden die je opgeeft.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from homeassistant.core import HomeAssistant

from .const import ALLE_DAGEN
from .sterrenbeelden import ALLE, TABLET, _minuten

BEZOEK = "bezoek"  # ook het begin van de sleutel, bijvoorbeeld bezoek_1a2b3c4d
SOORTEN = ("dag", "week", "periode")
# Bij "elk bezoek": weer binnenkomen na het uitlaten van de hond is geen nieuw bezoek.
TUSSENTIJD = timedelta(minutes=90)


def _datum(tekst: Any) -> date | None:
    try:
        return date.fromisoformat(str(tekst or "")[:10])
    except ValueError:
        return None


def schoon(ruw: dict[str, Any], speakers: set[str]) -> tuple[dict[str, Any], list[str]]:
    """Een bezoek uit het paneel controleren. Geeft het nette bezoek en de fouten in gewone taal."""
    fouten: list[str] = []
    naam = " ".join(str(ruw.get("naam") or "").split())[:40]
    if not naam:
        fouten.append("Vul in wie er komt.")
    ruwe = ruw.get("boodschappen")
    boodschappen = [b.strip()[:600] for b in ruwe if isinstance(b, str) and b.strip()] if isinstance(ruwe, list) else []
    if not boodschappen:
        fouten.append("Schrijf een boodschap.")
    soort = ruw.get("soort") if ruw.get("soort") in SOORTEN else "dag"
    uit: dict[str, Any] = {
        "naam": naam,
        "boodschappen": boodschappen[:10],
        "soort": soort,
        "aan": bool(ruw.get("aan", True)),
        "herhaal": "elke" if ruw.get("herhaal") == "elke" else "dag",
        "melding": bool(ruw.get("melding", False)),
        "hele_dag": bool(ruw.get("hele_dag", False)),
        "dagen": [d for d in ALLE_DAGEN if d in (ruw.get("dagen") or [])],
    }
    van, tot = _minuten(ruw.get("van")), _minuten(ruw.get("tot"))
    if uit["hele_dag"]:
        uit["van"], uit["tot"] = "00:00", "24:00"
    elif van is None or tot is None:
        fouten.append("Vul in tussen welke tijden het bezoek komt.")
    elif van >= tot:
        fouten.append("De eindtijd moet na de begintijd liggen.")
    else:
        uit["van"], uit["tot"] = str(ruw["van"])[:5], str(ruw["tot"])[:5]
    if soort == "dag":
        if (dag := _datum(ruw.get("datum"))) is None:
            fouten.append("Kies een dag.")
        else:
            uit["datum"] = dag.isoformat()
    elif soort == "week":
        if not uit["dagen"]:
            fouten.append("Kies op welke dagen het bezoek komt.")
    else:
        begin, eind = _datum(ruw.get("van_datum")), _datum(ruw.get("tot_datum"))
        if begin is None or eind is None:
            fouten.append("Kies de eerste en de laatste dag.")
        elif eind < begin:
            fouten.append("De laatste dag ligt voor de eerste dag.")
        else:
            uit["van_datum"], uit["tot_datum"] = begin.isoformat(), eind.isoformat()
    speaker = str(ruw.get("speaker") or TABLET)
    if speaker not in {TABLET, ALLE, *speakers}:
        fouten.append("Die speaker bestaat niet (meer). Kies een andere.")
    uit["speaker"] = speaker
    volume = ruw.get("volume")
    uit["volume"] = max(0, min(100, int(volume))) if isinstance(volume, int | float) else None
    return uit, fouten


def op_dag(b: dict[str, Any], dag: date) -> bool:
    """Komt dit bezoek op deze dag?"""
    if b["soort"] == "dag":
        return dag.isoformat() == b["datum"]
    if b["soort"] == "periode" and not b["van_datum"] <= dag.isoformat() <= b["tot_datum"]:
        return False
    return not b["dagen"] or ALLE_DAGEN[dag.weekday()] in b["dagen"]


def nu_verwacht(b: dict[str, Any], nu: datetime) -> bool:
    minuut = nu.hour * 60 + nu.minute
    return bool(b["aan"]) and op_dag(b, nu.date()) and _minuten(b["van"]) <= minuut < _minuten(b["tot"])


def voorbij(b: dict[str, Any], nu: datetime) -> bool:
    """Komt dit bezoek nooit meer? Vaste dagen gaan altijd door."""
    laatste = b.get("datum") if b["soort"] == "dag" else b.get("tot_datum") if b["soort"] == "periode" else None
    if laatste is None:
        return False
    vandaag = nu.date().isoformat()
    return laatste < vandaag or (laatste == vandaag and nu.hour * 60 + nu.minute >= _minuten(b["tot"]))


def al_geweest(b: dict[str, Any], nu: datetime) -> bool:
    laatst = b.get("laatst")
    if not laatst:
        return False
    toen = datetime.fromisoformat(laatst)
    return nu - toen < TUSSENTIJD if b["herhaal"] == "elke" else toen.date() == nu.date()


def overlappen(a: dict[str, Any], b: dict[str, Any], vandaag: date) -> bool:
    """Kunnen deze twee tegelijk verwacht worden? Dan is aan de gastencode niet te zien wie het is."""
    if _minuten(a["van"]) >= _minuten(b["tot"]) or _minuten(b["van"]) >= _minuten(a["tot"]):
        return False
    begin = [date.fromisoformat(x) for c in (a, b) if (x := c.get("datum") or c.get("van_datum"))]
    start = max([vandaag, *begin])
    return any(op_dag(a, d) and op_dag(b, d) for d in (start + timedelta(days=i) for i in range(8)))


def waarschuwingen(bezoeken: dict[str, dict[str, Any]], nu: datetime) -> list[str]:
    actief = [b for b in bezoeken.values() if b["aan"] and not voorbij(b, nu)]
    return [
        f"{a['naam']} en {b['naam']} worden soms tegelijk verwacht. Ze gebruiken dezelfde gastencode, dus dan begroet "
        "Trinity degene met de kortste tijd."
        for i, a in enumerate(actief)
        for b in actief[i + 1 :]
        if overlappen(a, b, nu.date())
    ]


def wanneer(b: dict[str, Any]) -> str:
    tijd = "hele dag" if b["hele_dag"] else f"{b['van']}–{b['tot']}"
    dagen = " ".join(b["dagen"]) if len(b["dagen"]) not in (0, 7) else "elke dag"
    if b["soort"] == "dag":
        return f"{b['datum']} {tijd}"
    if b["soort"] == "week":
        return f"{dagen} {tijd}"
    return f"{b['van_datum']} t/m {b['tot_datum']}, {dagen}, {tijd}"


def sterrenbeeld(b: dict[str, Any]) -> dict[str, Any]:
    """Zon, één ster en het einde: de begroeting loopt langs dezelfde weg als alle andere."""
    einde = {"vorm": "supernova", "volume_na": "geheugen"} if b["speaker"] == ALLE else {"speaker": b["speaker"]}
    return {
        "lichamen": {
            "zon": {"soort": "zon", "naam": "Bezoek", "volume": b["volume"]},
            "boodschap": {
                "soort": "ster",
                "naam": "Boodschap",
                "opties": list(b["boodschappen"]),
                "tekst": "Begroet {{ persoon }} persoonlijk en hartelijk met de naam, alsof je ziet wie er binnenkomt. "
                "De bewoners zijn nu niet thuis en vroegen je dit over te brengen, in je eigen woorden: {{ keuze }} "
                "Zeg niets over het alarm, codes, of wanneer de bewoners terugkomen, tenzij dat hierboven staat.",
                "reserve": "{{ groet }} {{ persoon }}, wat fijn dat je er bent.",
                "geen_luisteren": True,
            },
            "einde": {"soort": "satelliet", "naam": "Einde", **einde},
        },
        "lijnen": [{"van": "zon", "naar": "boodschap"}, {"van": "boodschap", "naar": "einde"}],
    }


def alarmcodes(hass: HomeAssistant) -> list[str]:
    """De namen van de codes in Alarmo, om uit te kiezen. Alleen de namen, nooit de codes zelf."""
    try:
        gebruikers = hass.data["alarmo"]["coordinator"].store.async_get_users().values()
        return sorted({str(g["name"]) for g in gebruikers if g.get("name") and g.get("enabled", True)}, key=str.lower)
    except Exception:  # noqa: BLE001 - geen Alarmo, of een andere versie: dan typ je de naam
        return []


def bewegingssensoren(hass: HomeAssistant) -> list[dict[str, str]]:
    uit = [
        {"entity_id": s.entity_id, "naam": str(s.attributes.get("friendly_name") or s.entity_id)}
        for s in hass.states.async_all("binary_sensor")
        if s.attributes.get("device_class") in ("motion", "occupancy", "presence")
    ]
    return sorted(uit, key=lambda s: s["naam"].lower())


def telefoons(hass: HomeAssistant) -> list[str]:
    """De meldingen naar telefoons met de Home Assistant-app."""
    return sorted(d for d in hass.services.async_services().get("notify", {}) if d.startswith("mobile_app_"))
