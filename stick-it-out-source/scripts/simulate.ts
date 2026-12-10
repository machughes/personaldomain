// npm run simulate: a bot plays many seeded games for each career path and
// reports how fast it climbs and how money goes. Options:
//   --games N   games per career (default 200)
//   --days N    days per game (default 120, one year)
import { act, type Action } from '../src/engine/actions';
import { activityBlocker, findActivity } from '../src/engine/activities';
import { minutesLeft } from '../src/engine/calendar';
import type { Career, StatId } from '../src/engine/dataTypes';
import { missingStat } from '../src/engine/effects';
import { needsText } from '../src/engine/requirements';
import { buyBlocker, findItem, hasItem, itemPrice } from '../src/engine/items';
import { applyBlocker, findCareer, shiftBlocker } from '../src/engine/jobs';
import { moveCost } from '../src/engine/travel';
import { buyPropertyBlocker, collectBlocker, isListed, managerBlocker, propertyPrice, renovateBlocker, rentOf } from '../src/engine/properties';
import { HOME } from '../src/engine/sleep';
import { createNewGame } from '../src/engine/state';
import { doorOf, findPath } from '../src/engine/town';
import type { GameState } from '../src/engine/types';
import { loadGameData } from '../src/engine/validate';
import { dealingStep } from './simDealer';
import { directionTo, median, numberArg } from './simUtil';

const data = loadGameData();
const games = numberArg('--games', 200);
const days = numberArg('--days', 120);
const dealer = process.argv.includes('--dealer');

/** Training options per stat, best first: [activity, place]. */
const TRAINING: Record<StatId, string[]> = {
  strength: ['gym_pro', 'gym_boxing', 'gym_trainer', 'gym_workout'],
  smarts: ['library_seminar', 'home_bootcamp', 'library_course', 'home_online_class', 'library_class', 'library_study'],
  charm: ['bar_standup', 'bar_trivia', 'bar_karaoke', 'bar_drink'],
};
/** Cash the bot keeps for rent before paying to train. */
const RESERVE = data.balance.home.rentPerMonth + 20;
/** Cash the bot keeps after buying gear. */
const SHOPPING_RESERVE = RESERVE + 100;
/** Home gear per stat, best first. */
const GEAR: Record<StatId, string[]> = {
  strength: ['home_gym', 'weight_bench', 'pullup_bar'],
  smarts: ['study_nook', 'encyclopedias', 'bookshelf'],
  charm: ['walk_in_closet', 'wardrobe', 'mirror'],
};
const VEHICLES = ['scooter', 'bike'];
/** Computers for evening gigs, bought once the bot can spare the cash. */
const EXTRAS = ['workstation', 'laptop'];
/** Evening gigs, best first. */
const GIGS = data.activities.filter((a) => a.gig).reverse().map((a) => a.id);

interface GameStats {
  rankDays: number[];
  firstJobDay: number;
  cashAt: Record<number, number>;
  everInDebt: boolean;
  passOuts: number;
  firings: number;
  rentCash: number;
  propertyDays: number[];
  gigCash: number;
  dealCash: number;
  busts: number;
  fightsLost: number;
  bought: string[];
  shifts: number;
  final: GameState;
}

function playGame(seed: number, target: Career): GameStats {
  let s = createNewGame(data, { seed, playerName: 'Bot' });
  const out: GameStats = {
    rankDays: [], firstJobDay: -1, cashAt: {}, everInDebt: false, passOuts: 0, firings: 0, rentCash: 0, propertyDays: [], gigCash: 0, dealCash: 0, busts: 0, fightsLost: 0, bought: [], shifts: 0, final: s,
  };
  const run = (action: Action): boolean => {
    const before = s;
    const r = act(s, data, action);
    if (!r.ok) return false;
    s = r.state;
    if (s.pendingEvent) s = mustAct(s, { type: 'choose', index: firstChoice(s) });
    if (action.type === 'buyStash' || action.type === 'sellStash') out.dealCash += s.cash - before.cash;
    if (action.type === 'sellStash' && Object.keys(s.stash).length === 0 && s.heat <= data.balance.dealing.heatAfterBust && before.heat > s.heat) out.busts++;
    // Fights: the bot just swings until it's over.
    const won = s.fightsWon;
    for (let i = 0; i < 100 && s.fight; i++) s = mustAct(s, { type: 'fight', move: 'punch' });
    if (s.fightsWon === won && s.health === data.balance.fights.wakeHealth && before.health !== s.health) out.fightsLost++;
    if (before.job && !s.job) out.firings++;
    if (action.type === 'move' && s.day !== before.day) out.passOuts++;
    if (action.type === 'work') out.shifts++;
    if (action.type === 'buyProperty') out.propertyDays.push(s.day);
    if (action.type === 'collectRent') out.rentCash += s.cash - before.cash;
    if (action.type === 'sleep' && before.manager) out.rentCash += Math.max(0, s.cash - before.cash + (s.day % data.balance.calendar.daysPerMonth === 0 ? data.balance.home.rentPerMonth : 0));
    if (action.type === 'activity' && findActivity(data, action.id)?.gig) out.gigCash += findActivity(data, action.id)!.cash;
    if (action.type === 'buy') out.bought.push(action.item);
    if (s.job?.career === target.id) {
      if (out.rankDays[s.job.rank] === undefined) out.rankDays[s.job.rank] = s.day;
    }
    if (s.job && out.firstJobDay < 0) out.firstJobDay = s.day;
    if (s.cash < 0) out.everInDebt = true;
    return true;
  };

  /** Walks to a place's door; false if the day ran out on the way. */
  const goTo = (placeId: string): boolean => {
    const door = doorOf(data.town, placeId)!;
    const day = s.day;
    for (const step of findPath(data.town, s, door) ?? []) {
      if (!run({ type: 'move', dir: directionTo(s, step) })) return false;
      if (s.day !== day) return false;
    }
    return true;
  };
  /** Minutes to walk somewhere and then home again. */
  const roundTrip = (placeId: string): number => {
    const door = doorOf(data.town, placeId)!;
    const there = findPath(data.town, s, door)?.length ?? 0;
    const back = findPath(data.town, door, doorOf(data.town, HOME)!)?.length ?? 0;
    return (there + back) * moveCost(s, data, 'walk').minutesPerTile;
  };
  /** Latest minute an errand can end so the bot still makes it to work on time. */
  const deadline = (): number => {
    const job = s.job ? findCareer(data, s.job.career)! : null;
    if (!job || s.job!.lastShiftDay === s.day) return Infinity;
    const walk = (findPath(data.town, s, doorOf(data.town, job.place)!)?.length ?? 0) * moveCost(s, data, 'walk').minutesPerTile;
    return job.lateHour * 60 - walk - 10;
  };
  const fits = (placeId: string, minutes: number, energy: number): boolean => {
    if (minutesLeft(s.minute, data.balance.clock) < roundTrip(placeId) + minutes + 10 || s.energy < energy) return false;
    const job = s.job ? findCareer(data, s.job.career)! : null;
    if (job && placeId === job.place && minutes === job.minutes) return true;
    const pending = deadline() !== Infinity;
    // Keep enough energy for today's shift.
    if (pending && job && energy > 0 && s.energy - energy < job.energy) return false;
    return s.minute + roundTrip(placeId) + minutes <= deadline();
  };

  while (s.day < days) {
    const day = s.day;
    for (let guard = 0; guard < 12 && s.day === day; guard++) {
      const step = nextStep(s, target, fits);
      if (!step) break;
      if (!goTo(step.place) || s.day !== day) break;
      if (!run(step.action)) break;
    }
    if (s.day === day) {
      goTo(HOME);
      if (s.day === day) run({ type: 'sleep' });
    }
    for (const d of [30, 60, 120]) if (s.day === d) out.cashAt[d] = s.cash;
  }
  out.final = s;
  return out;
}

type Fits = (placeId: string, minutes: number, energy: number) => boolean;

/** The bot's next move: get hired, work, or train toward the next requirement. */
function nextStep(s: GameState, target: Career, fits: Fits): { place: string; action: Action } | null {
  const diner = findCareer(data, 'diner')!;
  const wantTarget = s.job?.career !== target.id;
  const canJoinTarget = missingStat(s, target.ranks[0]!.requires) === null;

  if (wantTarget && canJoinTarget && fits(target.place, data.balance.jobs.interviewMinutes, 0)) {
    if (applyBlocker(at(s, target.place), data, target) === null) return { place: target.place, action: { type: 'apply', career: target.id } };
  }
  // Too hurt to work: patch up at the store.
  if (s.health < data.balance.health.workMin && fits('store', 15, 0)) {
    const aid = findActivity(data, 'store_first_aid')!;
    if (activityBlocker(at(s, 'store'), data, aid) === null) return { place: 'store', action: { type: 'activity', id: aid.id } };
  }
  const buy = shopping(s, target, fits) ?? landlord(s, fits);
  if (buy) return buy;
  if (!s.job && fits(diner.place, data.balance.jobs.interviewMinutes, 0)) {
    return { place: diner.place, action: { type: 'apply', career: diner.id } };
  }
  const job = s.job ? findCareer(data, s.job.career)! : null;
  if (job && fits(job.place, job.minutes, job.energy) && shiftBlocker(at(s, job.place), data, job) === null) {
    return { place: job.place, action: { type: 'work' } };
  }
  const early = job && s.job!.lastShiftDay !== s.day && s.minute < job.startHour * 60;
  const deal = dealer && !early ? dealingStep(s, data, fits, at, RESERVE) : null;
  if (deal) return deal;
  // An evening gig on the side, if there's a computer and time; nap at home until gigs open.
  const opens = data.balance.gigs.startHour * 60;
  for (const id of GIGS) {
    const a = findActivity(data, id)!;
    if (!fits(a.place, a.minutes, a.energy)) continue;
    if (activityBlocker(at(s, a.place), data, a) === null) return { place: a.place, action: { type: 'activity', id } };
    const later = { ...at(s, a.place), minute: Math.max(s.minute, opens) };
    if (s.minute < opens && activityBlocker(later, data, a) === null) {
      const nap = findActivity(data, 'home_nap')!;
      if (activityBlocker(at(s, nap.place), data, nap) === null) return { place: nap.place, action: { type: 'activity', id: nap.id } };
    }
  }
  // Train whatever stands between you and the next step up.
  const train = training(s, target, wantTarget, fits);
  if (train) return train;
  if (early) return { place: job.place, action: { type: 'waitForShift' } };
  return null;
}

function training(s: GameState, target: Career, wantTarget: boolean, fits: Fits): { place: string; action: Action } | null {
  const goal = wantTarget ? target.ranks[0]! : target.ranks[(s.job?.rank ?? 0) + 1];
  const missing = goal ? missingStat(s, goal.requires) : null;
  if (!missing) return null;
  for (const id of TRAINING[missing.stat]) {
    const a = findActivity(data, id)!;
    if (a.cash < 0 && s.cash + a.cash < RESERVE) continue;
    if (fits(a.place, a.minutes, a.energy) && activityBlocker(at(s, a.place), data, a) === null) {
      return { place: a.place, action: { type: 'activity', id } };
    }
  }
  return null;
}

/** Buys what the career needs, gear for the skill it's short of, then a faster ride. */
function shopping(s: GameState, target: Career, fits: Fits): { place: string; action: Action } | null {
  const rank = s.job?.career === target.id ? target.ranks[s.job.rank + 1] : target.ranks[0];
  const wanted: string[] = [];
  if (target.needsItem) wanted.push(target.needsItem);
  if (rank?.needsItem) wanted.push(rank.needsItem);
  const missing = rank ? missingStat(s, rank.requires) : null;
  if (missing) wanted.push(...GEAR[missing.stat]);
  wanted.push(...VEHICLES, ...EXTRAS);
  for (const id of wanted) {
    const item = findItem(data, id)!;
    if (hasItem(s, data, id) || s.cash - itemPrice(s, data, item) < SHOPPING_RESERVE) continue;
    if (fits(item.place, data.balance.shopping.buyMinutes, 0) && buyBlocker(at(s, item.place), data, item) === null) {
      return { place: item.place, action: { type: 'buy', item: id } };
    }
  }
  return null;
}

/** Property moves: collect a full mailbox, hire the manager, renovate, buy the next listed house. */
function landlord(s: GameState, fits: Fits): { place: string; action: Action } | null {
  const spare = s.cash - SHOPPING_RESERVE;
  for (const p of data.properties) {
    const h = s.properties[p.id];
    if (h && h.mailbox >= rentOf(p, h) * 2 && fits(p.id, data.balance.properties.collectMinutes, 0) && collectBlocker(at(s, p.id), data, p.id) === null) {
      return { place: p.id, action: { type: 'collectRent', property: p.id } };
    }
  }
  const { fee, hireMinutes } = data.balance.properties.manager;
  if (Object.keys(s.properties).length >= 2 && spare >= fee && fits('realty', hireMinutes, 0) && managerBlocker(at(s, 'realty'), data) === null) {
    return { place: 'realty', action: { type: 'hireManager' } };
  }
  for (const p of data.properties) {
    if (s.properties[p.id] && spare >= p.renovation.cost && fits(p.id, data.balance.properties.renovateMinutes, 0) && renovateBlocker(at(s, p.id), data, p) === null) {
      return { place: p.id, action: { type: 'renovate', property: p.id } };
    }
  }
  for (const p of data.properties) {
    if (!s.properties[p.id] && isListed(s, data, p) && spare >= propertyPrice(s, data, p) && fits('realty', data.balance.properties.buyMinutes, 0) && buyPropertyBlocker(at(s, 'realty'), data, p) === null) {
      return { place: 'realty', action: { type: 'buyProperty', property: p.id } };
    }
  }
  return null;
}

function at(s: GameState, placeId: string): GameState {
  const door = doorOf(data.town, placeId)!;
  return { ...s, x: door.x, y: door.y };
}

/** The first choice the bot qualifies for: skill checks come first when it can pass them. */
function firstChoice(s: GameState): number {
  const event = data.workEvents.find((e) => e.id === s.pendingEvent);
  const choices = event?.choices ?? [];
  const best = choices.findIndex((c) => c.requires && needsText(s, data, c.requires) === null);
  if (best >= 0) return best;
  return Math.max(0, choices.findIndex((c) => !c.requires));
}

function mustAct(s: GameState, action: Action): GameState {
  const r = act(s, data, action);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

const pct = (n: number): string => `${Math.round((n / games) * 100)}%`;
const fmt = (n: number): string => (Number.isNaN(n) ? '—' : Math.round(n).toLocaleString('en-US'));

console.log(`Simulating ${games} games × ${days} days per career (bot keeps $${RESERVE} for rent)${dealer ? ', dealing after work' : ''}.\n`);
for (const career of data.careers) {
  const results = Array.from({ length: games }, (_, i) => playGame(i + 1, career));
  console.log(`== ${career.name} ==`);
  career.ranks.forEach((rank, i) => {
    const reached = results.map((r) => r.rankDays[i]).filter((d): d is number => d !== undefined);
    console.log(`  ${rank.title.padEnd(18)} reached by ${pct(reached.length).padStart(4)} · median day ${fmt(median(reached))}`);
  });
  const cash = (d: number): string => fmt(median(results.map((r) => r.cashAt[d] ?? r.final.cash)));
  const finals = results.map((r) => r.final);
  console.log(`  Median cash        day 30 $${cash(30)} · day 60 $${cash(60)} · day 120 $${cash(120)}`);
  console.log(
    `  Median stats       💪 ${fmt(median(finals.map((f) => f.stats.strength)))}` +
      ` · 📚 ${fmt(median(finals.map((f) => f.stats.smarts)))}` +
      ` · 😎 ${fmt(median(finals.map((f) => f.stats.charm)))}`,
  );
  console.log(
    `  Shifts per game ${fmt(median(results.map((r) => r.shifts)))} · ever in debt ${pct(results.filter((r) => r.everInDebt).length)}` +
      ` · fired ${pct(results.filter((r) => r.firings > 0).length)} · passed out ${pct(results.filter((r) => r.passOuts > 0).length)}`,
  );
  const owned = (id: string): string => pct(results.filter((r) => r.bought.includes(id)).length);
  console.log(`  Properties         median ${fmt(median(finals.map((f) => Object.keys(f.properties).length)))} owned · manager ${pct(finals.filter((f) => f.manager).length)} · rent collected median $${fmt(median(results.map((r) => r.rentCash)))}`);
  const nth = (n: number): string => fmt(median(results.map((r) => r.propertyDays[n - 1]).filter((d): d is number => d !== undefined)));
  console.log(`  Property bought    1st day ${nth(1)} · 2nd day ${nth(2)} · 4th day ${nth(4)} · 6th day ${nth(6)}`);
  const years = days / (data.balance.calendar.daysPerMonth * data.balance.calendar.months.length);
  console.log(`  Gig income         median $${fmt(median(results.map((r) => r.gigCash / years)))} a year`);
  console.log(
    `  Street             fights won ${fmt(median(finals.map((f) => f.fightsWon)))} · lost ${fmt(median(results.map((r) => r.fightsLost)))}` +
      (dealer ? ` · dealing $${fmt(median(results.map((r) => r.dealCash / years)))} a year · busts ${fmt(median(results.map((r) => r.busts)))} · karma ${fmt(median(finals.map((f) => f.karma)))}` : '') +
      ` · Vic owns ${fmt(median(finals.map((f) => Object.keys(f.vic.houses).length)))}`,
  );
  console.log(`  Bought             ${data.items.map((i) => `${i.id} ${owned(i.id)}`).filter((t) => !t.endsWith(' 0%')).join(' · ') || 'nothing'}\n`);
}
