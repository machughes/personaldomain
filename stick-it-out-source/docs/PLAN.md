# Stick It Out — Project Plan

Dec 10, 2026 · Mac

A stick-figure life RPG for the browser. You start broke in a small town, take odd jobs, train your stats, choose an honest or shady career, buy property on the side, and work up to yachts and race weekends abroad. The research behind this design is in `RESEARCH.md`.

Stick It Out is an original game in the same genre as Stick RPG: its own town, characters, art and writing.

## Premise
You step off a bus in the fictional town of **Brickton** with $50, a backpack, and a rented room the size of a closet. What happens next is up to you.

## Core loop
1. **Spend the day:** walk to a place, do something there (work, train, drink, buy, sell), and watch the clock and your energy drop.
2. **Sleep:** energy refills, items at home train you, and a new day starts.
3. **Grow:** stats unlock better jobs, money buys things that make you faster and stronger, and life gets easier.

## Stats
| Stat | What it does | How it rises |
|---|---|---|
| **Strength** | Fights, bouncer and labor jobs | Gym (paid), winning fights, weight bench at home |
| **Smarts** | Office ladder, freelance coding, the car | Library study (free, slow), college class (paid, fast), bookshelf at home |
| **Charm** | Bartending, tips, promotions, sales prices | Drinks and nights out at the bar, mirror and wardrobe at home |
| **Karma** (−100 to +100) | Unlocks some jobs and events, locks others | Working, helping people; crime and dealing lower it |
| **Energy** | Each action spends some | Refills when you sleep; coffee gives a boost |
| **Health** | How long you last in a fight | Rest, the diner, the hospital |

Strength, Smarts and Charm are **skill levels earned through experience**:
- Training and some work events give XP, not levels.
- When a skill's XP bar fills, it goes up a level.
- Each level needs more XP than the last: 20 × level^1.2 (`balance.skills`), so level 2 takes 20 XP, level 10 about 300 and level 27 about 1,000.
- What you earn grows too, so higher levels take a few more sessions, not dozens more:
  - **Training tiers:** each training place has four tiers, each unlocked by your level and costing more for more XP:

    | Place | Tier 1 | Tier 2 | Tier 3 (level 8) | Tier 4 (level 15) |
    |---|---|---|---|---|
    | Gym | weights, 10 XP | trainer, 25 XP | boxing coach, 60 XP | pro athlete, 150 XP |
    | Library | study, 10 XP | night class, 25 XP | college course, 60 XP | university seminar, 150 XP |
    | Bar | a round, 8 XP | karaoke, 20 XP | host trivia, 60 XP | stand-up set, 150 XP |

  - **On-the-job XP:** every shift trains the job's skills, more at higher ranks (a Dishwasher gets 5 Strength XP; an Executive gets 70 Smarts and 50 Charm XP).
  - **Home gear** trains you each night you go to bed at home, with better gear giving more (8, 20 or 45 XP).
- Stats have no hard cap. Each job rank and item says which skill levels it needs.

## Time
- A day runs from 6am to 2am. Actions cost hours and energy, walking costs minutes per tile, and going to sleep ends the day. Staying out until 2am sends you home exhausted.
- **Time never moves on its own:** there is no wall clock and no idle timer.
- **Calendar:** 12 months of 10 days each, so a year is 120 days. Room rent is due on the first morning of each month, and property rent piles up each month.

## Town and movement
- A **top-down tile map** drawn on a canvas, with simple flat shapes and a stick-figure walk cycle.
- **Controls:**
  - Arrow keys or WASD.
  - An on-screen D-pad on phones.
  - Tap a building to walk there.
- Stepping into a door opens that building's **action panel** (HTML).
- **Places:** home, gym, college and library, diner, bar, café, corner store, bank, realty office, electronics shop, bike shop, a back-alley contact, and the bus station.
- **Getting around:**
  - Walking is slowest.
  - **Sprinting** is faster but costs energy.
  - From the bike shop: **skateboard → bike → electric scooter**, each cutting travel time.
  - A **car** comes later and needs Smarts to pass the test.
- **Coffee** at the café: walk faster and get some energy back for the rest of the day.

## Jobs and careers
- Each career is a **ladder of ranks**. Each rank needs certain stats and pays more.
- **A shift fast-forwards the clock**, then shows your paycheck.
- **Work events** pop up at random: a raise, a big tip, a promotion offer, getting written up, a coworker's drama. They are short and funny, often with a choice.

**Careers to start with:**

| Career | Needs | Notes |
|---|---|---|
| Diner cook | Nothing | The first odd job |
| Bartender | Charm | Tips scale with Charm |
| Office ladder | Smarts and Charm | Intern up to executive |
| Bouncer | Strength | Night shifts; fights may break out |
| Freelance gigs (side gig) | Smarts plus a laptop | Evenings from home, on top of a day job; bigger gigs need a workstation |
| Dealer (shady) | Nerve, not stats | See below |

**The dealer path:**
- Buy from the alley contact.
- Sell in different neighborhoods (and later other towns) at different prices.
- Each deal raises police heat and lowers karma. Too much heat gets you busted: a fine, confiscated product, or a night in jail.
- Tone: cartoonish, with invented product names and nothing instructional.

## Home
- Upgrade your room, then move to better apartments.
- Home items:
  - **Better bed:** more energy from sleep.
  - **Computer:** unlocks freelance work, online classes and a crypto-style gamble. A better computer opens more.
  - **Weight bench or treadmill:** +Strength each sleep.
  - **Bookshelf:** +Smarts each sleep.
  - **Mirror and wardrobe:** +Charm each sleep.

## Properties (kept simple on purpose)
- As your money grows, some buildings around town show a **For Sale** sign. The realty office lists them too.
- Each property has a price, a monthly rent, and a **mailbox**.
- **Rent piles up in the mailbox every month, with no cap.** Walk over and collect it whenever you like.
- **Renovate** once to raise the rent.
- Later, hire a **property manager**: rent goes straight to your bank account, minus their cut. This removes the walking grind.
- No tenants, evictions or tax rules. That is what Landlord Tycoon was for.
- *To workshop:* whether a mailbox should ever fill up, and whether some properties suit certain careers (such as a bar you own).

## Fights
- **Where:** bar fights, bouncer shifts, and deals that go wrong.
- **How:** a short turn-based exchange: **punch, block or run**. Strength sets damage and Health sets how long you last. Luck plays a small part.
- **Win:** cash and +Strength.
- **Lose:** money, a hospital bill and a lost evening.
- A rare knockout too far costs karma.

## Long-term goals
- A **goals list** to chase: first job, first $1,000, first property, a vehicle, executive rank, a car, a yacht.
- **Travel:** bus (and later plane or yacht) to other cities for extravagant events, such as the **Riviera Grand Prix** (fictional) or a casino weekend. Dealers find new markets there.
- No time limit. Endings are open to discuss later.

## Look and feel
- Stick figures and simple flat shapes, with a small walk animation. No image files are needed.
- The town is drawn on a canvas; menus and panels are HTML. Everything works at 360px wide.
- A dry, silly voice in all the writing.
- Respect reduced-motion settings.

## Milestones
Build one at a time, stop after each, and wait for approval.

1. **Foundation:** game state, clock and energy, stats, the action system (actions return `{ok, state} | {ok:false, error}`), seeded RNG, JSON data and its validator, tests.
2. **Walkable town:** tile map, movement (keys, D-pad, tap-to-walk), buildings and doors, home and sleep, HUD (money, time, energy, stats).
3. **Jobs and training:** gym, library, college, diner and bar shifts, paychecks, promotions, work events, plus `npm run simulate`, a bot for balancing.
4. **Saving:** localStorage with a save version number.
5. **Shops and upgrades:** café coffee, bike shop vehicles, home items, the computer and its income.
6. **Properties:** For Sale buildings, mailbox rent, renovation, property manager.
6.5. **Feel and goals** (added after the Dec 10 playtest review, in two parts, both done):
   - Part 1: the new town art, visible rewards, panel layout, and the playtest bug fixes.
   - Part 2: a goals ledger, shift start windows instead of random lateness, performance pay for stats above a rank's needs, and a bigger, sharper event pool.
7. **Fights, karma and the dealer path:** fights, karma effects, neighborhood prices, heat.
8. **Endgame:** car, yacht, travel to other cities, the race event, the goals list.

## Design changes
- **Dec 10, 2026: shorter calendar.** Mac asked for faster-moving time. Months are now 10 days, 12 to a year (120 days), instead of 30-day months; a brief 4 × 28-day season version was dropped the same day. Rent (yours and your properties') settles monthly. Month names and length live in `balance.json` (`calendar`); room rent is $50 a month.
- **Dec 10, 2026: Milestone 1 text prototype.** Until the town is walkable, the page shows a button-per-activity prototype so the day loop can be tried. Milestone 2 replaced it.
- **Dec 10, 2026: Milestone 2 town.**
  - Brickton is a 32 × 22 tile map in `town.json`, with 12 buildings. The café, bank, store, realty, electronics shop and bike shop show "SOON" until their milestones.
  - You start at the bus station.
  - Walking costs 2 minutes a tile. Sprinting costs 1 minute and 1 energy a tile.
  - Activities only work at the place's door, and you can only sleep at home.
  - If 2am arrives while you're out, you pass out: you wake up at home, groggy, minus up to $20.
- **Dec 10, 2026: Milestone 3 jobs.**
  - **Jobs:** one job at a time. You apply at the building and work **one shift per day**, which keeps evenings for training and stops money running away.
  - **Careers:**
    - Diner: Dishwasher to Diner Manager.
    - Bar: Barback to Head Bartender, with tips that grow with Charm.
    - Bar door: Doorman to Head of Security.
    - Cubeworks Inc., a new office building in the southeast: Intern to Executive.
  - **Odd jobs:** the dish-washing odd job became the diner's first rank.
  - **Promotions:** take a number of shifts plus the next rank's stats. The boss tells you once which stat you're missing.
  - **Work events:** a 30% chance after a shift. Some just happen (tips, raises, a write-up); others ask you to choose.
  - **Warnings:** 3 gets you fired, and 6 clean shifts wipe one away.
  - **Paid training:** trainer, night class and karaoke raise a stat by 2 for $20–35.
  - **Simulate results** (a bot working daily and training every evening): top of the diner, bar and door ladders in about 25–30 days, and Executive in about 60 days. Money builds to $15k–28k a year, since there's nothing to spend it on until Milestone 5. Firings 2–4%.
- **Dec 10, 2026: skills level up through XP.**
  - Mac asked that training never raise a stat directly. Activities and events now give XP, and enough XP raises the skill one level.
  - Mac then pointed out that rising level costs with flat XP gains would make progress stall. So XP earned now grows through training tiers and on-the-job XP (see Stats).
  - The level curve changed from compounding (+25% per level, which needed over 4,000 XP for one level by level 27) to steady growth: 20 × level^1.2.
  - Promotions check real skill levels. For example, Line Cook needs Smarts 3, Shift Manager needs Smarts 8 and Charm 6, and Executive needs Smarts 22 and Charm 16.
  - Simulate results for a bot that works daily and trains every evening:

    | Top rank | Median day |
    |---|---|
    | Diner Manager | 45 |
    | Head Bartender | 43 |
    | Head of Security | 60 |
    | Executive | 93 |

    Skills keep rising in year two: an office bot goes from Smarts 24 to 32 between day 120 and day 240.
- **Dec 10, 2026: saving (Milestone 4).**
  - The game saves itself in the browser (localStorage) after every action and every step, so there's no Save button to forget.
  - The title screen shows the saved day, cash and job, with Continue and Start a new game. Starting over asks first.
  - Each save carries a format tag and a version number (`SAVE_VERSION` in `types.ts`). Loading checks every field against the game data; saves from older versions go through `MIGRATIONS` in `save.ts`, and saves from newer versions are refused with a clear message.
  - The random number state is saved too, so reloading can't reroll a work event or tips.
  - A save that can't be loaded is kept under a second key rather than overwritten, in case it can be repaired.
- **Dec 10, 2026: shops and upgrades (Milestone 5).**
  - Four places opened: Grind House Café, Spoke & Deck (vehicles), Volt Box Electronics (computers) and Hal's Home Goods (the old corner store, now selling furniture and home gear; a corner store can come back later with the dealer path).
  - Every item fills one **slot** (vehicle, bed, strength, smarts, charm, computer). Buying a better item replaces the old one, and owning a better item counts as owning the lesser ones. Items live in `items.json`.
  - **Vehicles:** skateboard ($120, 1.75 min a tile), bike ($450, 1) and electric scooter ($1,400, 0.75, needs Smarts 6). You ride automatically and riding costs no energy. Movement minutes can now be fractions (in quarters), and the clock shows whole minutes.
  - **Coffee:** drip coffee, a latte (a little Charm XP) or coffee with the paper (a little Smarts XP). Each restores some energy; any coffee makes walking 25% faster until bedtime. Two cups a day at most.
  - **Beds:** a foam mattress (+15 max energy) and a proper bed frame (+35).
  - **Home gear** trains a skill each night you go to bed at home (not when you pass out): 8 XP for the cheap tier ($100–140), 20 for the middle ($500–600) and 45 for the top ($1,900–2,200, needs level 10).
  - **Computers:** a used laptop ($350) unlocks freelance gigs (first as a career, changed the same day to an evening side gig; see below), online classes and a $50 BeanCoin gamble. A workstation ($1,500) unlocks the bigger gigs, a coding bootcamp module and a $500 MoonBean gamble. The gambles lose a little on average (about 2.5% and 1%).
  - Saves moved to version 2; version 1 saves upgrade with nothing owned.
  - Simulate (100 games, bots now shop, with the slower walking and longer shifts below): Diner Manager day 48, Head Bartender 45, Head of Security 59, Executive 98. Every bot buys a bike by mid-year.
  - Not in this milestone: moving to a bigger apartment (left for the realty office in Milestone 6).
- **Dec 10, 2026: slower walking, longer shifts.** Mac found sprinting didn't feel different and time never felt tight.
  - Walking now costs 3 game minutes a tile (was 2) and looks slower on screen. Sprinting is the old walking pace, 2 minutes a tile, for 1 energy a tile. On screen a step takes 75ms per game minute, so a sprint is visibly 1.5× faster.
  - Shifts are a full working day: 8 hours at the diner, bar and door, 9 at the office, 7 freelancing from home (was 4–8). Energy per shift rose a little (40–50).
- **Dec 10, 2026: freelancing is an evening side gig; hiring and promotions get a pop-up.**
  - Mac asked for freelance coding to be a side gig rather than a career. It's now four gig activities at home: fix a website bug ($25, Smarts 5), build a small app ($45, Smarts 10), a big client project ($80, Smarts 15 and Charm 5, workstation) and a late-night consulting call ($120, Smarts 20 and Charm 9, workstation). Each pays cash and Smarts XP (plus some Charm at the top).
  - Gigs open at 6pm (`balance.gigs.startHour`) and you can do one a night, so they stack with a day job instead of replacing it. Simulate bots that build Smarts earn about $2,000–5,000 a year from gigs on top of their pay.
  - Getting hired or promoted now shows a congratulations pop-up with confetti: the new title, the pay, and what the next rank needs. The game waits until you press the button.
- **Dec 10, 2026: day and night.** Mac asked for a visible passage of time.
  - The town's light follows the clock: an amber dawn, plain daylight from about 10am to 3pm, a golden late afternoon, a reddish sunset around 7pm, and dark blue night after 8:30pm, darkest by 2am. The HUD clock shows 🌅, ☀️, 🌇 or 🌙.
  - Street lamps stand along the roads. They switch on at dusk, light up circles of road at night, and switch off by 7am.
  - Ending the day (sleeping or passing out) fades the whole screen to night, shows the new date, and fades back to morning. Input waits until it's done.
  - Mac considered spreading the buildings farther apart, then decided the current map is fine as long as walking speed on screen feels right. The map is unchanged; on-screen pacing comes from the game minutes a tile costs (75ms per minute).
- **Dec 10, 2026: properties (Milestone 6).**
  - Six houses were added on free lots, with no change to the roads or other buildings: 9 and 7 Brick Row (below the bar and the store), 3 Pond Lane (by the pond), 18 Elm Street (next to the bike shop), and 25 and 30 Fourth Avenue (below the realty office). Each is a place with a door, like any building. Data: `properties.json`.
  - A house goes on the market (a FOR SALE sign on the map) once your cash has ever reached its listing level ($1,000 up to $7,000). It stays listed after that. `GameState.peakCash` tracks the highest cash so far.
  - Buy at the house's door or at Keys & Co. Realty, which lists every house. Prices run from $1,800 to $11,000 and rent from $110 to $690 a month; each pays for itself in about 16 months.
  - Rent goes into the house's mailbox on the 1st of each month, with no cap. Walk to the door to collect it. A 🔑 marks your houses on the map, and 📬 shows when rent is waiting.
  - **Renovate** each house once (about 30% of its price) for about 35% more rent.
  - **Property manager:** Marge, hired at the realty office for $750 once you own a house. From then on rent comes straight to you minus her 15% cut, and you never walk to a mailbox again.
  - Simulate (60 games, two years, bots buy houses whenever they can spare the cash): the first house comes around day 70–100, the second around day 90–110, and all six by day 165–220. Every bot hires the manager.
  - Not in this milestone: moving out of your rented room. Owned houses can't be lived in yet.
- **Dec 10, 2026: playtest review.** Four reviews ran side by side: a first-time player on desktop and phone, bots playing 14 strategies for three in-game years, a visual redesign, and genre research. Main findings:
  - The first five days hook well. After that the wins are silent (the log was below the fold) and there are no goals.
  - From about day 120 the bots repeat yesterday's routine most days. The last new unlock lands at day 176–261.
  - Training past what your next rank needs buys nothing. Office pay is about twice any other career's. Every house pays back in the same ~16 months.
  - Mac approved a Feel and goals milestone (6.5) before Milestone 7. Moving into a house you own is left for Milestone 8's apartments.
- **Dec 10, 2026: Feel and goals, part 1 (Milestone 6.5).**
  - **Town art:**
    - Every place has its own building: the library has columns, the gym a dumbbell on the roof, the bank a dome, the bar pink neon, the office a helipad, and so on. Houses have varied roofs and number plaques.
    - Roads have sidewalks and crosswalks.
    - Windows and neon light up at night.
    - Cars drive (and stop for you), people walk the sidewalks, and ducks swim on the pond. With reduced motion, nothing moves.
    - Tapping shows the route, and door mats near you glow.
    - All of this is cosmetic. Background-only frames run at about 30fps.
  - **Visible rewards:**
    - "+$40", "+10 📚" and "⬆ Smarts 3!" float up from the figure, and the HUD chip that changed flashes. The HUD shows XP numbers next to each level.
    - A level-up note says what the new level unlocked (activities, items, job ranks).
    - The newest message shows right under the HUD.
  - **Panels:**
    - On wide screens (1000px and up), the place panel and the log sit in a column beside the map instead of over it.
    - On narrower screens, the panel can fold down to its title so the map shows.
    - "Go to sleep" comes first at home.
    - Locked activities wait under a "🔒 N more for later" fold.
  - **Requirements:** every requirement you still lack is listed at once, as current/target, e.g. "Smarts 6/8 · Charm 3/6 · the laptop". This applies to buttons, blocker messages, the job box and the boss's nudge.
  - **Fixes:**
    - Passing out no longer also says you crawled into bed.
    - A work event that adds promotion progress now says so.
    - Coffee says it doesn't speed up your ride.
  - **Gigs** open as soon as today's shift is done, or at 6pm, so evenings no longer start with two naps.
  - **Crypto** is limited to one bet of each kind a day (`oncePerDay` on an activity, tracked in `GameState.doneToday` and reset each morning). Saves moved to version 4.
- **Dec 10, 2026: Feel and goals, part 2 (Milestone 6.5).**
  - **Shift start times** replace the random "late" write-up, so being late is now something the player controls.

    | Job | On time | Day shape |
    |---|---|---|
    | Diner | 6–8am | Morning shift |
    | Office | 8–10am | Morning shift |
    | Bar | 4–6pm | Night job |
    | Door | 5–6pm | Night job |

    - Before the start hour you can't clock in, but a "Wait until…" button skips ahead.
    - After the late hour the shift still counts, but it's a warning and resets the clean-shift streak.
    - Night jobs free up the day for training.
  - **Performance pay:**
    - Each stat level above what your rank requires adds 1% to your pay, up to +60% (`balance.jobs.performancePerLevel` and `performanceCap`).
    - Training past the next rank now pays off.
    - The job box shows the bonus and the start times.
  - **Goals ledger** (`goals.json`, `goals.ts`):
    - 19 goals, from "Get a job" to "Net worth $100,000", each with a small reward (cash or skill XP).
    - Any goal counts as soon as it's met, checked after every action. The HUD chip shows the next one with its progress.
    - The goals dialog shows the next three, keeps the rest as "❓ N more to discover", and lists the ones already done.
    - Finishing a goal shows a note with its reward and the next goal.
    - Saves moved to version 5; goals an old save already meets are paid after its next action.
  - **Work events:** 11 → 29.
    - Choices can carry a **skill check** (`requires`): locked with "🔒 needs Charm 1/6" until you have it, marked ✓ once you do. Every event keeps at least one choice anyone can pick.
    - Old choices that were never worth picking now have a real upside (energy back, karma) or a downside (a warning).
    - New events for each career: a food critic, a dine-and-dash, the health inspector, a bachelor party, a signature cocktail, fake IDs, the weatherman, a pool-table brawl, Kevin stealing credit, a spreadsheet crash, the layoff list and trust falls. Anywhere: a mentor, moving a couch, a motivational speaker, catering leftovers, a found twenty, a rough day.
  - **Simulate** (30 games, two years; the bot now keeps to start times, waits when early, saves energy for its shift and takes skill checks it can pass):
    - No firings in any career.
    - Ranks: Diner Manager day 47, Executive day 115, Head Bartender and Head of Security about day 95 (they were 45–60). Night workers have less spare energy for training.
    - Gig income is about $10,000 a year for diner and office bots. Gigs now open right after a day shift. Simulate's gig line used to print the whole run's total as "a year"; it now divides by the years played.
- **Dec 10, 2026: fights, karma and the dealer path (Milestone 7).** Mac chose one PR for the whole milestone, Vic Rentmore as a full rival, and the losing rules as planned.
  - **Fights** (`fights.json`, `fights.ts`, `fightEnd.ts`):
    - Pick a fight at The Rusty Spoon (−2 karma). You get a regular about your size, from Darts Dave up to The Accountant.
    - Each round you punch, block or run. Punches scale with Strength and have some luck. A block takes 35% of their hit and may counter. Running works more often the stronger you are than them.
    - Win: their cash, Strength XP and a win on your record. A huge finishing punch sometimes costs karma ("too far").
    - Lose: they take 15% of your cash (up to $80), the clinic bills you $90, three hours pass and you wake at Health 25. Past bedtime you wake up at home the next morning.
    - Below Health 30 you can't work a shift or pick a fight. Sleep, the diner meal (+15) or a new first-aid kit at Hal's ($25, +40) fixes it.
    - Bouncer events: walking out the guy who's "on the list" and diving into the pool-cue brawl now start real fights.
  - **Karma:** shop prices are up to 10% cheaper at +100 karma and up to 10% dearer at −100. Nickels won't deal to anyone above +40.
  - **Dealer path** (`dealing.json`, `dealing.ts`), cartoon-style:
    - Nickels in Crooked Alley (new, bottom right) sells from 6pm: Giggle Beans ($20), Moon Taffy ($60) and Zoom Gum ($150). You carry 10.
    - Sell at Lakeside Bench, Fountain Square or the Bus Plaza phone booth. Each spot likes some products more, and each morning every price moves up to ±25%. The spot panel shows today's prices with 🔥 and 🧊.
    - Selling sells the whole stack. Each sale costs 2 karma and adds heat (2, 5 or 10 per unit). Heat cools by 6 a night.
    - Every sale risks a bust (0.4% per point of heat): a fine of $50 + $4 per heat, the stash confiscated, and a night in jail at 60+ heat. About 1 sale in 14 turns into a mugging, a street fight that takes your stash if you lose.
    - The first version paid about $70,000 a year in simulate, far more than any job. Smaller margins (about $6 profit per point of heat) and slower cooling bring a nightly dealer to about $4,000–25,000 a year (busts 3–11 times in two years), depending on how much evening the day job leaves. Karma ends between −15 and −70.
  - **Vic Rentmore** (`vic.ts`):
    - He shows up when you buy your first house.
    - On the 1st of each month he has a 15% chance to buy each listed house you don't own. A 🎩 marks it, it's off the market for 20 days, then he sells it at +20% ("VIC +20%" on the sign).
    - Challenge him at the bar at Strength 12. Beat him ($250, big Strength XP) and he skips the next month's buying; you can rematch him 10 days later.
  - **Goals:** "Win a bar fight", "Win 10 fights" and "Knock out Vic Rentmore" (22 goals in all).
  - **Map:** four new spots on free lots: the alley, the lakeside bench, the fountain at the top of Main Street, and the red phone booth by the bus station. Each has its own art and a light at night.
  - **HUD:** 🎒 what you're carrying, 🚨 heat, and 🤕 when you're too hurt to work.
  - Saves moved to version 6.
