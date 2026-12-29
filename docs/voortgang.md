# Wreck & Roll: voortgang van de grote uitbreiding

Herstelpunt: Git-tag `voor-campaign`. Terug: `git checkout voor-campaign`. Accounts staan buiten de repo; de server maakt voor elke migratie een kopie (`accounts.json.v1`).

## Ontwerpkeuzes
- Het vlot staat vast rond (4,5 / 4,5); `S.sea.x/y` is de plek van het vlot in de wereld. Varen verschuift de wereld.
- De wereld is met de hand ontworpen en voor iedereen gelijk (`world.js`). Buit en gebeurtenissen verschillen per spel.
- `progress.js` bevat statistieken, achievements, beloningen en scores. Browser en server gebruiken hetzelfde bestand; de server beslist.
- Blueprints werken in Endless en Campaign, niet in 1 tegen 1 (eerlijk).
- Er is geen opslagkist of waterfilter: de tas is onbeperkt en er is geen dorst, dus die zouden niets doen.

## Fases
- [x] 1 Blueprints en nieuwe spullen (`blueprints.js`, `models-extra.js`)
- [x] 2 Wereld en campaign-regels (`world.js`, `campaign.js`)
- [ ] 3 Tekenen van eilanden, weer, kaart (`worldview.js`, `chart.js`)
- [ ] 4 Besturing (E/Tab/M, muisknoppen, toetsen aanpassen) (`controls.js`)
- [ ] 5 Voortgang: 100+ achievements, beloningen, profielen, ranglijsten (`progress.js`, `hub.js`, server)
- [ ] 6 Opslaan, checkpoints, opnieuw beginnen
- [ ] 7 Laadschermen
- [ ] 8 Samen spelen in de campaign
- [ ] 9 Testen: volledige campaign, twee spelers, lange sessies, schermen
