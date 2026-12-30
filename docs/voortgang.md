# Wreck & Roll: voortgang van de grote uitbreiding

Herstelpunt: Git-tag `voor-campaign`. Terug: `git checkout voor-campaign`. Accounts staan buiten de repo.

## Ontwerpkeuzes
- Het vlot staat vast rond (4,5 / 4,5); `S.sea.x/y` is de plek van het vlot in de wereld en `S.sea.a` de richting. Varen verschuift en draait de wereld.
- De wereld is met de hand ontworpen en voor iedereen gelijk (`world.js`). Buit en gebeurtenissen verschillen per spel.
- `progress.js` bevat statistieken, achievements, beloningen en scores. Browser en server gebruiken hetzelfde bestand; de server beslist.
- Blueprints werken in Endless en Campaign, niet in 1 tegen 1 (eerlijk).
- Er is geen opslagkist: de tas is onbeperkt.

## Fases
- [x] 1 Blueprints en nieuwe spullen (`blueprints.js`, `models-extra.js`)
- [x] 2 Wereld en campaign-regels (`world.js`, `campaign.js`)
- [x] 3 Tekenen van eilanden, weer, kaart (`worldview.js`, `chart.js`)
- [x] 4 Besturing (E/Tab/M, muisknoppen, toetsen aanpassen) (`controls.js`)
- [x] 5 Voortgang: 100+ achievements, beloningen, profielen, ranglijsten (`progress.js`, `hub.js`, server)
- [x] 6 Opslaan, checkpoints, opnieuw beginnen
- [x] 7 Laadschermen
- [x] 8 Samen spelen in de campaign (later weer weggehaald op verzoek van Ben)
- [x] 9 Testen: volledige campaign, twee spelers, lange sessies, schermen

## Getest (29 december 2026)
- Campaign: drie robots speelden hem met gewone acties helemaal uit. Checkpoint, verliezen, herladen en verdergaan getest in een echte browser.
- Twee browsers: Campaign, Endless en 1 tegen 1, met verbreken en opnieuw verbinden.
- Server: valse rapporten, dubbele beloningen, ranglijsten, profielen, opslag en migratie van oude accounts.
- Zonder spelserver (zoals de live site nu): alleen spelen werkt, voortgang blijft in de browser.

## Tweede ronde, na de eerste speelbeurt van Ben
- [x] Varen met richting: gas, remmen, draaien, geen achteruit; de speler loopt zelf naar het stuur en kan daar geraakt worden
- [x] Kleiner beginvlot (5 bij 5, in alle modi)
- [x] Niets meer omhakken; spullen liggen los verspreid op eilanden en komen na twee dagen terug
- [x] Rustiger begin, minder mensen en tenten, verstopte kisten, grote eilanden met bos
- [x] Gesprekken met keuzes, hoogstens een klus tegelijk per persoon
- [x] Muziek past bij het moment, geen keuzescherm
- [x] Campaign resetten met twee vragen
- [x] Achievements verschijnen meteen (binnen 2 seconden)

## Derde ronde
- [x] Campaign als levels op een kaart met mist, sterren per level, alles bewaard
- [x] Endless: munten, elke derde nacht een baas en daarna een koopman, minder vijanden, laatste 10 seconden rustig, ook 's nachts bouwen
- [x] Watermonsters, piratenvlotten, bazen met meer aanvallen, schoten die doorvliegen
- [x] Toernooi met acht vlotten; bots vullen lege plekken
- [x] Muziek met 17 liedjes, geluid en muziek van 0 tot 100, eigen toetsen
- [x] Grotere plaatjes, vraagtekens in de Atlas, rustigere kleuren, nieuwe Collection
- [x] Hoofdwebsite met één account voor alles, profiel en beheer (alleen op de eigen computer, zie `accounts.md`)

Getest: 40 automatische tests van accounts en opslag, twee browsers met hetzelfde account, conflict, uitgelogd raken, broertje op dezelfde computer, speelrobots door de hele Campaign, en de bestanden op een server zonder accounts (zoals benwestinga.com).

## Bewust niet of nog niet
- Accounts, ranglijsten en samen spelen werken online pas als er een server is. Dat gaat met Job.
- De Campaign is alleen voor één speler.
- De browser speelt het spel, dus een knappe valsspeler kan binnen de grenzen van de servercontrole nog iets verzinnen.
- Niet getest: echte telefoon, twee computers over internet, sessies van uren, moeilijkheid voor echte beginners. Niemand van buiten heeft de beveiliging bekeken.

## Vierde ronde (30 december 2026)
Herstelpunt: Git-tag `voor-ronde-4`.
- [x] Campaign: vijf personen in plaats van dertien, niemand op de eerste eilanden, meer en sterkere schutters. Reizen op de kaart werkt weer
- [x] Honger en dorst, water uit de regenton, planten water geven
- [x] Erts smelten met kool in de oven, tussen-onderdelen, fabricator, generator, kabels (`S.links`), schakelaar, lamp en machines op stroom (`electricity` in `sim.js`)
- [x] Vijandelijke boten in vier maten (`SHIPS`), je kunt erop lopen; ze brengen vijanden tot ze zinken. De koopman komt van een willekeurige kant
- [x] Vissen: wachten tot de dobber duikt en dan klikken; elke vangst op een dag duurt langer
- [x] Vijanden slopen planken (niet in de Campaign) en muren, met een grens per nacht. Kapotte werkplekken krijg je terug, een niveau lager
- [x] Nachten in soorten (`NIGHT_STYLES`), af en toe een sterke, eigen gedrag per soort
- [x] Werkbank met planken, voorwerpen slepen, geen namen of sterren bij bazen in Endless
- Vervallen spullen staan in `OLD` (`data.js`). Ze werken nog op oude vlotten, maar niemand kan ze nog maken of vinden.
- Getest: alle wapens, blokken, voorwerpen en monsters in een browser, twee spelers, toernooi, telefoon, oude opslag, robots door de hele Campaign en 12 potjes Endless.
