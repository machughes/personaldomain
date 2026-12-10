# Landlord Tycoon — Project Plan

> **Paused (Dec 2026).** Development is on hold while Mac works on Stick It Out (`stick-it-out-source/`). The live game at /landlord-tycoon/ stays up as it is. Don't change this project unless Mac asks to resume it.

Dec 8, 2026 · Mac

> Converted from the Google Doc "Landlord Tycoon — Project Plan". Designer answers to the open questions are recorded in `CLAUDE.md`.

## Overview

Landlord Tycoon is a turn-based browser game where the player grows from one duplex into a property empire by managing tenants, money and buildings. Each turn is one in-game month, and nothing happens while the player is away: no idle income, no offline progress.

Core fantasy: you are a small landlord who learns to read people. Tenants have personalities; good ones are worth keeping (even at a discount), bad ones cost money, and nightmare ones have to go.

### Design pillars

- **Turn-based, player-paced.** The world only advances when the player clicks End Month. Every turn presents decisions, not just numbers going up.
- **People over spreadsheets.** Tenants are characters with traits, histories and moods that drive events and negotiations.
- **Meaningful growth.** Each property tier (duplex, condos, small apartment building, mid-rise, mixed-use tower) adds new systems, not just bigger numbers.
- **Data-driven.** All content and balance values live in data files separate from game logic, so tuning never requires code changes.

Platform: desktop and mobile browsers, single-player, saves stored in the browser for v1. No account or server required to play.

## Tech stack and architecture

The game runs entirely in the browser; Node.js is used for the dev server, build and tests, not as a game server in v1.

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript | Typed game state catches bugs in a data-heavy sim |
| Build / dev server | Vite (on Node.js) | Fast reloads, outputs static files for any host |
| UI | Vanilla TS + DOM, or Preact if components grow | Menus and panels, no canvas engine needed |
| Styling | Plain CSS with variables | Simple theming, mobile-friendly layouts |
| Tests | Vitest | Unit-test the simulation without a browser |
| Saves | localStorage + JSON export/import | No server needed for v1 |
| Hosting | Any static host (Netlify, GitHub Pages, Vercel) | Free, no backend |

**Separation of concerns.** Three layers, with dependencies pointing one way only:

1. **Data** (`src/data/`): JSON files describing properties, tenant archetypes, traits, events, services and balance constants. No code.
2. **Engine** (`src/engine/`): pure TypeScript functions that take the current state plus data and return the next state. No DOM access, no randomness except through a seeded RNG passed in.
3. **UI** (`src/ui/`): renders state and turns clicks into actions sent to the engine. Never changes state directly.

The engine never imports the UI, and the UI never mutates state. This keeps the simulation testable and makes a future server or mobile wrapper easy.

### Folder structure

```
landlord-tycoon/
  index.html
  package.json
  vite.config.ts
  src/
    main.ts              # boot, load data, load save, start UI
    data/
      properties.json
      tenantArchetypes.json
      traits.json
      events.json
      services.json
      balance.json
      names.json
    engine/
      state.ts           # GameState types + createNewGame()
      rng.ts             # seeded random number generator
      turn.ts            # endTurn(): runs all phases in order
      actions.ts         # player actions (buy, list, evict, negotiate...)
      tenants.ts         # generation, mood, behavior rolls
      events.ts          # event selection + resolution
      finance.ts         # rent, expenses, loans, taxes
      progression.ts     # unlocks, reputation, tiers
      validate.ts        # schema checks for data + saves
    save/
      storage.ts         # localStorage read/write, slots
      migrate.ts         # save version upgrades
    ui/
      app.ts
      screens/           # one file per screen
      components/
      styles.css
  tests/
    engine/*.test.ts
```

## Core game loop

One turn equals one in-game month, and the player can take as many turns in a row as they like. Time never passes in real-world time; closing the tab and coming back resumes exactly where they left off.

Each turn has two halves.

### Planning phase (player acts, no time passes)

- Review the inbox: tenant requests, complaints, offers, notices.
- Respond to pending decisions (approve a repair, counter a rent request, accept an applicant).
- Take optional actions: buy or sell property, list a vacant unit, screen applicants, set rent, buy services, renovate, take or repay a loan, start an eviction.
- Click End Month. Unresolved required decisions block this button, with a clear list of what is still open.

### Resolution phase (engine runs, in this fixed order)

1. Collect rent; each tenant rolls pay-on-time, late, partial or missed based on traits and mood.
2. Pay expenses: mortgages, property tax, insurance, utilities, services, staff.
3. Apply wear and tear; roll maintenance issues per unit based on condition and tenant traits.
4. Update tenant mood from rent fairness, service level, repair speed and neighbors.
5. Roll random events from events.json, weighted by property, tenant traits and reputation.
6. Process lease timers: renewals coming up, move-outs, eviction progress.
7. Fill vacancies from the applicant pool if the unit is listed.
8. Update reputation, credit score and unlocks.
9. Generate next month's inbox and a monthly report (income, costs, net, notable events).
10. Autosave.

The game ends only by bankruptcy (cash below zero for 3 straight months with no credit) or by the player starting a new game. Optional goal milestones (for example, net worth of $1M, owning a tower) give a sense of progress without ending play.

## Game systems

Eight systems make up the game; tenants and negotiation are the heart of it, and every number below is a starting value in balance.json.

### Properties and progression

Each tier unlocks by net worth and reputation, and adds a new mechanic.

| Tier | Property | Units | Starting price | Unlock | New mechanic |
|---|---|---|---|---|---|
| 1 | Duplex | 2 | Owned at start | Start | Basic rent, repairs, screening |
| 2 | Condo | 1 each | $180k | Net worth $250k | Buying more property, mortgages, HOA fees |
| 3 | Fourplex / small apartment | 4–8 | $600k | Net worth $750k, rep 40 | Property manager hire, shared amenities |
| 4 | Mid-rise apartment | 20–40 | $3M | Net worth $3M, rep 60 | Staff, amenity services, tenant community effects |
| 5 | Mixed-use tower | 60+ plus retail | $15M | Net worth $12M, rep 80 | Commercial tenants, lease negotiations at scale |

Properties have location (affects rent ceiling and applicant quality), condition 0–100 (drops monthly, raised by repairs and renovation) and amenities (laundry, parking, gym, doorman).

### Tenants and personalities

Every tenant is generated from an archetype plus random traits, so no two feel the same.

- **Archetypes** (examples): Quiet Professional, Young Couple, Student Group, Retiree, Struggling Artist, Family with Kids, Party Animal, Litigious Know-it-all, Ghost (pays, never seen).
- **Traits** (0–100 each): reliability (pays on time), cleanliness (wear on unit), noise (neighbor complaints), demandingness (repair requests), loyalty (willingness to renew), temper (how badly conflicts escalate), income stability.
- **Hidden vs revealed.** Traits are hidden at first. Screening services (credit check, references, interview) reveal some before signing; the rest are revealed through behavior over time.
- **Mood** (0–100) changes monthly. Low mood raises late payments, complaints and move-out chance; high mood raises renewals and referrals.
- **Tiers for the player:** Great, Good, Difficult, Nightmare. This label is computed from traits and shown once enough is revealed.
- **Memory.** Each tenant keeps a short log of what the landlord did (fixed heater in 2 days, raised rent 10%, ignored complaint), which feeds mood and negotiation.

### Events

Events are data-defined cards with conditions, weights, choices and outcomes. Examples: burst pipe, noise complaint war between neighbors, tenant loses job, tenant asks to sublet, unauthorized pet, health inspection, neighborhood gentrifies, recession month.

Each event offers 2–4 choices with different costs and effects on cash, mood, reputation and condition, so events are decisions rather than random penalties.

### Services

Services are monthly costs that change outcomes: landscaping, cleaning, 24/7 maintenance line, security, package room, gym, concierge. Each service affects specific traits' impact (for example, the maintenance line reduces mood loss from repairs) and raises the rent ceiling.

### Negotiation

Negotiation happens at lease renewal, when a tenant requests a discount, or when the player wants to keep a good tenant who plans to leave.

- The tenant has a hidden acceptable range based on market rent, loyalty, mood and their income.
- The player makes up to 3 offers: rent amount, lease length, and optional sweeteners (one month free, upgrade, parking spot).
- Each offer gets a response: accept, counter or walk away. Reading the tenant's revealed traits helps the player find the range.
- Lowballing a tenant with high temper lowers mood even if they accept.

### Eviction

Eviction is a multi-month process, not a button. Steps: warning notice, formal notice, filing (legal fee), court date (outcome roll weighted by documentation), removal. During the process rent may stop, the unit may be damaged, and reputation can drop. A cash-for-keys buyout is a faster, costlier alternative.

### Finances

Cash, monthly income and expenses, mortgages with interest, a credit score that limits loan size, property tax, insurance, and property value that changes with condition and neighborhood trends. A monthly report shows income, costs, net and a 12-month trend.

### Reputation

A 0–100 landlord score raised by fair rent, fast repairs and good services, and lowered by evictions, ignored complaints and big rent hikes. Higher reputation improves applicant quality and unlocks higher tiers.

## Fun and game feel

The game is fun when tenants feel like real people with stories and every month has a moment worth telling someone about. Top priorities for v1: tenant story arcs, neighbor interactions and strong writing.

### Memorable tenants

- **Story arcs.** Some tenants carry multi-step arcs defined in arcs.json. Example: a struggling artist falls behind on rent; if the player was lenient, months later they become successful and offer a mural that raises property value.
- **Consequences that come back.** Tenant memory and a global flags list let past choices trigger future events (a tenant you helped refers a great friend; one you burned leaves a bad review).
- **Neighbor interactions.** Tenants in the same building have relationships: feuds, friendships, romances, noise wars, one covering another's rent. Who lives next to whom becomes a placement puzzle.
- **Specific, funny writing.** Event and tenant text should be concrete and characterful ("Unit 3B is keeping a goat. The goat seems happy."). Write the voice into the data files, with several text variants per event so repeats feel fresh.
- **Discoverable traits.** Hidden traits revealed at the right moment reward attention ("Turns out Dave is a licensed plumber" unlocks cheaper repairs in his building).

### Decisions with real tension

- **No obviously right answer.** Every event choice should cost something: money, mood, reputation, condition or time.
- **Moral texture.** Regular dilemmas, like a great tenant losing their job: give them a break (costs cash, earns loyalty and reputation) or enforce the lease.
- **Chosen risk.** Applicants trade off quality and speed: take the cheap unknown now, pay for screening, or leave the unit empty another month.

### Growth that feels exciting

- **Each tier changes how you play.** Tier 1–2 is personal (you know every tenant); tier 3–4 adds staff and delegation; tier 5 is strategic portfolio management.
- **Milestone moments.** Full-screen moments for the first mortgage, first eviction, first building bought, a local newspaper headline about the player.
- **Short-term goals.** One to three active goals at a time ("Fill all units by winter", "Reach reputation 50") with small rewards, so something is always within reach.

### Snappy turns

- **Quiet months take seconds.** If nothing needs a decision, End Month resolves instantly with a short summary.
- **Satisfying monthly summary.** Money in, money out, the month's headline drama, and what's coming next, with a quick count-up animation on net income.
- **Foreshadowing.** The summary teases upcoming tension ("The Hendersons' lease ends in 2 months and they seem unhappy") to pull the player into the next turn.

### Replay value

- **Starting scenarios:** standard duplex, inherited run-down building, tight budget, or rich-but-reputation-zero.
- **Landlord style.** Choices push a hidden style score between community landlord and ruthless slumlord, which unlocks different events, tenants and ending headlines.
- **Randomized cities and tenant pools** from a seed, so each run has different neighborhoods and characters.

### Where this lands in the build

| Feature | Milestone | New data |
|---|---|---|
| Text variants, foreshadowing, quiet-month fast path | 5 (Events) | Variant arrays in events.json |
| Story arcs and consequence flags | 5 (Events) | arcs.json, flags in GameState |
| Neighbor relationships | 4 (Tenants) | relationships in GameState, relationship events |
| Discoverable traits with perks | 4 (Tenants) | Perk fields in traits.json |
| Short-term goals | 6 | goals.json, activeGoals in GameState |
| Milestone moments, landlord style | 7 (Growth) | milestones.json, styleScore in GameState |
| Starting scenarios | After 7 | scenarios.json |

## Data model

The whole game is one serializable GameState object plus read-only config data; the state stores IDs that point into config, never copies of it.

### Game state (saved)

```ts
interface GameState {
  version: number;          // save format version
  seed: number;             // RNG seed
  rngState: number;         // current RNG position
  month: number;            // turns elapsed
  date: { year: number; month: number };
  player: {
    name: string;
    cash: number;
    creditScore: number;
    reputation: number;
    loans: Loan[];
    unlockedTiers: number[];
  };
  properties: Property[];
  tenants: Record<string, Tenant>;   // keyed by tenant id
  applicants: Applicant[];
  inbox: InboxItem[];                // pending decisions
  activeEvents: ActiveEvent[];
  evictions: EvictionCase[];
  history: MonthlyReport[];          // last 24 months
  stats: { totalEarned: number; evictions: number; renewals: number };
}

interface Property {
  id: string;
  typeId: string;              // -> properties.json
  name: string;
  location: string;
  condition: number;           // 0-100
  purchasePrice: number;
  currentValue: number;
  services: string[];          // -> services.json ids
  units: Unit[];
}

interface Unit {
  id: string;
  label: string;              // "Unit A"
  bedrooms: number;
  condition: number;
  rent: number;
  tenantId: string | null;
  listed: boolean;
  leaseEndsMonth: number | null;
}

interface Tenant {
  id: string;
  name: string;
  archetypeId: string;        // -> tenantArchetypes.json
  traits: Record<TraitId, number>;    // 0-100
  revealedTraits: TraitId[];
  mood: number;
  income: number;
  monthsLate: number;
  memory: TenantMemory[];     // last ~10 notable interactions
  moveInMonth: number;
}
```

### Config data (not saved, shipped with the game)

| File | Contents |
|---|---|
| properties.json | Property types: tier, unit range, base price, base rent per bedroom, upkeep, unlock rules |
| tenantArchetypes.json | Archetypes: trait ranges, income range, spawn weight by location and tier, flavor text |
| traits.json | Trait definitions, display names, which systems each trait affects |
| events.json | Event cards: conditions, weight, text, choices, effects |
| services.json | Services: monthly cost, effects, rent ceiling bonus, required tier |
| balance.json | Global tuning: starting cash, interest rates, mood weights, decay rates, eviction costs |
| names.json | First and last name pools for tenant generation |

### Example event entry

```json
{
  "id": "burst_pipe",
  "title": "Burst pipe in {unit}",
  "weight": 4,
  "conditions": { "minPropertyAge": 0, "maxCondition": 60 },
  "text": "{tenant} calls at 2am. Water is everywhere.",
  "choices": [
    { "label": "Emergency plumber tonight", "effects": { "cash": -900, "mood": 10 } },
    { "label": "Regular plumber tomorrow", "effects": { "cash": -350, "mood": -10, "condition": -5 } },
    { "label": "Tell them to use a bucket", "effects": { "cash": 0, "mood": -30, "reputation": -3, "condition": -15 } }
  ]
}
```

Effects use a small fixed vocabulary (`cash`, `mood`, `reputation`, `condition`, `revealTrait`, `startEviction`, `tenantLeaves`) that one engine function interprets. New events are added by editing JSON only.

## Save system

Saves go to the browser's localStorage as JSON, with an export/import file as backup; no server is needed for v1.

- **Slots:** 3 manual save slots plus 1 autosave slot. Each slot stores the GameState plus a small header (player name, month, net worth, saved-at time) for the load screen.
- **Autosave:** after every End Month resolution and before closing the tab (beforeunload).
- **Export / import:** download the save as a .json file; import validates it before loading. This lets players move saves between devices and protects against cleared browser data.
- **Versioning:** every save has a version number. migrate.ts holds one function per version step, so old saves upgrade instead of breaking.
- **Validation:** loaded saves are checked against the schema; a corrupt save shows an error and never overwrites a good slot.
- **Determinism:** the RNG seed and position are saved, so reloading cannot be used to re-roll an event.
- **Size:** keep history to the last 24 months so saves stay well under localStorage's ~5 MB limit.
- **Errors:** wrap every storage read and write in try/catch; if storage is unavailable (private mode), warn the player and offer export instead.

Later (v2): a small Node.js + Express (or Fastify) API with a database (SQLite or Postgres) and accounts, storing the same JSON object for cross-device cloud saves. The engine does not change; only storage.ts gains a cloud backend.

## UI screens

The UI is a dashboard with a persistent top bar and a few main screens; it must work at phone width (360px) as well as desktop.

| Screen | Purpose | Key elements |
|---|---|---|
| Title | Start or continue | New Game, Continue, Load, Import Save, Settings |
| Top bar (always visible) | Status at a glance | Month/year, cash, monthly net, reputation, End Month button |
| Dashboard | Home base | Inbox count, this month's to-dos, last month's report summary |
| Inbox | Decisions | Event cards with choices, tenant requests, required items flagged |
| Portfolio | All properties | Property cards: units filled, condition, monthly net |
| Property detail | One building | Unit grid, services, renovate, sell |
| Unit / tenant detail | One person | Portrait/initials, archetype, revealed traits, mood bar, memory log, actions (raise rent, negotiate, warn, evict) |
| Applicants | Fill vacancies | Applicant cards, screening options and costs, accept/reject |
| Market | Grow | Properties for sale with price, units, location, unlock status |
| Negotiation | Dialogue | Tenant's message, offer sliders (rent, lease length, sweeteners), response |
| Finances | Money | Monthly report, 12-month chart, loans, credit score |
| Settings / Saves | Housekeeping | Save slots, export/import, reset |

The End Month button shows a count of unresolved required items and opens the Inbox if any remain.

## Milestones and build order

Build in seven milestones, each ending in something playable; do not start a milestone until the previous one's done-when check passes.

1. **Foundation.** Vite + TypeScript project, folder structure, seeded RNG, GameState types, data loading with validation, test setup.
   - Done when: `npm run dev` shows a blank app that loads all JSON files, and `npm test` passes.
2. **Duplex MVP.** New game with one duplex and two generated tenants, End Month with rent and expenses, dashboard and top bar, monthly report.
   - Done when: you can play 24 months and watch cash change correctly.
3. **Saving.** Autosave, 3 slots, load screen, export/import, version field and migration stub.
   - Done when: refresh mid-game resumes the same month with the same next roll.
4. **Tenants come alive.** Traits, hidden/revealed, mood, memory, late payments, repair requests, vacancies, applicants and screening, tenant detail screen.
   - Done when: two playthroughs feel different because of who moved in.
5. **Events and decisions.** Event engine driven by events.json, inbox with choices, 15–20 starter events, End Month blocked by required items.
   - Done when: every month presents at least one real choice.
6. **Negotiation, eviction, services.** Negotiation screen and logic, multi-month eviction and cash-for-keys, services with effects, reputation.
   - Done when: keeping a great tenant through negotiation and removing a nightmare one both work end to end.
7. **Growth.** Market screen, mortgages and credit, tiers 2–5 with their mechanics, unlocks, goal milestones, bankruptcy.
   - Done when: a player can go from duplex to tower in roughly 10–20 hours of play.

After milestone 7: balancing pass, polish (animations, sound toggle, onboarding tips), then deploy to a static host.

## Testing, balancing and roadmap

Because the engine is pure functions with a seeded RNG, most testing happens without a browser.

- **Unit tests** for rent collection, mood changes, event effects, negotiation responses, eviction steps and save migration.
- **Determinism test:** same seed plus same actions produces an identical state after 50 turns.
- **Data validation:** a script (`npm run validate-data`) checks every JSON file for missing fields, bad references and out-of-range values.
- **Simulation script:** `npm run simulate` plays 1,000 games with a simple bot strategy and reports median months to each tier, bankruptcy rate and average cash curve. Use it to tune balance.json.
- **Balance targets** (starting point): fewer than 10% of bot games go bankrupt in the first 24 months; tier 2 reached around month 18–30; tier 5 around month 150–250.

Future ideas (not v1): cloud saves with accounts, achievements, leaderboards, seasonal market cycles, property managers with their own personalities, tenant-to-tenant relationships, a story campaign, mobile app wrapper.

## Instructions for Claude Code

Paste this section with the plan when starting each Claude Code session.

- Build one milestone at a time, in order. Stop at the end of each milestone, summarize what was built, and wait for approval before continuing.
- Keep the engine pure: no DOM, no `Math.random()`, no direct localStorage access inside `src/engine/`. All randomness goes through rng.ts.
- Put every tunable number and all content text in `src/data/*.json`. If a number appears in engine code, it should be a named constant from balance.json.
- The UI may only change state by calling engine actions; it never edits GameState directly.
- Write tests alongside engine code; `npm test` must pass before a milestone is called done.
- Use TypeScript strict mode. Keep files under about 300 lines; split by system.
- Gameplay is turn-based only. Do not add real-time timers, offline earnings or idle mechanics.
- When the plan is unclear or a design choice would change gameplay, ask rather than guess.
- Provide `npm run dev`, `npm run build`, `npm test`, `npm run validate-data` and `npm run simulate` scripts.

## Open questions for the designer

- [x] Art style: text and icons only, simple illustrated portraits, or pixel art? → see CLAUDE.md
- [x] Setting: one fictional city with neighborhoods, or several cities? → see CLAUDE.md
- [x] Tone: grounded and realistic, or comedic with exaggerated tenants? → see CLAUDE.md
- [x] Should there be a difficulty setting (starting cash, event harshness)? → see CLAUDE.md

## Design changes

### December 2026: seasons, a living house, and a faster first condo

These changes, agreed after Milestone 2, take precedence over earlier sections where they conflict.

- **Turns are seasons.** One turn is one season, and a year is 4 turns: Spring, Summer, Fall, Winter (`seasons.json`). Anything this plan counts in months (leases, mortgage terms, balance targets) is counted in seasons. A 30-year mortgage is 120 seasons.
- **Regular costs are maintenance only.** Each season, the player pays the mortgage and a maintenance amount per unit. Insurance is removed. For a condo, maintenance stands in for the HOA fee.
- **Property tax is yearly.** It is billed at the end of Winter as an annual rate on each property's value. The "Coming up" list warns about it from Fall, and the dashboard's tax jar shows the bill against the player's cash. If paying it takes cash below $0, a late fee of 10% of the bill is added. It is not game over; bankruptcy stays in Milestone 7.
- **Values appreciate yearly** at the end of Winter, at a rate set in `balance.json`.
- **Buying a condo is pulled forward from Milestone 7.** Condos unlock at $110k net worth, about 2–3 in-game years (seasons 8–12). Unlocking shows a banner and lists one condo in a random neighborhood. The player buys it with a 10% down payment and a mortgage for the rest. It comes with one tenant. A new listing appears each Spring. Tiers above the condo are unchanged until Milestone 7.
- **Art style:** each property is drawn as a simple animated 2D scene in inline SVG. It changes with the season, and each tenant appears as a person in a window. It still uses no image files or libraries.
- **Future direction (not scheduled):** maintenance jobs become small mini-games, such as fixing plumbing or changing a light bulb. Later, the player can hire employees to take those jobs over, and the mini-games turn into something else, to be designed then.

### December 2026: choose your start, pick your tenants, late rent

This round pulls part of Milestone 4 (applicants, vacancies, late rent) and a simple eviction (the full multi-season version stays in Milestone 6) forward.

- **Choose your first property.** A new game offers three fixed duplexes (`balance.startOptions`):
  - The Starter Duplex in Eastgate: steady and forgiving.
  - The Student Duplex in College Flats: the most rent and the most missed payments.
  - The Family Duplex in Cedar Heights: the biggest mortgage and tax bill.
- **Move-in day.** The chosen duplex starts empty. For each unit the player picks a rent level and accepts one of 3 applicants. The first season starts once every unit is filled.
- **Applicants.** Each card shows:
  - Name, gender and age.
  - Job and income per season, and the rent as a share of their income.
  - One line of history (honest most of the time) and a quirk.

  Rent above half their income can't be accepted. Gender and age are shown to the player but never used by any game rule; behavior comes from hidden traits.
- **Set your own rent.** Low (90%), Market or High (115%), changeable only while a unit is empty. Higher rent means fewer applicants who can afford it, and a higher chance of missed payments from those who can.
- **Rent can be missed.** Each season, each tenant rolls to pay, based on reliability, rent as a share of income, and occasional rough seasons (low income stability). Missed rent becomes debt that a paying tenant may later clear in one go.
- **Wait or evict.** A tenant who owes shows a red card and an IOU in their window. Waiting is the default. Evicting costs a legal fee and reputation, and the debt is lost. A new tenant moves in the next season, so the unit earns nothing for one season.
- **Empty units** still cost maintenance and mortgage, and get a fresh set of 3 applicants every season. A bought condo also starts empty, with applicants.
