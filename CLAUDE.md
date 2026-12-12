# Jan's World (GameJan)

A Phaser 3 platformer built with Vite and deployed to Cloudflare Pages (project `jansworld`, D1 database
`jansworld-db`). It is playtested on an iPad against the deployed site, so ship small, playable changes often,
and make sure everything works with touch controls in iPad Safari.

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

### Pushing and pull requests

- Never push to `main` and never merge into it locally. Push the task branch and open a pull request into
  `main`. Only the owner reviews and merges pull requests. Merging into `main` is what deploys the game.
- Before you push, and before you report the work as ready:
  1. Bring the branch up to date: `git fetch origin && git merge origin/main`, and resolve any conflicts.
  2. Check that `npm run build` succeeds.
- After a pull request is open, update it by merging `origin/main` again. Do not rebase or force-push a
  branch that is already pushed.
- In the pull request description and in your summary, state in plain words what to try in the game and
  what to look for, so it can be tested on the iPad straight away.
- If Cloudflare Pages preview deployments are on, a pushed branch can be played before the merge at
  `https://<branch-name-with-slashes-as-dashes>.jansworld.pages.dev`.

### Cleaning up

After the pull request has been merged, remove the worktree and the branch:

```sh
git worktree remove ../GameJan-<short-task-name>
git branch -d <type>/<short-task-name>
git push origin --delete <type>/<short-task-name>
```

If the pull request was squash-merged, `git branch -d` refuses because the commits are not in `main` as they
are. First check that the pull request really was merged, then use `git branch -D`.
