# Jan's World (GameJan)

A Phaser 3 platformer built with Vite and deployed to Cloudflare Pages (project `jansworld`, D1 database
`jansworld-db`). It is playtested on an iPad against the deployed site, so ship small, playable changes often,
and make sure everything works with touch controls in iPad Safari.

## Site layout

The site hosts more than one game, all under the path `/jansworld/` (Vite `base`). It is served at
`https://vandenberg.work/jansworld/`, `https://jansworld.vandenberg.work/jansworld/` and
`https://jansworld.pages.dev/jansworld/`. Vite builds one page per entry in `vite.config.js`:

| URL | Page | Code |
|---|---|---|
| `/jansworld/` | Landing page "Jan's spellen", to pick a game and to log in or out | `index.html`, `src/landing/` |
| `/jansworld/aliens/` | Jan's World (the platformer) | `aliens/index.html`, `src/` (everything not under `src/goudaracer/`) |
| `/jansworld/goudaracer/` | GoudaRacer (top-down racer on the real map of Gouda) | `goudaracer/index.html`, `src/goudaracer/` |

- `vandenberg.work/jansworld/...` reaches the Pages project through the Worker in `workers/jansworld-route/`
  (the rest of `vandenberg.work` is kept free for other things). It is not deployed by a merge: after changing
  it, run `npx wrangler deploy --config workers/jansworld-route/wrangler.toml`.
- The build goes to `dist/jansworld/`. A plugin in `vite.config.js` writes `dist/_redirects`, which sends `/` and
  the old `/goudaracer/` addresses to their new place.
- Never hard-code a path starting with `/` in code: use `import.meta.env.BASE_URL` (`/jansworld/`). In HTML, write
  the full path (`/jansworld/...`).
- Files in `public/` are served under `/jansworld/` (`/jansworld/sprites/...`). Jan's World loads them with relative
  paths such as `'sprites/...'`; the Phaser config sets `loader.baseURL` to `import.meta.env.BASE_URL`.
- API endpoints (Cloudflare Pages Functions) live in `functions/jansworld/api/` and are served at
  `/jansworld/api/...`.
- GoudaRacer's map, `public/goudaracer/gouda-map.json`, is generated from OpenStreetMap: run
  `node scripts/goudaracer/fetch-osm.mjs <raw.json>` (about 60 MB, do not commit it), then
  `node scripts/goudaracer/build-map.mjs <raw.json>`. Keep the "© OpenStreetMap" credit in the game. Mission
  places are in `src/goudaracer/missions.js`. In the browser console, `goudaracer.state` shows the live game state.
  Special buildings (hospital, schools, supermarkets, ...) are found by `scripts/goudaracer/places.mjs` and get an
  emblem from `src/goudaracer/emblems.js`: a new kind needs a tag in the query of `fetch-osm.mjs`, a rule in
  `places.mjs` and a picture in `emblems.js`.
  Shapes that OpenStreetMap lacks (the Groenhovenbad's hall and slide) are in `corrections.mjs`, drawn by hand.
  `structures.mjs` makes bridges and tunnels to measure for the game (where they start, how wide they are), and `tidy.mjs` takes
  out what looks untidy (roads of less than a metre, hooks at junctions, roads that are there twice, thin bars on buildings).
  Something wrong in the map? Improve these, so it is right in the whole town; never change `gouda-map.json` by hand.
  The house numbers for the drone buddy (`addresses.json`) are made by `node scripts/goudaracer/build-addresses.mjs`,
  after `build-map.mjs`; the game only loads them when the address screen opens.
  Route finding runs in a Web Worker (`src/goudaracer/routeWorker.js`): use `RouteService.request` for routes that
  are found again and again, so the game never stutters; `map.route` (main thread) only for one-off routes.
  The map pictures (tiles) are also painted in a Web Worker (`src/goudaracer/tileWorker.js`, managed by `tiles.js`):
  `render.js`, `style.js`, `map.js`, `levels.js`, `oneway.js`, `structurePaint.js` and everything called `road*.js` run there
  too, so they may not use `document` or `window` (make canvases with `createCanvas`).
- GoudaRacer has three levels: in a tunnel (-1), on the ground (0) and on a bridge (1), see `src/goudaracer/levels.js`. You go from
  one to another only at the ends of a bridge or tunnel. So everything on the street has a `level`: move it with `shift` (or
  `renderer.levelAfter`), and ask `renderer.meets(a, b)` before one thing bumps into another, stops for it or catches it. What draws
  things on the street gets `shown`, which tells whether you can see them there (`actors` in `main.js`, `below.js`).
  A bridge, tunnel or gate is wide enough for every vehicle, or it is narrow (under 2.6 m) and only for whoever is narrower than
  1.4 m; there is nothing in between, so nothing gets stuck halfway.
- How GoudaRacer's roads look: `roadShape.js` (from one width to another), `roadLook.js` (the outlines: ends, corners, junctions),
  `roadGaps.js` (paves the slivers of ground between roads), `roadPaint.js` (surface and markings) and `structurePaint.js`
  (bridges, railings, tunnels). They are rules for the whole town: after a change, look at many junctions, not only at one.
- GoudaRacer's "Samen racen" (two players join with a 4-digit code) uses race rooms: a Durable Object in the
  Worker `workers/goudaracer-race/`, reached through `functions/jansworld/api/goudaracer/race/` and the
  binding `RACE_ROOMS`, which is set on the Pages project (production and preview) in Cloudflare, not in
  `wrangler.toml`. A merge does not deploy that Worker: after changing it, run
  `npx wrangler deploy --config workers/goudaracer-race/wrangler.toml`. To test locally, run that Worker with
  `npx wrangler dev --config workers/goudaracer-race/wrangler.toml` next to
  `npx wrangler pages dev dist --do RACE_ROOMS=RaceRoom@goudaracer-race`.
- GoudaRacer's drama club Mirakel (`theatre.js`, `faceReader.js`, `emotions.js`) reads faces from the front camera with
  MediaPipe, on the device. Never store or send camera pictures, and keep the camera off outside a show. Keep
  `@mediapipe/tasks-vision` pinned at 0.10.21: newer versions (seen in 1.5.0) send usage metrics to Google. The
  model is `public/goudaracer/face_landmarker.task`. The camera only works over https or on localhost.
- After a refresh GoudaRacer goes on where the player was (`src/goudaracer/resume.js`). Something new that the player can be in
  the middle of (a mission, a vehicle that needs more than its place, a building) must also be in `snapshot()` and
  `comeBack()` in `src/goudaracer/main.js`.
- Buildings you can go into are being rebuilt with their real floor plan, in `src/goudaracer/indoors/`: `building.js` (walking,
  stairs, lifts, drawing), `floor.js` (rooms, doors and walls in real metres) and things to put in it (`furniture.js`, `play.js`,
  `gadgets.js`, `folk.js`, `lesson.js`). `schoolPlan.js` is the example. What stands still goes in `paint` and is painted once on
  tiles; only what moves goes in `draw` or `over`. The yacht still uses the older `interior.js`.
- GoudaRacer's secret street, the Kaarslichtsteeg behind café Het Zonnetje, is in `src/goudaracer/alley/`; `index.js` puts it
  together. It is a magic world of our own, set in Gouda: never use names, characters, looks, lines or music from Harry Potter or
  other existing stories there. You pay with dukaten, not with dragons: 150 in the vault and at most 200 in your purse, so
  De Gierzwaluw (500) stays out of reach.
- The books in GoudaRacer's library (`public/goudaracer/books.json`, drawings in `books/`) are made by
  `scripts/goudaracer/build-books.mjs`. Only add texts and drawings whose writer, translator and illustrator all died
  more than 70 years ago.
- The library reads aloud with the device's own Dutch voice (`readAloud.js`, `speechSynthesis`). `--mute-audio` may not
  silence that voice: test it with a mock `speechSynthesis`.
- The statistics screen "Mijn voortgang" (`src/stats/`) opens from the landing page and from both games, through
  `showStats.js`. Jan's World is counted by `src/AliensTally.js` (`scene.tally`), saved by `functions/jansworld/api/stats.js`
  and shown by `aliensStats.js`; its times come from the leaderboard.
  What it shows of GoudaRacer is counted by `src/goudaracer/tally.js` (`tally.count`, `best`, `time`, `see`) and saved
  with the progress. A new mission, vehicle, lesson or building: count it with `tally` and show it in
  `src/stats/goudaracerStats.js`. The list of what there is to discover (`src/goudaracer/catalog.json`) is made by
  `node scripts/goudaracer/build-catalog.mjs`: run it after `build-map.mjs` and `build-books.mjs`. The dragon egg
  (`treasure.js`) is a secret: only show it to who has found it.
- Keep GoudaRacer code in `src/goudaracer/`, prefix its `localStorage` keys with `goudaracer.` and put its API
  endpoints under `functions/jansworld/api/goudaracer/`.
- Logging in and out happens only on the landing page, for all games together. All games share one origin, so
  they read the session from `localStorage` (`ProgressManager`). A game that wants the player to log in sends
  them to `loginUrl('<game>')` (`src/account.js`); the games it can return to are listed in
  `src/landing/main.js`. Progress that a game keeps on the device must be saved and cleared in `logout` there.
- After a refresh Jan's World goes on in the same level or in the level builder (`src/levelResume.js`). New progress
  inside a level must also be in `describeLevel()` and `restoreLevel()` there.
- A new game gets its own `<name>/index.html`, an entry in `vite.config.js` and a tile on the landing page.

## Working with several agents at the same time

More than one agent can work on this repository at the same time. To keep them from getting in each other's
way:

### One worktree and one branch per task

- Never work in another agent's worktree, and never switch branches in the primary checkout
  (`GameJan`). Start every task in a worktree of its own, branched from the latest `origin/main`:

  ```sh
  git fetch origin
  git worktree add ../GameJan-<short-task-name> -b <type>/<short-task-name> origin/main
  cd ../GameJan-<short-task-name>
  npm install
  ```

  `<type>` is `feature`, `fix`, `level`, `docs` or `deps`. Run `git worktree list` to see which tasks are
  already in progress.
- Each worktree has its own `node_modules` and `.wrangler` (local D1 state). Run `npm run db:init:local` once
  if you use `npm run dev:full`. If the default Vite port is taken, Vite picks the next free one: use the
  URL it prints.
- Never stash, reset, clean or commit changes you did not make.

### Small and short-lived

- One playable change per branch: one new enemy, one fix, one level tweak. Aim to open the pull request
  within hours, not days. The smaller the change, the fewer conflicts and the sooner it can be played.
- `src/main.js` is large and almost every change touches it. Keep edits there minimal. Put new logic in its
  own module (`src/entities/`, `src/challenges/`, `src/ui/`, a level file) and only wire it up in `main.js`.
- Change `package.json` / `package-lock.json` only on a dedicated `deps/...` branch, never as a side effect of
  a feature.

### Pushing, pull requests and merging

- Never push to `main` and never merge into it locally. Every change goes into `main` through a pull request.
- **In this repository you merge your own pull request, without waiting for a human review.** The owner has
  allowed this for this repository only. It replaces the general rule that the owner merges pull requests.
  Merging into `main` deploys the game.
- Steps for every change:
  1. Bring the branch up to date: `git fetch origin && git merge origin/main`, and resolve any conflicts.
  2. Check that `npm run build` succeeds. If it fails, fix it; never merge a broken build.
  3. Push the branch and open a pull request into `main`. In its description, state in plain words what to
     try in the game and what to look for, so it can be tested on the iPad straight away.
  4. Merge the pull request with a squash merge (see below), passing the commit you built in step 2.
  5. If the merge is refused because `main` moved on (HTTP 405 or 409), go back to step 1.
- Do not rebase or force-push a branch that is already pushed; update it by merging `origin/main`.
- `gh` is not installed. Use the GitHub REST API from Git Bash, with the token from `git credential fill`
  (never print it; in Windows PowerShell 5.1 the pipe into git adds a byte order mark that git rejects).
  `jq` may not be installed, so write the request body to a file instead of building it in the shell:

  ```sh
  TOKEN=$(printf 'protocol=https\nhost=github.com\n\n' | git credential fill | sed -n 's/^password=//p')
  API=https://api.github.com/repos/MAvdB-88/jansworld

  # Open the pull request (pr.json holds title, head, base "main" and body)
  curl -s -X POST -H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" \
    "$API/pulls" --data-binary @pr.json

  # Squash-merge it; "sha" makes sure the commit you built is the one that is merged
  curl -s -X PUT -H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" \
    "$API/pulls/<number>/merge" -d "{\"merge_method\":\"squash\",\"sha\":\"$(git rev-parse HEAD)\"}"
  ```

  A successful merge answers with `"merged": true`.
- If Cloudflare Pages preview deployments are on, a pushed branch can be played before the merge at
  `https://<branch-name-with-slashes-as-dashes>.jansworld.pages.dev/jansworld/`.

### Cleaning up

After the pull request has been merged, remove the worktree and the branch. Because of the squash merge,
`git branch -d` refuses; use `-D` once the merge has succeeded:

```sh
git worktree remove ../GameJan-<short-task-name>
git branch -D <type>/<short-task-name>
git push origin --delete <type>/<short-task-name>
```
