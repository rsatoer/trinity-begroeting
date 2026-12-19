"""Instellen: de integratie toevoegen, personen toevoegen, en per onderdeel de opties."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from types import MappingProxyType

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentryData,
    ConfigSubentryFlow,
    OptionsFlow,
    SubentryFlowResult,
)
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    BooleanSelector,
    ConversationAgentSelector,
    DeviceSelector,
    DeviceSelectorConfig,
    EntitySelector,
    EntitySelectorConfig,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TimeSelector,
)

from .const import (
    ALLE_DAGEN,
    CONF_ALARM,
    CONF_ALARMCODE,
    CONF_ASSISTENT,
    CONF_BASIS_W,
    CONF_BATTERIJ,
    CONF_BOILER_LITERS,
    CONF_BOILER_TEMP,
    CONF_BOILER_VERMOGEN,
    CONF_DAGEN,
    CONF_DEUREN,
    CONF_EXPORT,
    CONF_HERKOMST_MINUTEN,
    CONF_HERKOMST_TELT,
    CONF_IMPORT,
    CONF_KIND,
    CONF_KOKEN_W,
    CONF_LAADSENSOR,
    CONF_LUISTEREN,
    CONF_MUZIEK_ANNULEREN,
    CONF_MUZIEKSPELER,
    CONF_NAAM,
    CONF_NEGEREN,
    CONF_OMVORMER_STATUS,
    CONF_ONDERWERPEN,
    CONF_OPBRENGST,
    CONF_PAUZE,
    CONF_PERSOON,
    CONF_PIR,
    CONF_PIR_MINUTEN,
    CONF_SAMEN_MINUTEN,
    CONF_SCHERP_MINUTEN,
    CONF_SENSOR_UREN,
    CONF_SPEAKER,
    CONF_TABLET,
    CONF_TOT,
    CONF_TTS,
    CONF_TWEEDE_MINUTEN,
    CONF_VAATWASSER_W,
    CONF_VAN,
    CONF_WASMACHINE_W,
    CONF_WEER,
    CONF_ZON_ONDER,
    CONF_ZON_START,
    DOMAIN,
    LUISTEREN_BIJ_VRAAG,
    LUISTEREN_NOOIT,
    NAAM,
    STANDAARD_ENERGIE,
    STANDAARD_MOMENTEN,
    STANDAARD_PLAATSEN,
    STANDAARD_SENSOREN,
    SUBENTRY_PERSOON,
)
from .sterrenbeelden import MOMENTEN, ONDERWERPEN
from .voorinvullen import Zoeker, aanvullen

BEWAARD = "bewaard"  # de onderdelen die je zelf al hebt opgeslagen: daar vult de integratie niets meer voor


def _entity(*domeinen: str, meerdere: bool = False, **extra: Any) -> EntitySelector:
    return EntitySelector(EntitySelectorConfig(domain=list(domeinen), multiple=meerdere, **extra))


def _getal(minimaal: float, maximaal: float, stap: float = 1, eenheid: str | None = None) -> NumberSelector:
    return NumberSelector(
        NumberSelectorConfig(
            min=minimaal, max=maximaal, step=stap, unit_of_measurement=eenheid, mode=NumberSelectorMode.BOX
        )
    )


SCHEMA_ALGEMEEN = vol.Schema(
    {
        vol.Required(CONF_TABLET): DeviceSelector(DeviceSelectorConfig(integration="trinity")),
        vol.Required(CONF_ALARM): _entity("alarm_control_panel"),
        vol.Required(CONF_WEER): _entity("weather"),
        vol.Optional(CONF_ASSISTENT): ConversationAgentSelector(),
        vol.Optional(CONF_TTS): _entity("tts"),
        vol.Optional(CONF_PAUZE): _entity("input_boolean", "switch", "binary_sensor"),
    }
)

SCHEMA_SENSOREN = vol.Schema(
    {
        vol.Optional(CONF_PIR): _entity("binary_sensor", meerdere=True),
        vol.Optional(CONF_DEUREN): _entity("binary_sensor", meerdere=True),
        vol.Optional(CONF_NEGEREN): EntitySelector(EntitySelectorConfig(multiple=True)),
        vol.Required(CONF_SENSOR_UREN): _getal(1, 168, 1, "h"),
        vol.Required(CONF_BATTERIJ): _getal(1, 50, 1, "%"),
    }
)

SCHEMA_ENERGIE = vol.Schema(
    {
        vol.Optional(CONF_IMPORT): _entity("sensor"),
        vol.Optional(CONF_EXPORT): _entity("sensor"),
        vol.Optional(CONF_OPBRENGST): _entity("sensor"),
        vol.Optional(CONF_OMVORMER_STATUS): _entity("sensor"),
        vol.Optional(CONF_BOILER_TEMP): _entity("sensor"),
        vol.Optional(CONF_BOILER_VERMOGEN): _entity("sensor"),
        vol.Optional(CONF_ZON_START): _entity("number", "sensor", "input_number"),
        vol.Optional(CONF_ZON_ONDER): _entity("number", "sensor", "input_number"),
        vol.Required(CONF_BOILER_LITERS): _getal(10, 1000, 10, "L"),
        vol.Required(CONF_BASIS_W): _getal(0, 5000, 50, "W"),
        vol.Required(CONF_WASMACHINE_W): _getal(100, 5000, 100, "W"),
        vol.Required(CONF_VAATWASSER_W): _getal(100, 5000, 100, "W"),
        vol.Required(CONF_KOKEN_W): _getal(100, 8000, 100, "W"),
    }
)

SCHEMA_PLAATSEN = vol.Schema(
    {
        vol.Required(CONF_HERKOMST_MINUTEN): _getal(1, 600, 1, "min"),
        vol.Required(CONF_HERKOMST_TELT): _getal(5, 600, 5, "min"),
    }
)

DAGEN_KIEZER = SelectSelector(
    SelectSelectorConfig(options=ALLE_DAGEN, multiple=True, mode=SelectSelectorMode.LIST, translation_key="dagen")
)
LUISTEREN_KIEZER = SelectSelector(
    SelectSelectorConfig(
        options=[LUISTEREN_BIJ_VRAAG, LUISTEREN_NOOIT], mode=SelectSelectorMode.LIST, translation_key="luisteren"
    )
)


def schema_moment(moment: str) -> vol.Schema:
    velden: dict[Any, Any] = {
        vol.Required(CONF_VAN): TimeSelector(),
        vol.Required(CONF_TOT): TimeSelector(),
        vol.Required(CONF_DAGEN): DAGEN_KIEZER,
        vol.Required(CONF_MUZIEK_ANNULEREN): BooleanSelector(),
        vol.Optional(CONF_MUZIEKSPELER): _entity("media_player"),
        vol.Required(CONF_LUISTEREN): LUISTEREN_KIEZER,
    }
    if moment == "ochtend":
        velden[vol.Required(CONF_PIR_MINUTEN)] = _getal(1, 120, 1, "min")
        velden[vol.Required(CONF_TWEEDE_MINUTEN)] = _getal(0, 120, 1, "min")
    if moment in ("middag", "avond"):
        velden[vol.Required(CONF_SCHERP_MINUTEN)] = _getal(1, 60, 1, "min")
        velden[vol.Required(CONF_SAMEN_MINUTEN)] = _getal(0, 60, 1, "min")
    return vol.Schema(velden)


SCHEMA_PERSOON = vol.Schema(
    {
        vol.Required(CONF_NAAM): TextSelector(),
        vol.Optional(CONF_PERSOON): _entity("person"),
        vol.Optional(CONF_LAADSENSOR): _entity("binary_sensor", "sensor"),
        vol.Optional(CONF_ALARMCODE): TextSelector(),
        vol.Required(CONF_KIND, default=False): BooleanSelector(),
        vol.Optional(CONF_ONDERWERPEN, default=[]): SelectSelector(
            SelectSelectorConfig(
                options=list(ONDERWERPEN), multiple=True, mode=SelectSelectorMode.LIST, translation_key="onderwerpen"
            )
        ),
    }
)

SLEUTELS_ALGEMEEN = [CONF_TABLET, CONF_ALARM, CONF_WEER, CONF_ASSISTENT, CONF_TTS, CONF_PAUZE]
SLEUTELS_SENSOREN = [CONF_PIR, CONF_DEUREN, CONF_NEGEREN, CONF_SENSOR_UREN, CONF_BATTERIJ]
SLEUTELS_PLAATSEN = list(STANDAARD_PLAATSEN)
SLEUTELS_ENERGIE = [
    CONF_IMPORT,
    CONF_EXPORT,
    CONF_OPBRENGST,
    CONF_OMVORMER_STATUS,
    CONF_BOILER_TEMP,
    CONF_BOILER_VERMOGEN,
    CONF_ZON_START,
    CONF_ZON_ONDER,
    *STANDAARD_ENERGIE,
]


class BegroetingConfigFlow(ConfigFlow, domain=DOMAIN):
    """De integratie toevoegen."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        zoeker = Zoeker(self.hass)
        if user_input is not None:
            opties = {
                **STANDAARD_SENSOREN,
                **STANDAARD_PLAATSEN,
                **STANDAARD_ENERGIE,
                **zoeker.sensoren(user_input.get(CONF_TABLET)),
                **zoeker.energie(),
                **user_input,
            }
            if nacht := zoeker.nacht():
                opties["nacht"] = {**STANDAARD_MOMENTEN["nacht"], **nacht}
            personen = [
                ConfigSubentryData(
                    data=MappingProxyType(persoon),
                    subentry_type=SUBENTRY_PERSOON,
                    title=persoon[CONF_NAAM],
                    unique_id=None,
                )
                for persoon in zoeker.personen()
            ]
            return self.async_create_entry(title=NAAM, data={}, options=opties, subentries=personen)
        return self.async_show_form(
            step_id="user", data_schema=self.add_suggested_values_to_schema(SCHEMA_ALGEMEEN, zoeker.algemeen())
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return BegroetingOpties()

    @classmethod
    @callback
    def async_get_supported_subentry_types(cls, config_entry: ConfigEntry) -> dict[str, type[ConfigSubentryFlow]]:
        return {SUBENTRY_PERSOON: PersoonFlow}


class BegroetingOpties(OptionsFlow):
    """Per onderdeel de opties: algemeen, sensoren, energie en de vier momenten."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self.async_show_menu(
            step_id="init", menu_options=["algemeen", "sensoren", "plaatsen", "energie", *MOMENTEN]
        )

    def _bewaar(self, huidig: dict[str, Any], onderdeel: str) -> ConfigFlowResult:
        huidig[BEWAARD] = sorted({*huidig.get(BEWAARD, []), onderdeel})
        return self.async_create_entry(data=huidig)

    def _voorstel(self, onderdeel: str) -> dict[str, Any]:
        if onderdeel in self.config_entry.options.get(BEWAARD, []):
            return {}
        zoeker = Zoeker(self.hass)
        if onderdeel == "algemeen":
            return zoeker.algemeen()
        if onderdeel == "sensoren":
            return zoeker.sensoren(self.config_entry.options.get(CONF_TABLET))
        if onderdeel == "energie":
            return zoeker.energie()
        if onderdeel == "nacht":
            return zoeker.nacht()
        return {}

    def _plat(
        self,
        step_id: str,
        schema: vol.Schema,
        sleutels: list[str],
        standaard: dict[str, Any],
        invoer: dict[str, Any] | None,
    ) -> ConfigFlowResult:
        huidig = dict(self.config_entry.options)
        if invoer is not None:
            for sleutel in sleutels:
                huidig.pop(sleutel, None)
            huidig.update(invoer)
            return self._bewaar(huidig, step_id)
        waarden = aanvullen(
            {**standaard, **{k: v for k, v in huidig.items() if k in sleutels}}, self._voorstel(step_id)
        )
        return self.async_show_form(step_id=step_id, data_schema=self.add_suggested_values_to_schema(schema, waarden))

    async def async_step_algemeen(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._plat("algemeen", SCHEMA_ALGEMEEN, SLEUTELS_ALGEMEEN, {}, user_input)

    async def async_step_sensoren(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._plat("sensoren", SCHEMA_SENSOREN, SLEUTELS_SENSOREN, STANDAARD_SENSOREN, user_input)

    async def async_step_plaatsen(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._plat("plaatsen", SCHEMA_PLAATSEN, SLEUTELS_PLAATSEN, STANDAARD_PLAATSEN, user_input)

    async def async_step_energie(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._plat("energie", SCHEMA_ENERGIE, SLEUTELS_ENERGIE, STANDAARD_ENERGIE, user_input)

    def _moment(self, moment: str, invoer: dict[str, Any] | None) -> ConfigFlowResult:
        huidig = dict(self.config_entry.options)
        if invoer is not None:
            # De speaker kies je nu aan het einde van de lijn in het paneel; een oude keuze blijft bewaard
            # voor de eindes waar (nog) niets is gekozen.
            oud = huidig.get(moment) or {}
            huidig[moment] = {**invoer, **({CONF_SPEAKER: oud[CONF_SPEAKER]} if oud.get(CONF_SPEAKER) else {})}
            return self._bewaar(huidig, moment)
        waarden = aanvullen({**STANDAARD_MOMENTEN[moment], **(huidig.get(moment) or {})}, self._voorstel(moment))
        return self.async_show_form(
            step_id=moment, data_schema=self.add_suggested_values_to_schema(schema_moment(moment), waarden)
        )

    async def async_step_ochtend(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._moment("ochtend", user_input)

    async def async_step_middag(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._moment("middag", user_input)

    async def async_step_avond(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._moment("avond", user_input)

    async def async_step_nacht(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        return self._moment("nacht", user_input)


class PersoonFlow(ConfigSubentryFlow):
    """Een persoon toevoegen of aanpassen."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        if user_input is not None:
            return self.async_create_entry(title=user_input[CONF_NAAM], data=user_input)
        return self.async_show_form(step_id="user", data_schema=SCHEMA_PERSOON)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        subentry = self._get_reconfigure_subentry()
        if user_input is not None:
            return self.async_update_and_abort(
                self._get_entry(), subentry, title=user_input[CONF_NAAM], data=user_input
            )
        return self.async_show_form(
            step_id="reconfigure",
            data_schema=self.add_suggested_values_to_schema(SCHEMA_PERSOON, dict(subentry.data)),
        )
