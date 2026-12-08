# Landlord Tycoon

A turn-based browser game: grow from one duplex into a property empire by managing tenants, money and buildings. One turn is one in-game month.

The full design is in docs/PLAN.md. Re-read the relevant section before starting any milestone.

This project's source lives in the `landlord-tycoon-source/` folder of the personal-site repo (mccaslinhughes.com). Run all npm commands from this folder. It is excluded from the Jekyll site build in the repo root's `_config.yml`.

## Publishing

The playable game is published as plain HTML, JS and CSS at mccaslinhughes.com/landlord-tycoon/. Players need only a browser: no Node, no server, no three.js.

- `npm run build` writes the game into the repo's top-level `landlord-tycoon/` folder (it empties that folder first). Never edit files there by hand; they are build output.
- Commit the rebuilt `landlord-tycoon/` folder together with the source change that produced it, so the live game matches the source.
- The homepage's Projects list (`index.html` at the repo root) links to it.

## Rules (from the plan's "Instructions for Claude Code")

- Build one milestone at a time, in order. Stop at the end of each milestone, summarize what was built, and wait for approval before continuing.
- Keep the engine pure: no DOM, no `Math.random()`, no direct localStorage access inside `src/engine/`. All randomness goes through `rng.ts`.
- Put every tunable number and all content text in `src/data/*.json`. If a number appears in engine code, it should be a named constant from `balance.json`.
- The UI may only change state by calling engine actions; it never edits GameState directly.
- Write tests alongside engine code; `npm test` must pass before a milestone is called done.
- Use TypeScript strict mode. Keep files under about 300 lines; split by system.
- Gameplay is turn-based only. Do not add real-time timers, offline earnings or idle mechanics.
- When the plan is unclear or a design choice would change gameplay, ask rather than guess.
- Provide `npm run dev`, `npm run build`, `npm test`, `npm run validate-data` and `npm run simulate` scripts.

## Design decisions (answers to the plan's open questions)

- **Art style:** text and icons only for now, with tenant initials as avatars.
- **Setting:** one fictional city with 4–5 neighborhoods.
- **Tone:** grounded, with a dry, comedic voice in tenant and event writing.
- **Difficulty:** one default difficulty for now; keep starting values in `balance.json` so presets can be added later.
- **Starting position:** the player starts with a mortgage on the duplex. Both starting tenants are reliable; the early challenge is working through the mortgage.
- **Monthly costs:** property tax and insurance are annual rates on current property value, charged monthly; upkeep is a flat monthly amount per unit. All rates live in data files.
- **Keep it fun:** every system should give the player something to read, decide or look forward to, not just numbers going up.

## npm scripts

| Script | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server with hot reload. Open the printed URL to play. |
| `npm run build` | Type-checks the whole project with `tsc`, then builds the playable game (one HTML, one JS, one CSS file) into the repo's `landlord-tycoon/` folder. |
| `npm test` | Runs the Vitest suite once (engine and data tests, no browser needed). |
| `npm run validate-data` | Loads every JSON file in `src/data/` and checks it for missing fields, bad references and out-of-range values. Exits non-zero on any error. |
| `npm run simulate` | Bot-plays many seeded games and reports balance stats. Now: cash and net worth at checkpoints, and how many games went below $0 (`--games N`, `--months N`). Tier and bankruptcy stats come with later milestones. |

## Code layout notes

- `src/data/` holds JSON only. `src/engine/rawData.ts` is the one place that imports it; everything else gets data through `loadGameData()` in `validate.ts`.
- `src/engine/dataTypes.ts` defines the config shapes and the fixed vocabularies (event effects and conditions, service effects, trait systems). Add a new key there and to the validator in `validateFiles.ts` together.
- Engine code takes an `Rng` built from `state.rngState` and writes `rng.getState()` back into the new state. The RNG snapshot test in `tests/engine/rng.test.ts` guards against changes that would break saved games.
- GameState types live in `src/engine/types.ts`; `state.ts` re-exports them and holds `createNewGame()`.
- `endTurn()` in `turn.ts` lists every resolution phase from the plan in order; phases not built yet are comments naming their milestone. Add new phases there, in place.
- Money is tracked to the cent with `roundMoney()`; the UI shows whole dollars with `formatMoney()`. Mortgage payments round up to the cent so loans finish within their term.
- All game writing (report headlines, notes, teasers, intro text) lives in `reports.json` and the other data files. UI chrome (button labels, field labels) lives in `src/ui/`.
- `neighborhoods.json` is an addition to the plan: it holds the city and its neighborhoods (rent/value multipliers, applicant quality). `Property.location` is a neighborhood id.
