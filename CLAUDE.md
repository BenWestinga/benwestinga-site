# benwestinga.com

Static site: plain HTML, CSS and JavaScript, no build step. The homepage is intentionally blank for now.
This repository is public. Never commit credentials, player data, server details or logs.

## Structure

- `index.html`, `style.css`, `script.js`: homepage. Other new files in the root do not appear on the live site.
- `games/<name>/`: one folder per game, with its own `index.html`, `style.css` and `game.js`. Use lowercase names and relative paths.
- `assets/`: files shared between pages.
- `tools/site.mjs`: local helper, not served on the live site.

## Workflow

1. Work on a branch.
2. `node tools/site.mjs preview` and test in a browser, at desktop and phone size.
3. `node tools/site.mjs lint`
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
