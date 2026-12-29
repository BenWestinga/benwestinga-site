# One account for the whole website

Works on this computer only. On benwestinga.com there is no server for it yet: the pages see that, show no accounts, and every game can be played as a guest.
Putting this online is a separate decision, together with Job. See the last chapter.

## Commands

Run these in the folder of the repository. Node 26 or newer; nothing has to be installed.

| What | Command |
| --- | --- |
| Start the website | `node tools/site.mjs preview` |
| Make or update the database (also happens at the start) | `node tools/accounts/cli.mjs migrate` |
| Make the owner's account, once | `node tools/accounts/cli.mjs owner:create` |
| Is there an owner? | `node tools/accounts/cli.mjs owner:status` |
| Give the site to an account that exists | `node tools/accounts/cli.mjs owner:transfer <account id>` |
| All accounts with their id | `node tools/accounts/cli.mjs accounts` |
| New password for somebody who forgot it | `node tools/accounts/cli.mjs password:reset <account id>` |
| Safe copy, also while the website runs | `node tools/accounts/cli.mjs backup <folder>` |
| Put a copy in a new, empty folder | `node tools/accounts/cli.mjs restore <file> <new folder>` |
| Tests | `node --test tools/accounts/test/*.test.mjs` |

Passwords are asked twice and never shown. They cannot be given in the command itself.

## Settings (environment)

| Name | Without it | Meaning |
| --- | --- | --- |
| `SITE_DATA` (or `WRECK_DATA`) | `benwestinga-site-data` in your home folder | Folder of the database, always outside the repository |
| `PORT` | 8000 | The server only listens on this computer itself |
| `REGISTRATION` | `open` in the preview on this computer, otherwise `closed` | May people make accounts? Signing in always works |
| `SITE_ORIGIN` | `http://127.0.0.1:<PORT>` | The one address of the website. Anything outside this computer must be https, or it does not start |
| `TRUST_PROXY` | off | `1` only behind our own proxy, for the real address of visitors |

There are no secrets to configure. Databases, copies and logs never belong in git (`.gitignore`).

## How it fits together

- `tools/serve.mjs`: pages, accounts and game rooms behind one address.
- `tools/accounts/service.mjs`: accounts, sessions, saves, profile, owner's page. `identity.mjs`: names and passwords. `db.mjs` and `migrations/`: the database (SQLite). `registry.mjs`: the games. `cli.mjs`: the commands.
- `games/shared/site/session.js`: who is signed in on a page. `games/shared/site/saves.js`: saving for games, with retries and conflicts. The homepage and all games use these.
- `tools/wreck-server.mjs`: what Wreck & Roll earns, its lists and its rooms. It has no accounts of its own; it asks the service who somebody is.

A **save** (`game_saves`) is what the player's browser says. A **record** (`game_records`) is what the server counted itself, such as achievements. The lists of best players only use records.

## Adding a game

1. Add a `defineGame({...})` to `GAMES` in `tools/accounts/registry.mjs`: a fixed `id`, `slug` (the folder in `games/`), `title`, `schemaVersion`, `initial`, `validate` (throws at anything unknown or impossible) and `summarize`. The two small games in `tools/accounts/test/fixtures.mjs` are examples.
2. In the game:

```js
import { createSession } from "../shared/site/session.js";
import { createSaveClient } from "../shared/site/saves.js";
const session = createSession(), saves = createSaveClient({ gameId: "my-game", schemaVersion: 1, session });
await session.check();
if (session.state.kind === "member") { const { state } = await saves.load(); /* start from state */ }
saves.checkpoint(newState); // after something important; quick calls become one save
saves.onStatus((status) => { /* show it, and ask the player when it is conflict, signedout or retry */ });
window.leaveGame = () => saves.flush().then(() => true, () => false); // the homepage waits for this
```

3. Add a link with `class="game"` and `data-game="my-game"` to `index.html`.

New format? Raise `schemaVersion` and add `upgrades: { 1: (old) => new }`. Never reuse the id of an old game; set `enabled: false` instead, and everybody's progress stays.

## Choices

- No packages: Node has SQLite and Argon2id itself. Passwords: Argon2id, 46 MiB, 2 rounds. 15 to 128 characters, no rules about digits or signs, but no well-known passwords.
- Wreck & Roll may save 768 KiB instead of 64: a Campaign holds the whole raft and the sea around it, twice (where you are, and where this level began).
- Guests: a guest's progress in Wreck & Roll stays in that browser, because Ben wants to play without an account. It never goes to an account by itself. The Campaign is offered once, to an account that has none. Accounts leave nothing in the browser.
- Nobody is on a list of best players until they choose to be. Usernames are the only thing others can see; email addresses never.
- A name or email address that is taken is refused, so somebody can find out that it exists. That is hard to avoid without email.
- Nobody checks whether an email address is yours. It is only a second way to sign in.
- Cheers between players (optional in the plan) are not built. The idea: a table `cheers(actor_user_id, target_user_id, created_at)`, a separate random public id, off by default and only for people who join in.
- No second game exists yet. The tests use two small ones, to be sure that a new game needs no changes in the accounts.

## Copies

Make one with `backup`. Remove copies after 30 days. `restore` never touches the working database, signs everybody out and checks the file. Somebody who deleted their account is still in older copies: before a copy with real players is ever used, delete those accounts again. The database keeps when accounts were deleted, but not whose, so for that a separate list is needed first.

## Trying it with two browsers

1. Start the website and open it in Edge. Make an account. *The menu shows your name.*
2. Play the Campaign for a moment and press Terug. *Profiel shows Wreck & Roll with the time and Verder spelen.*
3. Open the same address in another browser (or a private window) and sign in with the same name. *The Campaign goes on where you were.*
4. Go further there, then go on in the first browser. *It asks which of the two you want to keep.*
5. Account → Overal uitloggen. *Both browsers are signed out.*
6. Make a second account in the first browser. *It starts empty.*

## Before this goes online

Decide first, with Job: where the server runs and its https address, durable storage and copies elsewhere, a way to get a new password, what happens if the owner forgets theirs, checking mailboxes or leaving email out, a privacy page, how old players must be, limits against abuse, and who helps when something is wrong. No outside expert has checked the security.
