# benwestinga.com

Static site: plain HTML, CSS and JavaScript, no build step. The homepage shows the games and opens them in a fullscreen layer. It also has accounts for the whole website, but only in the local preview: the live site has no server for them, sees that, and shows only the games.
This repository is public. Never commit credentials, player data, server details or logs.

## Structure

- `index.html`, `style.css`, `script.js`: homepage. Other new files in the root do not appear on the live site.
- `games/<name>/`: one folder per game, with its own `index.html`, `style.css` and `game.js`. Use lowercase names and relative paths.
- `games/shared/`: files shared between pages and games. Do not use a root folder `assets/`: that folder probably cannot be written on the live server.
- `tools/site.mjs`: local helper, not served on the live site.
- `tools/serve.mjs`, `tools/accounts/`: the local server with accounts, saves, the owner's page and the commands. Read `docs/accounts.md` before changing it. It saves outside the repository, in `SITE_DATA` or `WRECK_DATA`.
- `games/shared/site/`: the browser side of accounts and saves. The homepage and every game use these two files; never build a second login.
- `tools/wreck-server.mjs`: what players earn in Wreck & Roll, best players and rooms for two to eight players, at `/api/wreck/`. Only in the local preview.

## Wreck & Roll (`games/wreck-and-roll/`)

- `sim.js` holds all rules and never touches the page. It runs in fixed steps of 1/60 s with seeded dice, so the same seed gives the same game. Change the game only through `act()` and `step()`.
- `data.js`: items, blocks, gear, monsters, upgrades. `models.js`: 3D shapes. `view.js`: drawing. `ui.js`, `atlas.js`, `profile.js`: screens. `music.js`, `audio.js`: all sound is made in code.
- `world.js`, `campaign.js`, `blueprints.js`: the Campaign world, its rules, and the blueprint items. The raft stays around (4.5, 4.5) and never turns; `S.sea.x/y` is where that spot lies in the world and `S.sea.a` which way the raft points. Always go through `toWorld` and `toLocal`. `worldview.js`, `chart.js`, `seaui.js` show it.
- `progress.js`, `cosmetics.js`: achievements, rewards, scores. Shared by browser and server; the server decides. A run counts each number only above its highest value so far, so loading an old save never pays twice.
- `levels.js`: the levels of the Campaign and the routes between them.
- `account.js`, `hub.js`, `saves.js`, `loading.js`, `controls.js`: progress, collection and best players, Campaign saves and the questions when saving fails, the screen before a game, keys.
- `tournament.js`: eight rafts, bots for the empty places. It never touches the page.
- `coop.js`: the browser that made the room runs the game and sends it to the other. `net.js`: connection and accounts. Without the server, both two-player modes switch themselves off and the rest works. The Campaign is for one player.
- A guest's progress stays in the browser (`localStorage`). For a signed-in player nothing may be kept there. Always ask `account.mine` first.
- `Free stuff (test)` only exists on localhost.
- The game picks the music that fits the moment (`MOODS` in `audio.js`).
- Test two players with two separate browser profiles, not two tabs.

## Workflow

1. Work on a branch.
2. `node tools/site.mjs preview` and test in a browser, at desktop and phone size.
3. `node --test tools/accounts/test/*.test.mjs` and `node tools/site.mjs lint`
4. Push to `main` only when Ben approves that release. **A push to `main` goes live immediately.**
5. `node tools/site.mjs check` waits until both domains serve the new commit. A release is finished only when this passes.

Wait for one release to finish before pushing the next. Never force-push `main`.
To undo a code-only release, revert the commit and release the revert.

## Limits

- Put game data in `.js` files. JSON, map files and files without an extension may be unreadable on the live server.
- Version CSS and image URLs (`style.css?v=2`) when they change, because browsers may cache them.
- Everything under `games/` is potentially public, including `server/` folders.
- Backends, databases, accounts and multiplayer need Job, who runs the server. Agree on the plan before building.
- Leave `CNAME`, `games/blue-dot/server/` and `games/nieuw-spel/server/` alone. The live server still depends on the two old backends.
- New games start fresh. They do not reuse old accounts or scores, but do not delete the old data.
