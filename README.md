# Trinity Begroeting

Trinity begroet wie opstaat, thuiskomt of naar bed gaat: op de wandtablet met de
[Trinity-app](https://github.com/rsatoer/trinity-ha), met de visual erbij, of op een andere speaker.

## Wat je nodig hebt

- Home Assistant 2025.7 of nieuwer
- De integratie [Trinity](https://github.com/rsatoer/trinity-ha) met een gekoppelde wandtablet
- Een alarmpaneel, zoals Alarmo (wie uitschakelt, wordt begroet)
- Een weer-entity met een dagvoorspelling
- Voor de ochtend: de Companion-app op de telefoons (de laadsensor) en een bewegingssensor
- Voor het zon-advies en het verbruik (optioneel): Forecast.Solar, een P1-meter en de opbrengst van de omvormer

## Installeren

1. HACS › ⋮ › Custom repositories: `https://github.com/rsatoer/trinity-begroeting`, type Integration.
2. Zoek **Trinity Begroeting**, kies Download en herstart Home Assistant.
3. Settings › Devices & services › Add integration › **Trinity Begroeting**.

## Instellen

De integratie vult vooraf in wat hij kan vinden: de Trinity-tablet, het alarm, het weer, de assistent met
"Trinity" in de naam, Piper, bewegingssensoren in de ruimte van de tablet en in de keuken, deursensoren, de
P1-meter (HomeWizard), de omvormer (SMA), de warmtepomp-controller, een speaker in de slaapkamer, en een persoon
per persoon in Home Assistant. Jij past aan wat niet klopt. Een onderdeel dat je zelf hebt opgeslagen, vult hij
daarna niet meer aan.

1. **Bij het toevoegen**: de wandtablet, het alarm en het weer.
2. **Personen**: Settings › Devices & services › Trinity Begroeting › **Persoon toevoegen**. Per persoon de
   naam, de persoon in Home Assistant, de naam van de alarmcode en de onderwerpen. De laadsensor van de
   telefoon zoekt de integratie zelf via de persoon, ook na een nieuwe telefoon.
3. **Opties** (Configure): Sensoren, Plaatsen, Energie en boiler, en per moment de tijden, de dagen en de speaker.

### Plaatsen

Kom je thuis van een plek waar je lang genoeg was, dan vraagt Trinity daar persoonlijk naar.

- Een plek telt alleen als de zone een **label** heeft (Settings › Areas, labels & zones › Zones).
- Trinity krijgt de naam van de plek, hoe lang je er was, en per label de naam en de **beschrijving** van dat
  label (Settings › Areas, labels & zones › Labels). Zet in de beschrijving wie daar wonen en hoe ze bij jullie
  horen, of de toon: "werkplek; begroet plagerig".
- Onder Configure › Plaatsen: hoe lang je er minimaal moet zijn (standaard 30 minuten; een korte doortocht telt
  niet en overschrijft de vorige plek niet) en hoe lang na vertrek de plek nog telt (standaard 60 minuten).
- In een sterrenbeeld kan een nevel met de keuze herkomst ook op een label kiezen: `label:werk`.

## Hoe het werkt

| Moment | Wanneer |
| --- | --- |
| Ochtend | Telefoon van de lader, dan beweging, dan (staat het alarm aan) alarm uit op de tablet. Wie binnen een paar minuten na een ander opstaat, wordt niet begroet. |
| Middag en avond | Alarm uit met een eigen code: meteen. Of thuiskomen via de telefoon: een deur zet de begroeting 5 minuten op scherp, beweging in de woonkamer of keuken start hem. Geen beweging op tijd? Dan probeert de volgende deur het opnieuw, tot het einde van de avond. Een kind wordt alleen begroet als het zelf het alarm uitzet met de eigen code. |
| Nacht | Het alarm gaat op Thuis: wie dan de telefoon aan de lader heeft, krijgt de nachtwens. |

Per persoon hooguit één begroeting per moment per dag. Speelt de gekozen speaker muziek, dan vervalt de
begroeting (instelbaar).

### Sterrenbeelden

Elke begroeting is een route langs een sterrenbeeld:

- **zon**: het begin van het moment;
- **nevel**: een keuze, zoals wie (de lijnen eruit dragen elk een voorwaarde);
- **planeet**: haalt gegevens op of rekent iets uit (weer, zon en boiler, verbruik, herkomst, planten,
  sensoren, meldingen);
- **ster**: een stukje opdracht voor Trinity, in Jinja, met een reservetekst als Trinity niet antwoordt;
- **satelliet**: het einde.

De basisvoorbeelden worden gemaakt uit de personen en hun onderwerpen. Zolang je een sterrenbeeld niet zelf
aanpast, volgt het de personen in de instellingen.

### De sterrenhemel

In de zijbalk staat **Begroetingen** (alleen voor beheerders). Daar pas je de sterrenbeelden aan:

- Kies bovenaan het moment. Sleep een planeet, ster, nevel of einde uit de lijst links naar de hemel, of klik erop.
  Welke soort het precies is, kies je daarna rechts bovenaan. Je eigen naam, vorm en kleur blijven dan staan.
- **Meer lijnen** uit één hemellichaam lopen naast elkaar: alle takken samen maken één begroeting. Wat hoger in de
  hemel staat, komt eerst. Komen takken weer samen, dan telt alles één keer. Alleen een nevel kiest: de lijnen met de
  voorwaarde die past, doen mee.
- Sleep een hemellichaam om het te verplaatsen. Trek vanaf het bolletje ernaast een lijn naar een ander.
  Klik op een lijn om de voorwaarde te zetten (bij een nevel) of hem weg te halen.
- Klik op een ster om de tekst aan te passen: **Eenvoudig** (tekst met velden als `{{ persoon }}`) of **Code**
  (Jinja). Daaronder dagen, tijden, kans en of Trinity daarna luistert.
- **Proefbegroeting** laat de route oplichten en toont de opdracht voor Trinity, ook met wijzigingen die nog
  niet zijn opgeslagen. **Laat horen** spreekt hem echt uit. Niets werkt mee voordat je op **Opslaan** drukt.
- Het **einde** van een lijn is een **zwart gat** (één speaker of de wandtablet) of een **supernova** (alle speakers).
  Welke speakers bij alle speakers horen, vink je aan bij het tandwiel. Eindigt de route op meer plekken, dan spreekt
  Trinity overal tegelijk, op elke speaker één keer. Speelt er op één speaker muziek, dan vervalt alleen die. Alle
  speakers zeggen dezelfde zin; de wandtablet maakt zijn eigen zin, laat de visual zien en kan luisteren.
- **Eigen sterren en planeten**: zet er een planeet bij en kies rechts bovenaan **Eigen entiteiten**, of zet er een
  lege ster bij. Zo'n planeet haalt entiteiten uit Home Assistant, elk onder een kort woord (`{{ wasmachine.status }}`). In een ster voeg je de stand
  van een entiteit in (`{{ waarde('sensor.buiten') }}`) en zet je een voorwaarde ("alleen als … is / is niet /
  hoger dan / lager dan …"). **Bewaar als eigen** zet hem in de lijst, voor elk moment.
- Elke ster en planeet heeft een vorm en kleur (fonkelster, stralende ster, pulsar, komeet, sterrenhoop; banden,
  ring, maantjes, wolken, kraters, stippen).
- In de proefkaart kies je bij **Uitspreken op** een andere speaker om op te testen.
- Met het tandwiel zet je de bewegende hemel (sterren, nevels, vallende sterren, het stelsel van Trinity) aan
  of uit (ook draaiende planeten, fonkelende sterren, de lichtjes over de lijnen, het bewegende einde en af en toe een
  satelliet, spaceshuttle of ufo), kies je de wandtablet, en herstel je een moment naar het basisvoorbeeld.
- Het licht komt overal van de zon in je sterrenbeeld. Versleep je die, dan draaien de schaduwen op de planeten mee.

### Op een telefoon

De hemel vult het scherm. Eén vinger schuift, twee vingers zoomen, **Passend** laat alles zien. Met de **+** kies je
een hemellichaam; tik erop om het aan te passen in het venster dat omhoog schuift, en veeg dat weer weg aan de greep.
Verbinden gaat met **Verbind met…** en daarna een tik op het volgende hemellichaam. Persoon en instellingen staan
onder **⋯**. Op een groter scherm klap je de lijst en de details in met de knopjes **‹** en **›**.

### Taal

In het tandwiel kies je bij **Taal** voor Nederlands, English of de taal van Home Assistant. Dat geldt voor de menu's,
het logboek en de animaties. Namen en teksten van jezelf blijven zoals ze zijn, en Trinity blijft Nederlands praten. De
gekopieerde tekst van het logboek is altijd Nederlands.

### Zoomen en ruimteverkeer

Op een computer zoom je met het muiswiel en schuif je door de lege hemel te slepen; **Passend** gaat terug. Af en toe
vliegt er iets langs: een astronaut, vriendelijke en boze aliens, de Komeetjagers, de Nachtvlinder of de Ruimtewacht. Heel soms beleven ze
iets met elkaar. Ze zitten vast aan de hemel en bewegen dus mee als je zoomt of schuift.

Ook beleven ze iets met je eigen planeten, sterren en lijnen: een landing met vlaggetje, een aanval op een planeet,
koorddansen over een lijn, vissen in een nevel, ruziënde buren op twee planeten, een pakketje over je route, en heel
soms de aanbidding van Trinity. Dat is alleen animatie: je sterrenbeeld verandert er nooit van, en zodra je iets
aanklikt of versleept, stopt het. Alleen wat past bij wat er in beeld staat, komt langs.

**Trinity is god** begint meestal met een oorlog. Er zijn er zes: burenruzie, het gestolen pakje, de reuzeninktvis, de
kettingbotsing, het zwarte gat op hol en de opstand van de satellieten. Alles loopt uit de hand, tot Trinity ingrijpt en
met een gouden golf alles herstelt. Staat **Schieten** uit, dan zie je alleen de vredige versie.

In het tandwiel zet je **Bezoekers**, **Ontmoetingen**, **Interactie met je sterrenbeeld** en **Schieten** aan of
uit. Bij **Laat er een zien** kies je zelf wat je wilt afspelen.

### Arcade

Heel af en toe wordt de hemel even een oud spel, met jouw sterrenbeeld erin. Er zijn veertien scènes in drie stijlen:

- **neonlijnen**: Rotsenveld, Lichtslang, Planetenpingpong en Maanlanding;
- **pixels**: De vloot zakt, Happer in het doolhof, Muur van sterren, Vallende blokken, Eindbaas en Game over;
- **16-bit**: Straal opladen, Volle vuurkracht, Robot op de lijnen en Zweefrace.

Ze spelen zichzelf en veranderen nooit iets aan je sterrenbeeld. Een tik op de hemel haalt de scène weg. Vanzelf komt er
alleen een als je twintig seconden niets hebt aangeraakt.

**Game over** heeft als enige een echte knop: klik binnen tien seconden op **CONTINUE**, anders gooit Trinity zelf een
munt in. Hij komt niet vanzelf als er nog iets niet is opgeslagen. Een tik op een hemellichaam haalt ook deze weg.

In het tandwiel zet je **Arcade** aan of uit. Staat **Schieten** uit, dan vallen de scènes waarin geschoten wordt af.
Alle schepen en figuren zijn zelf bedacht.

### Eigen momenten

Met de **+** naast de tabbladen maak je een eigen moment: een naam, tijden, dagen en waarmee het begint.

| Begint met | Wanneer | Voor wie |
|---|---|---|
| Opstaan, Thuiskomen, Naar bed | Zoals de vaste momenten. In zijn eigen tijd gaat het eigen moment voor. | Wie opstaat, thuiskomt of naar bed gaat |
| Een entiteit verandert | Bijvoorbeeld de wasmachine wordt `klaar`, of een sensor komt boven een waarde | Wie er thuis is, of gekozen personen |
| Een vaste tijd | Bijvoorbeeld om 18:00 | Wie er thuis is, of gekozen personen |

Je kiest of het één keer per dag per persoon mag of elke keer. Weer bereikbaar worden na een storing telt niet als
verandering. Zijn er meer mensen thuis, dan is het één mededeling voor hen samen.

### Verwacht bezoek

Komt er iemand als jullie er niet zijn, bijvoorbeeld om de hond uit te laten? In de tab **Bezoek** laat je een
persoonlijke boodschap achter. Trinity begroet die persoon als alles klopt:

1. het is binnen de dag, vaste dagen of periode, en de tijd die je opgeeft;
2. niemand van de personen met een telefoon is thuis;
3. er gaat een deur open (dat geeft vijf minuten de tijd);
4. het alarm gaat uit met de gastencode;
5. er is beweging bij een van de aangevinkte sensoren.

De volgorde van 4 en 5 maakt niet uit. Zonder verwacht bezoek krijgt de gastencode de gewone groet voor een gast. Je kunt
meer boodschappen opgeven (die wisselen af), kiezen waar Trinity spreekt en een melding op je telefoon krijgen. Staat het
alarm niet aan, dan is er geen code en dus geen begroeting; het logboek laat dat zien.

### Volume van een speaker

- **Zon (begin)**: het volume tijdens de begroeting.
- **Zwart gat (einde)**: onthoudt hoe zijn speaker stond en zet het volume daarna zo terug.
- **Supernova (einde)**: heeft geen geheugen. Daarna gaat het volume naar een vast percentage, of blijft het zo.

Het volume gaat terug als de speaker klaar is met praten (hooguit twee minuten), ook als er iets misgaat. Is het
huidige volume niet bekend, dan blijft het volume ongemoeid. De wandtablet gebruikt zijn eigen volume uit de app.

### Logboek

De tab **Logboek** in het paneel laat per dag zien wat er gebeurde (lader, beweging, deur, alarm, thuiskomst),
wat de integratie besloot (wacht op een deur, op scherp, begroeting gestart) en waarom hij níet begroette
(al begroet, buiten de tijd, alarm stond aan, samen thuis, geen beweging op tijd, muziek, uitgeschakeld).
Rood is een fout. **Kopieer** zet het logboek met een kop (versies, instellingen, hoe alles er nu bij staat)
op het klembord, zodat iemand anders het zonder uitleg kan lezen. Het logboek bewaart zeven dagen en zit ook in
**Settings › Devices & services › Trinity Begroeting › ⋮ › Download diagnostics**.

Het eigen icoon van de integratie verschijnt vanaf Home Assistant 2026.3.

## Acties

| Actie | Wat |
| --- | --- |
| `trinity_begroeting.proefbegroeting` | De route en de opdracht voor Trinity zien, zonder te praten (of met `spreken: true`). |
| `trinity_begroeting.sterrenbeelden_exporteren` | Alle sterrenbeelden, om aan te passen. |
| `trinity_begroeting.sterrenbeelden_importeren` | Aangepaste sterrenbeelden terugzetten. |
| `trinity_begroeting.sterrenbeelden_herstellen` | Terug naar de basisvoorbeelden. |

## Entities

- **Begroetingen**: alle begroetingen aan of uit.
- **Laatste begroeting**: wie, wanneer, de route, de opdracht en hoe het ging.
