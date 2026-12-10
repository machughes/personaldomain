# Stick It Out

A stick-figure life RPG for the browser. You start broke in the town of Brickton, take jobs, train your stats, pick an honest or shady career, buy property on the side, and work toward the big splurges.

- The full design is in `docs/PLAN.md`, and the research behind it is in `docs/RESEARCH.md`. Re-read the relevant section of the plan before starting any milestone.
- The source lives in the `stick-it-out-source/` folder of the personal-site repo (mccaslinhughes.com). Run all npm commands from this folder.
- This folder is excluded from the Jekyll site build in the repo root's `_config.yml`.

## Original game, not a copy

The game belongs to the same genre as Stick RPG, but it is our own. Use original names, places, characters, art and writing. Don't reuse Stick RPG's town, characters, item names, jokes or look.

## Publishing

The playable game is published as plain HTML, JS and CSS at mccaslinhughes.com/stick-it-out/.

- `npm run build` writes into the repo's top-level `stick-it-out/` folder, emptying it first. Never edit files there by hand.
- Commit the rebuilt folder together with the source change that produced it.
- Add a link to the homepage's Projects list (the root `index.html`) only once the town is walkable (Milestone 2).

## Rules

- Build one milestone at a time, in order. Stop after each milestone, summarize what was built, and wait for approval.
- Keep the engine pure: no DOM, no `Math.random()` and no localStorage inside `src/engine/`. All randomness goes through `rng.ts`, with its state kept in GameState.
- Put every tunable number and all game writing in `src/data/*.json`, and validate it with the `Checker` in `validateSchema.ts`.
- The UI changes state only by calling engine actions, which return `{ ok: true, state }` or `{ ok: false, error }`.
- Time is driven by actions and movement only. No real-time timers, offline earnings or idle mechanics. Animation is cosmetic.
- Write tests alongside engine code. `npm test` must pass before a milestone is done.
- Use TypeScript strict mode. Keep files under about 300 lines and split them by system.
- Everything must work on a 360px-wide phone, with touch controls.
- When the plan is unclear or a choice would change gameplay, ask rather than guess.
- Fight against grind: every new system should give a reason to decide something, or a way to skip a chore later.

## npm scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Type-checks with `tsc`, then builds into `../stick-it-out/` |
| `npm test` | Runs the Vitest suite |
| `npm run validate-data` | Checks the JSON files in `src/data/`; exits non-zero on any error |
| `npm run simulate` | (Milestone 3) A bot plays seeded games and reports balance numbers |

## Code layout

- `src/engine/rng.ts`:
  - A seeded mulberry32 generator, copied from Landlord Tycoon.
  - The snapshot test guards saved games against algorithm changes.
- `src/engine/validateSchema.ts`: the `Checker` helpers, which collect path-labelled errors.
- `src/engine/validate.ts`: per-file validators.
- `src/data/balance.json`: starting stats and the clock.
- `src/main.ts`: for now, a placeholder title screen with an animated stick figure.
