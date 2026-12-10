# Landlord Tycoon

> **Paused (Dec 2026).** Development is on hold while Mac works on Stick It Out (`stick-it-out-source/`). The live game at /landlord-tycoon/ stays up as it is. Don't change this project unless Mac asks to resume it.

A turn-based browser game: grow from one duplex into a property empire by managing tenants, money and buildings. One turn is one in-game season; a year is four turns (Spring, Summer, Fall, Winter).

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

- **Art style:** text and icons, with tenant initials as avatars, plus a simple animated 2D house scene per property (inline SVG + CSS, no images or libraries). The scene changes with the season, and each tenant is a person in a window. Motion stops when the device asks for reduced motion.
- **Setting:** one fictional city with 4–5 neighborhoods.
- **Tone:** grounded, with a dry, comedic voice in tenant and event writing.
- **Difficulty:** one default difficulty for now; keep starting values in `balance.json` so presets can be added later.
- **Starting position:** the player chooses one of three fixed duplexes (`balance.startOptions`), already bought with a mortgage, and fills its empty units on move-in day by setting rent and picking from 3 applicants per unit.
- **Tenants and rent:** applicant cards show gender and age, but these are display only and must never feed a game rule (a test guards this). Payment depends on hidden reliability, rent as a share of income, and rough seasons. Missed rent becomes debt; the player can wait or evict (legal fee, reputation loss, one empty season). Rent levels (Low/Market/High) can change only while a unit is empty.
- **Costs:** every season, the player pays the mortgage and maintenance per unit. Property tax is billed once a year at the end of Winter, on property value; if it takes cash below $0, a late fee is added. Values appreciate yearly. There is no insurance. All rates live in `balance.json` and `properties.json`.
- **Progress:** Condos unlock at about 2–3 in-game years, and the player can buy one right away (10% down, mortgage for the rest). Purchasing was pulled forward from Milestone 7. See the "Design changes" section at the end of docs/PLAN.md.
- **Later (not scheduled):** maintenance mini-games, then hired staff who take them over.
- **Keep it fun:** every system should give the player something to read, decide or look forward to, not just numbers going up.

## npm scripts

| Script | What it does |
|---|---|
| `npm run dev` | Starts the Vite dev server with hot reload. Open the printed URL to play. |
| `npm run build` | Type-checks the whole project with `tsc`, then builds the playable game (one HTML, one JS, one CSS file) into the repo's `landlord-tycoon/` folder. |
| `npm test` | Runs the Vitest suite once (engine and data tests, no browser needed). |
| `npm run validate-data` | Loads every JSON file in `src/data/` and checks it for missing fields, bad references and out-of-range values. Exits non-zero on any error. |
| `npm run simulate` | Bot-plays many seeded games from each start option and reports balance stats per start: condo unlock and first purchase, missed rent, evictions, net worth, and late-fee and below-$0 rates (`--games N` per start, `--turns N`). Bankruptcy stats come with Milestone 7. |

## Code layout notes

- `src/data/` holds JSON only. `src/engine/rawData.ts` is the one place that imports it; everything else gets data through `loadGameData()` in `validate.ts`.
- `src/engine/dataTypes.ts` defines the config shapes and the fixed vocabularies (event effects and conditions, service effects, trait systems). Add a new key there and to the validator in `validateFiles.ts` together.
- Engine code takes an `Rng` built from `state.rngState` and writes `rng.getState()` back into the new state. The RNG snapshot test in `tests/engine/rng.test.ts` guards against changes that would break saved games.
- GameState types live in `src/engine/types.ts`; `state.ts` re-exports them and holds `createNewGame()`.
- `endTurn()` in `turn.ts` lists every resolution phase from the plan in order; phases not built yet are comments naming their milestone. Add new phases there, in place.
- Money is tracked to the cent with `roundMoney()`; the UI shows whole dollars with `formatMoney()`. Mortgage payments round up to the cent so loans finish within their term.
- All game writing (report headlines, notes, teasers, intro text) lives in `reports.json` and the other data files. UI chrome (button labels, field labels) lives in `src/ui/`.
- `calendar.ts` owns seasons and years (`nextDate`, `isYearEnd`, `ratePerTurn`). Never assume 4 seasons or 12 months; year length is `seasons.json`'s length.
- `properties.ts` holds property helpers, start options, listings and purchase terms; `progression.ts` handles unlocks and stocks the market. `applicants.ts` rolls applicants and decides affordability; `rentRoll.ts` is phase 1 (rent payments and catch-up). Actions (buy, set rent, accept, start, evict, pay extra) are in `actions.ts`.
- `GameState.phase` is `'setup'` on move-in day and `'playing'` after `startGame`; `endTurn` refuses to run during setup. Tests use `startedGame()` from `tests/engine/fixtures.ts`, and `reliableTenants()` when a test needs rent to be certain.
- `src/ui/scene/` draws the house scenes as SVG. The app keeps one scene element per property between turns, so CSS color transitions show the season changing. CSS animations go on inner groups (`.bob`, `.drift`), because an animation replaces an SVG element's `transform` attribute.
- `neighborhoods.json` is an addition to the plan: it holds the city and its neighborhoods (rent/value multipliers, applicant quality). `Property.location` is a neighborhood id.
