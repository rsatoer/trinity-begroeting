"""Vaste waarden van Trinity Begroeting."""

from __future__ import annotations

from typing import Any

DOMAIN = "trinity_begroeting"
NAAM = "Trinity Begroeting"

SUBENTRY_PERSOON = "persoon"

# Algemeen
CONF_TABLET = "tablet"
CONF_ALARM = "alarm"
CONF_WEER = "weer"
CONF_ASSISTENT = "assistent"
CONF_TTS = "tts"
CONF_PAUZE = "pauze"

# Sensoren
CONF_PIR = "pir"
CONF_DEUREN = "deuren"
CONF_NEGEREN = "negeren"
CONF_SENSOR_UREN = "sensor_uren"
CONF_BATTERIJ = "batterij_procent"

# Energie
CONF_IMPORT = "p1_import"
CONF_EXPORT = "p1_export"
CONF_OPBRENGST = "opbrengst"
CONF_OMVORMER_STATUS = "omvormer_status"
CONF_BOILER_TEMP = "boiler_temp"
CONF_BOILER_VERMOGEN = "boiler_vermogen"
CONF_ZON_START = "zon_start"
CONF_ZON_ONDER = "zon_onder"
CONF_BOILER_LITERS = "boiler_liters"
CONF_BASIS_W = "basis_w"
CONF_WASMACHINE_W = "wasmachine_w"
CONF_VAATWASSER_W = "vaatwasser_w"
CONF_KOKEN_W = "koken_w"

# Persoon (subentry)
CONF_NAAM = "naam"
CONF_PERSOON = "persoon"
CONF_LAADSENSOR = "laadsensor"
CONF_ALARMCODE = "alarmcode"
CONF_KIND = "kind"
CONF_ONDERWERPEN = "onderwerpen"

# Plaatsen (herkomst)
CONF_HERKOMST_MINUTEN = "herkomst_minuten"
CONF_HERKOMST_TELT = "herkomst_telt_minuten"

# Per moment
CONF_VAN = "van"
CONF_TOT = "tot"
CONF_DAGEN = "dagen"
CONF_SPEAKER = "speaker"
CONF_MUZIEKSPELER = "muziekspeler"
CONF_MUZIEK_ANNULEREN = "muziek_annuleren"
CONF_LUISTEREN = "luisteren"
CONF_PIR_MINUTEN = "pir_minuten"
CONF_TWEEDE_MINUTEN = "tweede_minuten"
CONF_SCHERP_MINUTEN = "scherp_minuten"
CONF_SAMEN_MINUTEN = "samen_minuten"

LUISTEREN_BIJ_VRAAG = "bij_vraag"
LUISTEREN_NOOIT = "nooit"

ALLE_DAGEN = ["ma", "di", "wo", "do", "vr", "za", "zo"]

STANDAARD_MOMENTEN: dict[str, dict[str, Any]] = {
    "ochtend": {
        CONF_VAN: "05:30:00",
        CONF_TOT: "10:00:00",
        CONF_DAGEN: ALLE_DAGEN,
        CONF_MUZIEK_ANNULEREN: True,
        CONF_LUISTEREN: LUISTEREN_BIJ_VRAAG,
        CONF_PIR_MINUTEN: 30,
        CONF_TWEEDE_MINUTEN: 10,
    },
    "middag": {
        CONF_VAN: "12:00:00",
        CONF_TOT: "18:00:00",
        CONF_DAGEN: ALLE_DAGEN,
        CONF_MUZIEK_ANNULEREN: True,
        CONF_LUISTEREN: LUISTEREN_BIJ_VRAAG,
        CONF_SCHERP_MINUTEN: 5,
        CONF_SAMEN_MINUTEN: 5,
    },
    "avond": {
        CONF_VAN: "18:00:00",
        CONF_TOT: "22:00:00",
        CONF_DAGEN: ALLE_DAGEN,
        CONF_MUZIEK_ANNULEREN: True,
        CONF_LUISTEREN: LUISTEREN_BIJ_VRAAG,
        CONF_SCHERP_MINUTEN: 5,
        CONF_SAMEN_MINUTEN: 5,
    },
    "nacht": {
        CONF_VAN: "21:00:00",
        CONF_TOT: "02:00:00",
        CONF_DAGEN: ALLE_DAGEN,
        CONF_MUZIEK_ANNULEREN: True,
        CONF_LUISTEREN: LUISTEREN_NOOIT,
    },
}

STANDAARD_SENSOREN: dict[str, Any] = {
    CONF_SENSOR_UREN: 6,
    CONF_BATTERIJ: 15,
}

STANDAARD_PLAATSEN: dict[str, Any] = {
    CONF_HERKOMST_MINUTEN: 30,
    CONF_HERKOMST_TELT: 60,
}

STANDAARD_ENERGIE: dict[str, Any] = {
    CONF_BOILER_LITERS: 200,
    CONF_BASIS_W: 400,
    CONF_WASMACHINE_W: 2000,
    CONF_VAATWASSER_W: 1800,
    CONF_KOKEN_W: 2500,
}

# Zo lang wacht de integratie na een begroeting op de tablet voor de volgende (de tablet meldt niet
# wanneer Trinity klaar is met praten).
WACHT_NA_TABLET = 75
# Zo lang mag Trinity over een antwoord doen bij een eigen speaker; daarna de reservetekst.
WACHT_OP_ANTWOORD = 15

# Alarmstanden
GEWAPEND = ("armed_away", "armed_home", "armed_night", "armed_vacation", "armed_custom_bypass")
UITGESCHAKELD_VANAF = (*GEWAPEND, "arming", "pending")
CODE_SYSTEEM = ("", "systeem", "system")

SIGNAAL_BIJGEWERKT = f"{DOMAIN}_bijgewerkt"
