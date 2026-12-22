"""Eigen momenten: naast ochtend, middag, avond en nacht. Elk met een trigger, tijden en een eigen sterrenbeeld."""

from __future__ import annotations

from typing import Any

from .const import ALLE_DAGEN, CONF_LUISTEREN, LUISTEREN_BIJ_VRAAG, LUISTEREN_NOOIT
from .sterrenbeelden import VERGELIJKINGEN, _getal, _minuten

OPSTAAN = "opstaan"
THUIS = "thuis"
BED = "bed"
ENTITEIT = "entiteit"
TIJD = "tijd"
TRIGGERS = (OPSTAAN, THUIS, BED, ENTITEIT, TIJD)
# De vaste momenten en hun trigger, in volgorde van voorrang.
VAST = {"ochtend": OPSTAAN, "middag": THUIS, "avond": THUIS, "nacht": BED}
# Een eigen moment neemt de fijne instellingen (wachttijden, muziekspeler) over van dit vaste moment.
BASIS = {OPSTAAN: "ochtend", THUIS: "middag", BED: "nacht", ENTITEIT: "middag", TIJD: "middag"}
VERANDERT = "verandert"
HERHAAL = ("dag", "elke")


def schoon(ruw: dict[str, Any], personen: list[str]) -> tuple[dict[str, Any], list[str]]:
    """Een moment uit het paneel controleren. Geeft het nette moment en de fouten in gewone taal."""
    fouten: list[str] = []
    naam = str(ruw.get("naam") or "").strip()[:40]
    if not naam:
        fouten.append("Geef het moment een naam.")
    elif naam.lower() in (*VAST, "logboek"):
        fouten.append(f"De naam {naam} is al in gebruik.")
    trigger = ruw.get("trigger")
    if trigger not in TRIGGERS:
        fouten.append("Kies waarmee het moment begint.")
    dagen = [d for d in ALLE_DAGEN if d in (ruw.get("dagen") or ALLE_DAGEN)]
    uit: dict[str, Any] = {
        "naam": naam,
        "trigger": trigger,
        "dagen": dagen or ALLE_DAGEN,
        "herhaal": ruw.get("herhaal") if ruw.get("herhaal") in HERHAAL else "dag",
        "muziek_annuleren": bool(ruw.get("muziek_annuleren", True)),
        CONF_LUISTEREN: LUISTEREN_NOOIT if ruw.get(CONF_LUISTEREN) == LUISTEREN_NOOIT else LUISTEREN_BIJ_VRAAG,
    }
    if trigger == TIJD:
        minuut = _minuten(ruw.get("tijd"))
        if minuut is None or not 0 <= minuut < 1440:
            fouten.append("Kies een tijd.")
        uit["tijd"] = str(ruw.get("tijd"))[:5]
        uit["van"], uit["tot"] = "00:00", "24:00"
    else:
        van, tot = _minuten(ruw.get("van")), _minuten(ruw.get("tot"))
        if van is None or tot is None:
            fouten.append("Vul in van hoe laat tot hoe laat het moment geldt.")
        elif van == tot:
            fouten.append("Van en tot mogen niet hetzelfde zijn.")
        uit["van"], uit["tot"] = str(ruw.get("van"))[:5], str(ruw.get("tot"))[:5]
    if trigger == ENTITEIT:
        uit["entity"] = str(ruw.get("entity") or "").strip()
        uit["op"] = ruw.get("op") or "is"
        uit["waarde"] = str(ruw.get("waarde") or "").strip()
        if "." not in uit["entity"]:
            fouten.append("Kies een entiteit.")
        if uit["op"] not in (*VERGELIJKINGEN, VERANDERT):
            fouten.append("Kies hoe de entiteit moet veranderen.")
        elif uit["op"] in ("boven", "onder") and _getal(uit["waarde"]) is None:
            fouten.append("Bij hoger of lager dan moet de waarde een getal zijn.")
        elif uit["op"] in ("is", "niet") and not uit["waarde"]:
            fouten.append("Vul de stand van de entiteit in.")
    if trigger in (ENTITEIT, TIJD):
        uit["wie"] = [n for n in ruw.get("wie") or [] if n in personen]
    return uit, fouten
