// Turning a GameState into save text and back. Pure: the UI decides where
// the text lives (localStorage, a downloaded file). Loading never trusts the
// text: it checks every field and every reference against the game data, and
// upgrades saves from older versions through MIGRATIONS.
import { STAT_IDS, type GameData } from './dataTypes';
import { findCareer } from './careers';
import { findItem } from './items';
import { findProperty } from './properties';
import { isWalkable } from './town';
import { SAVE_VERSION, type GameState } from './types';
import { checkStreet } from './saveStreet';
import { Checker, type Obj } from './validateSchema';
import { findWorkEvent } from './workEvents';

/** Marks text as a Stick It Out save, so other JSON is rejected early. */
export const SAVE_FORMAT = 'stick-it-out-save';

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  /** When it was saved (ms since 1970), supplied by the UI. */
  savedAt: number;
  state: GameState;
}

export type LoadResult = { ok: true; state: GameState; savedAt: number } | { ok: false; error: string };

/**
 * Upgrades a save's raw state from version N to N + 1. Add one entry per
 * SAVE_VERSION bump, e.g. `1: (s) => ({ ...s, vehicle: null })`.
 */
const MIGRATIONS: Record<number, (state: Obj) => Obj> = {
  // Milestone 5: shops. Nothing owned yet, no coffee today.
  1: (s) => ({ ...s, owned: [], coffeeCups: 0, gigDay: -1 }),
  // Milestone 6: properties. Nothing owned; peak cash starts at today's cash.
  2: (s) => ({ ...s, properties: {}, manager: false, peakCash: Math.max(0, typeof s.cash === 'number' ? s.cash : 0) }),
  // Feel and goals: once-a-day activities.
  3: (s) => ({ ...s, doneToday: [] }),
  // Goals: none done yet. Ones already met are marked (and paid) after the next action.
  4: (s) => ({ ...s, goals: [] }),
  // Fights, the dealer path and Vic.
  5: (s) => ({
    ...s, fight: null, fightsWon: 0, heat: 0, stash: {}, market: {},
    vic: { active: false, houses: {}, beaten: 0, lastFight: -1 },
  }),
};

export function serializeSave(state: GameState, savedAt: number): string {
  const file: SaveFile = { format: SAVE_FORMAT, version: SAVE_VERSION, savedAt, state };
  return JSON.stringify(file);
}

export function parseSave(text: string, data: GameData): LoadResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "This isn't a Stick It Out save (it isn't valid JSON)." };
  }
  const file = typeof raw === 'object' && raw !== null ? (raw as Obj) : null;
  if (!file || file.format !== SAVE_FORMAT) return { ok: false, error: "This isn't a Stick It Out save." };
  const version = file.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: 'This save has no version number.' };
  }
  if (version > SAVE_VERSION) {
    return { ok: false, error: `This save is from a newer version of the game (save v${version}, game v${SAVE_VERSION}).` };
  }
  let state = typeof file.state === 'object' && file.state !== null ? (file.state as Obj) : null;
  if (!state) return { ok: false, error: 'This save has no game in it.' };
  for (let v = version; v < SAVE_VERSION; v++) {
    const migrate = MIGRATIONS[v];
    if (!migrate) return { ok: false, error: `Can't upgrade a save from version ${v}.` };
    state = { ...migrate(state), version: v + 1 };
  }

  const errors = checkState(state, data);
  if (errors.length > 0) {
    const details = errors.slice(0, 3).map((e) => e.replace(/^save › /, '')).join('; ');
    return { ok: false, error: `This save is damaged (${details}).` };
  }
  const savedAt = typeof file.savedAt === 'number' ? file.savedAt : 0;
  return { ok: true, state: state as unknown as GameState, savedAt };
}

/** Every field of a GameState, with its type, range and references to the data. */
export function checkState(s: Obj, data: GameData): string[] {
  const c = new Checker('save');
  c.onlyKeys(s, '', [
    'version', 'playerName', 'rngState', 'day', 'minute', 'x', 'y', 'cash', 'stats', 'xp', 'karma',
    'energy', 'maxEnergy', 'health', 'maxHealth', 'job', 'pendingEvent', 'owned', 'coffeeCups', 'gigDay', 'doneToday', 'goals', 'properties', 'manager', 'peakCash',
    'fight', 'fightsWon', 'heat', 'stash', 'market', 'vic',
  ], 'field');
  const int = { integer: true };
  c.num(s.version, 'version', { min: SAVE_VERSION, max: SAVE_VERSION, integer: true });
  c.str(s.playerName, 'playerName');
  c.num(s.rngState, 'rngState', { min: 0, max: 0xffffffff, integer: true });
  c.num(s.day, 'day', { min: 0, integer: true });
  const { clock, karma } = data.balance;
  c.num(s.minute, 'minute', { min: 0, max: clock.dayEndHour * 60 });
  const x = c.num(s.x, 'x', int);
  const y = c.num(s.y, 'y', int);
  if (x !== null && y !== null && !isWalkable(data.town, x, y)) c.fail('x', `you're standing inside a wall at ${x},${y}`);
  c.num(s.cash, 'cash', int);
  for (const key of ['stats', 'xp'] as const) {
    const o = c.obj(s[key], key);
    if (!o) continue;
    c.onlyKeys(o, key, STAT_IDS, 'skill');
    for (const stat of STAT_IDS) c.num(o[stat], `${key}.${stat}`, { min: key === 'stats' ? 1 : 0, integer: true });
  }
  c.num(s.karma, 'karma', { min: karma.min, max: karma.max, integer: true });
  const maxEnergy = c.num(s.maxEnergy, 'maxEnergy', { min: 1, integer: true });
  const maxHealth = c.num(s.maxHealth, 'maxHealth', { min: 1, integer: true });
  c.num(s.energy, 'energy', { min: 0, max: maxEnergy ?? Infinity, integer: true });
  c.num(s.health, 'health', { min: 0, max: maxHealth ?? Infinity, integer: true });

  if (s.job !== null) {
    const job = c.obj(s.job, 'job');
    if (job) {
      c.onlyKeys(job, 'job', [
        'career', 'rank', 'shiftsAtRank', 'raise', 'warnings', 'cleanShifts', 'lastShiftDay', 'nudged', 'totalShifts',
      ], 'field');
      const career = typeof job.career === 'string' ? findCareer(data, job.career) : undefined;
      if (!career) c.fail('job.career', `unknown career "${String(job.career)}"`);
      c.num(job.rank, 'job.rank', { min: 0, max: career ? career.ranks.length - 1 : Infinity, integer: true });
      c.num(job.shiftsAtRank, 'job.shiftsAtRank', { min: 0, integer: true });
      c.num(job.raise, 'job.raise', { min: 0 });
      c.num(job.warnings, 'job.warnings', { min: 0, integer: true });
      c.num(job.cleanShifts, 'job.cleanShifts', { min: 0, integer: true });
      c.num(job.lastShiftDay, 'job.lastShiftDay', { min: -1, integer: true });
      c.bool(job.nudged, 'job.nudged');
      c.num(job.totalShifts, 'job.totalShifts', { min: 0, integer: true });
    }
  }
  if (s.pendingEvent !== null) {
    const id = c.str(s.pendingEvent, 'pendingEvent');
    if (id !== null && !findWorkEvent(data, id)?.choices) c.fail('pendingEvent', `unknown event "${id}"`);
  }
  const owned = c.arr(s.owned, 'owned');
  const slots = new Set<string>();
  owned?.forEach((id, i) => {
    const item = typeof id === 'string' ? findItem(data, id) : undefined;
    if (!item) return c.fail(`owned[${i}]`, `unknown item "${String(id)}"`);
    if (slots.has(item.slot)) c.fail(`owned[${i}]`, `two items in the ${item.slot} slot`);
    slots.add(item.slot);
  });
  c.num(s.coffeeCups, 'coffeeCups', { min: 0, integer: true });
  c.num(s.gigDay, 'gigDay', { min: -1, integer: true });
  const goals = c.arr(s.goals, 'goals');
  goals?.forEach((id, i) => {
    if (typeof id !== 'string' || !data.goals.some((g) => g.id === id)) c.fail(`goals[${i}]`, `unknown goal "${String(id)}"`);
  });
  const done = c.arr(s.doneToday, 'doneToday');
  done?.forEach((id, i) => {
    if (typeof id !== 'string' || !data.activities.some((a) => a.id === id)) c.fail(`doneToday[${i}]`, `unknown activity "${String(id)}"`);
  });
  c.bool(s.manager, 'manager');
  c.num(s.peakCash, 'peakCash', { min: 0, integer: true });
  const props = c.obj(s.properties, 'properties');
  for (const [id, raw] of Object.entries(props ?? {})) {
    if (!findProperty(data, id)) c.fail(`properties.${id}`, `unknown property "${id}"`);
    const h = c.obj(raw, `properties.${id}`);
    if (!h) continue;
    c.onlyKeys(h, `properties.${id}`, ['mailbox', 'renovated'], 'field');
    c.num(h.mailbox, `properties.${id}.mailbox`, { min: 0, integer: true });
    c.bool(h.renovated, `properties.${id}.renovated`);
  }
  checkStreet(c, s, data);
  return c.errors;
}
