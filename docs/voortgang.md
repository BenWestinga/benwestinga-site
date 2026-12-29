# Wreck & Roll: voortgang van de grote uitbreiding

Herstelpunt: Git-tag `voor-campaign`. Terug: `git checkout voor-campaign`. Accounts staan buiten de repo; de server maakt voor elke migratie een kopie (`accounts.json.v1`).

## Ontwerpkeuzes
- Het vlot staat vast rond (4,5 / 4,5); `S.sea.x/y` is de plek van het vlot in de wereld en `S.sea.a` de richting. Varen verschuift en draait de wereld.
- De wereld is met de hand ontworpen en voor iedereen gelijk (`world.js`). Buit en gebeurtenissen verschillen per spel.
- `progress.js` bevat statistieken, achievements, beloningen en scores. Browser en server gebruiken hetzelfde bestand; de server beslist.
- Blueprints werken in Endless en Campaign, niet in 1 tegen 1 (eerlijk).
- Er is geen opslagkist of waterfilter: de tas is onbeperkt en er is geen dorst, dus die zouden niets doen.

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

## Bewust niet of nog niet
- Toernooien: overal "Coming soon".
- De Campaign is alleen voor één speler.
- Accounts: uit in het spel. Komen later voor de hele website (wacht op de prompt van Ben, server is voor Job).
- De browser speelt het spel, dus een knappe vals speler kan binnen de grenzen van de servercontrole nog iets verzinnen.
- Niet getest: echte telefoon, twee computers over internet, sessies van uren, moeilijkheid voor echte beginners.
- Voor livegang: spelserver bij Job, knop "Free stuff (test)" weghalen, toestemming van Ben.
