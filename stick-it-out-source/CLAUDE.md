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
- The homepage's Projects list (the root `index.html`) links to the game.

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
| `npm run simulate` | A bot plays seeded games for each career (working daily, training toward the next rank) and reports days to each rank, cash, stats, debt, firings and pass-outs (`--games N`, `--days N`) |

## Code layout

- `src/engine/rng.ts`:
  - A seeded mulberry32 generator, copied from Landlord Tycoon.
  - The snapshot test guards saved games against algorithm changes.
- `src/engine/validateSchema.ts`: the `Checker` helpers, which collect path-labelled errors.
- `src/engine/validate.ts` runs the per-file validators in `validateFiles.ts`.
- `src/data/`:
  - `balance.json`: starting stats, the clock, the calendar, home rent and karma range.
  - `messages.json`: every message the engine shows. Keys are listed in `MESSAGE_KEYS` in `dataTypes.ts`.
  - `places.json` and `activities.json`.
- `src/engine/rawData.ts` is the only file that imports the JSON. Everything else gets data through `loadGameData()` in `validate.ts`. Add a new data key in `dataTypes.ts` and `validateFiles.ts` together.
- Time:
  - `GameState.day` counts days from January 1, Year 1.
  - `GameState.minute` is minutes past midnight and passes 1440 after midnight (2am is 1560).
  - `calendar.ts` turns these into dates and clock text. Never assume 12 months or 10 days; read `balance.calendar`.
- Actions:
  - `actions.ts` has `act(state, data, action)`, the single entry point for the UI.
  - `activities.ts` does activities (time, energy, cash and stat gains, with a blocker message when one can't be done).
  - `sleep.ts` ends the day and charges room rent on the first morning of each month.
- `text.ts` fills message templates (`message(data, key, vars)`).
- Town:
  - `town.json` holds the tile rows (letters in `TILES` in `dataTypes.ts`) and buildings. Each building has a door tile; standing on it means you're at that place.
  - `town.ts` has `isWalkable`, `placeAtDoor`, `findPath` (shortest route) and `tapTarget`.
  - `validateTown.ts` checks overlaps and doors, and that every door can be reached from the start.
- `move.ts`:
  - Moves one tile per action, costing minutes, plus energy when sprinting (`balance.movement`).
  - Crossing midnight warns you. Reaching bedtime calls `passOut` in `sleep.ts`.
- UI (`src/ui/`):
  - `app.ts` holds the state and turns input into actions.
  - `town/view.ts` is the canvas and camera. `town/drawMap.ts` pre-draws the map; `town/figure.ts` draws the stick figure.
  - `input.ts` handles keys and the D-pad; `hud.ts` and `placePanel.ts` draw the bar and the panels.
  - Walk pacing (ms per step) and animation are cosmetic. Game time comes only from engine actions.
- Jobs:
  - `careers.json` lists each career's place, shift length, energy cost, optional tips, and ranks (pay, stat requirements, shifts to promote).
  - `jobs.ts` handles apply and work shift (one per day).
  - `promotion.ts` handles raises, warnings, promotions and firing.
  - `careers.ts` has the lookups.
- Work events:
  - `workEvents.json` events have either `effects` or 2–4 `choices`.
  - `workEvents.ts` rolls them with the shift's RNG.
  - A choice event sets `state.pendingEvent`; `act()` refuses everything but `choose` until it's answered.
- `effects.ts`:
  - `applyEffects` changes stats, karma, health, energy and cash, keeping each within its limits.
  - `describeEffects` writes the "+1 Strength" lines.
  - `missingStat` checks requirements.
- UI: `jobPanel.ts` (apply or work, plus promotion progress), `eventDialog.ts` (the choice pop-up) and `widgets.ts` (shared button helpers).
- Skills:
  - `GameState.stats` holds skill levels and `GameState.xp` holds progress toward each next level.
  - In data, Strength, Smarts and Charm amounts in `gains`, event effects and each rank's `xp` (earned per shift) are **XP**. `applyEffects` turns XP into levels through `skills.ts` (`addXp`, `xpToNext` = xpBase × level^xpPower), using `balance.skills`.
  - When adding XP sources, keep sessions per level roughly steady: higher tiers (gated by `requires`) and higher ranks should give more XP.
  - Never raise a level directly.
- Saving:
  - `save.ts` (engine, pure) turns a GameState into save text and back. `parseSave` checks every field and every reference (career, event, a walkable tile) and returns `{ ok: false, error }` for anything wrong.
  - When GameState changes shape, bump `SAVE_VERSION` in `types.ts`, add a migration to `MIGRATIONS` in `save.ts`, list the new field in `checkState`, and add a test that an old save still loads.
  - `src/ui/storage.ts` is the only code that touches localStorage. `app.ts` saves after every action and step; `title.ts` offers Continue or a new game.
- Shops and items:
  - `items.json` lists everything for sale: shop, slot, tier, price, and the one field its slot uses (`minutesPerTile` for vehicles, `maxEnergy` for beds, `sleepXp` for home gear; computers just unlock things). `validateItems.ts` checks it.
  - `items.ts`: `buyItem`, `hasItem` (a better item in the same slot counts), `itemBlocker` for `needsItem` on activities, careers and ranks, and `overnightXp` for gear (applied in `sleep.ts` only when you go to bed).
  - `travel.ts`: `moveCost` picks walking, sprinting (25% faster with coffee) or the vehicle you own. Movement minutes come in quarters, so `GameState.minute` can have a fraction; `formatClock` floors it.
  - `blockers.ts` holds the shared place and time/energy checks.
  - Activities can be `coffee` (limited by `balance.coffee`), a `gig` (freelance work: once today's shift is done or from `balance.gigs.startHour`, one a day, tracked by `GameState.gigDay`) or have `outcomes` (a gamble rolled with the saved RNG).
  - UI: `shopPanel.ts` (items for sale, your stuff at home). The figure draws your vehicle (`town/figure.ts`).
- Requirements: `requirements.ts` lists everything still missing (`missingList`, `needsText`: "Smarts 6/8, Charm 3/6 and the laptop"). Use it for blocker messages and panel labels instead of `missingStat`, which reports only the first missing stat.
- Shifts: each career has `startHour` and `lateHour`. `shiftBlocker` refuses before the start; a start after `lateHour` is a warning (`jobs.ts`). The `waitForShift` action skips ahead to the start hour. `shiftPay` adds raises and `performanceBonus` (levels above the rank's requirements).
- Goals: `goals.json` lists the ledger in order. `goals.ts` has `goalStatus` (done, plus progress such as "$62/$100"), `activeGoals` and `checkGoals`. `act()` runs `checkGoals` after every successful action. Done ids live in `GameState.goals`. Add a new check type in `GoalCheck` (`dataTypes.ts`), `goalStatus` and `CHECK_FIELDS` (`validateGoals.ts`). Tests use `data` from the fixtures, which has no goals, so rewards don't change their numbers; goal tests use `fullData`.
- Work event choices can have `requires` (a skill check). `chooseEventOption` refuses a choice you don't qualify for, and the validator insists on one choice without a check.
- UI: `goalsPanel.ts` (goals dialog, reward text), opened from the player overview. `app.ts` shows a note when a goal is done.
- `oncePerDay` activities: their ids go in `GameState.doneToday`, which `sleep.ts` clears each morning.
- Town art (`src/ui/town/buildings/`): `kit.ts` (shared drawing helpers), `civic.ts`, `shops.ts`, `houses.ts` and `index.ts`, which picks a style by place id and falls back to a generic shop. Each building also returns its night lights (windows and neon), which `overlays.ts` draws over the dark tint.
- `town/ambient.ts`: cars, pedestrians and ducks. `town/overlays.ts`: night lights, the tapped route, door hints and floating text. `TownView` runs one animation loop for everything, at about 30fps when only the background moves, and nothing moves with reduced motion.
- `src/ui/rewards.ts`: compares the state before and after an action, and returns the floating numbers, the HUD chips to flash (`data-k` in `hud.ts`) and level-ups with what they unlocked. `app.ts` shows these, along with the newest message under the HUD.
- Layout (`layout.ts`): at 1000px and wider, the place panel and the log sit in the `.side` column beside the map. Narrower, the game is `.fullscreen`: the map fills the screen (`TownView.resizeToFill`), the HUD and newest message float on top, the see-through D-pad and Sprint float at the bottom, and the panel sits between them (`--top-h` and `--bottom-h`). The camera centers the figure in the uncovered band (`setInsets`). The log is hidden there; the player overview shows it under Recent.
- `src/ui/celebrate.ts`: the hired/promoted pop-up with confetti. `app.ts` compares the job before and after each action; movement waits until the pop-up is confirmed. Confetti is skipped with reduced motion.
- `src/ui/town/lighting.ts`: time-of-day tint keyframes (`daylight`), street lamp spots beside roads, and drawing the darkness with lamp light cut out of it. `src/ui/nightfall.ts`: the fade to night and back when a day ends. Both are cosmetic and read only `GameState.minute` and `day`.
- Properties:
  - `properties.json`: each property's id is also a place id with a building in `town.json`. Price, monthly rent, `listAt` (listed once `GameState.peakCash` reaches it) and one renovation. Checked by `validateProperties.ts`, along with `balance.properties`.
  - `properties.ts`: buy (at the door or the realty office), collect the mailbox, renovate, hire the manager, and `payRent`, which `sleep.ts` calls on the 1st of each month.
  - `act()` raises `peakCash` after any action that leaves you with more cash.
  - UI: `propertyPanel.ts` (house and realty panels; the HUD shows 📬 only when rent is waiting) and `town/marks.ts` (FOR SALE, 🔑 and 📬 over the houses, drawn each frame).
- Fights (`fights.ts`, `fightEnd.ts`):
  - `fights.json` lists opponents: where they turn up (`bar`, `street`, or `special` for work events and Vic), the Strength range they suit, and their health, punch power, cash and Strength XP.
  - `startBarFight` and `challengeVic` start a fight at the bar; a work event choice with `fight` starts one with that opponent; a sale can turn into a street fight (`dealing.ts`). All of them set `GameState.fight`, and `act()` then refuses everything except `{ type: 'fight', move }` (punch, block or run). The fight dialog (`src/ui/fightDialog.ts`) takes over the event pop-up.
  - Winning pays cash, Strength XP and `fightsWon`; an overkill finishing punch can cost karma. Losing costs a share of your cash, the clinic bill and three hours, and leaves you at `fights.wakeHealth`; past bedtime you wake up at home (`wakeAtHome` in `sleep.ts`). Losing a street fight loses your stash too.
  - Below `balance.health.workMin` you can't work a shift or start a fight. Sleep, the diner meal or first aid at Hal's fix it.
- Karma: `itemPrice` in `items.ts` takes up to `balance.karmaPrices` off shop prices for good karma and adds it for bad. Use it, not `item.price`, wherever a price is shown or paid.
- Dealer path (`dealing.ts`, data in `dealing.json`):
  - Nickels in Crooked Alley (`dealing.contact`) sells from `balance.dealing.contactHour`, and refuses players whose karma is above `maxKarma`. You carry at most `carry` units.
  - Spots (Lakeside Bench, Fountain Square, the Bus Plaza phone booth) each have a taste (`bias`) per product. `GameState.market` holds today's multipliers, rolled each morning by `overnightStreet`, which also cools `heat`. A missing multiplier counts as 1.
  - Selling sells the whole stack of one product, adds its heat, costs karma, then rolls for a bust (`heat × bustPerHeat`: a fine, everything confiscated, and a night in jail at `jailHeat`) or a mugging (a street fight).
  - Heat per unit, decay per night and the margins set how much dealing pays. `npm run simulate -- --dealer` makes the bots deal after work and reports dealing income, busts and karma.
- Vic Rentmore (`vic.ts`): `GameState.vic`. He turns up when you buy your first house. On the 1st of each month he may buy each listed house you don't own (`vic.buyChance`); `isListed` hides it for `resaleDays`, then `propertyPrice` sells it at `markup`. Beat him at the bar (Strength `fightLevel`) and he skips buying for a month; `vic.lastFight` is the day you last beat him.
- Street art (`src/ui/town/buildings/street.ts`): the alley, bench, fountain and phone booth. `streetPanel.ts` adds the bar's fight buttons, the alley's shop and each spot's prices to the place panel. The HUD shows 🎒 stash, 🚨 heat and 🤕 only while they matter. A 🎩 on the map marks a house Vic is sitting on.
- HUD and player overview: the HUD stays slim on purpose: date, time, cash, a 👤 button, energy and health bars, the three skill levels, and alerts only while they matter (📬, 🎒, 🚨, 🤕). Under 420px the date shortens to "Jan 1 · Y1" and the newest message is cut to one line. Everything else (XP toward each level, job and next rank, net worth, houses, karma and its price effect, ride, fights, heat and stash, the next goal) is in the overview (`playerPanel.ts`), which shares the goals dialog's sheet. Don't add new always-on HUD chips; put details in the overview.
