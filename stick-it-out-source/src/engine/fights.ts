// Fights: a short turn-based exchange. Punch, block or run, one round per action.
// While state.fight is set, act() refuses everything except fightMove.
import { placeBlocker } from './blockers';
import type { GameData } from './dataTypes';
import type { Opponent } from './streetTypes';
import { clamp } from './effects';
import { loseFight, winFight } from './fightEnd';
import { Rng } from './rng';
import { message } from './text';
import type { ActionResult, Fight, GameState } from './types';

export type FightMove = 'punch' | 'block' | 'run';
export const BAR = 'bar';

export function findOpponent(data: GameData, id: string): Opponent | undefined {
  return data.opponents.find((o) => o.id === id);
}

/** Opens a fight. The caller has already checked whether it may happen. */
export function beginFight(state: GameState, opponent: Opponent, source: Fight['source']): GameState {
  return { ...state, fight: { opponent: opponent.id, health: opponent.health, round: 0, source, last: [opponent.intro] } };
}

/** Someone from `where` whose level range fits your Strength; the closest fit when none do. */
export function pickOpponent(data: GameData, rng: Rng, where: 'bar' | 'street', strength: number): Opponent {
  const pool = data.opponents.filter((o) => o.where === where);
  const fits = pool.filter((o) => strength >= o.level[0] && strength <= o.level[1]);
  if (fits.length > 0) return fits[rng.int(0, fits.length - 1)]!;
  const gap = (o: Opponent) => (strength < o.level[0] ? o.level[0] - strength : strength - o.level[1]);
  return [...pool].sort((a, b) => gap(a) - gap(b))[0]!;
}

/** Why you can't start trouble right now, or null. */
export function hurtBlocker(state: GameState, data: GameData): string | null {
  const min = data.balance.health.workMin;
  if (state.health < min) return message(data, 'tooHurt', { health: state.health, min });
  return null;
}

/** Why you can't pick a bar fight right now, or null. */
export function barFightBlocker(state: GameState, data: GameData): string | null {
  return placeBlocker(state, data, BAR) ?? hurtBlocker(state, data);
}

/** Pick a fight at the bar: a random regular about your size. */
export function startBarFight(state: GameState, data: GameData): ActionResult {
  const blocker = barFightBlocker(state, data);
  if (blocker) return { ok: false, error: blocker };
  const rng = new Rng(state.rngState);
  const opponent = pickOpponent(data, rng, 'bar', state.stats.strength);
  const { barKarma, barMinutes } = data.balance.fights;
  const { karma } = data.balance;
  const next = beginFight(
    { ...state, rngState: rng.getState(), minute: state.minute + barMinutes, karma: clamp(state.karma + barKarma, karma.min, karma.max) },
    opponent,
    'bar',
  );
  return { ok: true, state: next, messages: [opponent.intro] };
}

/** Why Vic won't fight you right now, or null. */
export function vicBlocker(state: GameState, data: GameData): string | null {
  const where = placeBlocker(state, data, BAR);
  if (where) return where;
  if (!state.vic.active) return message(data, 'vicNotHere');
  const { fightLevel, rematchDays } = data.balance.vic;
  if (state.stats.strength < fightLevel) return message(data, 'vicTooStrong', { need: fightLevel });
  if (state.vic.lastFight >= 0 && state.day - state.vic.lastFight < rematchDays) {
    return message(data, 'vicRematch', { days: rematchDays - (state.day - state.vic.lastFight) });
  }
  return hurtBlocker(state, data);
}

export function challengeVic(state: GameState, data: GameData): ActionResult {
  const blocker = vicBlocker(state, data);
  if (blocker) return { ok: false, error: blocker };
  const vic = findOpponent(data, 'vic')!;
  return { ok: true, state: beginFight(state, vic, 'vic'), messages: [vic.intro] };
}

/** One round. */
export function fightMove(state: GameState, data: GameData, move: FightMove): ActionResult {
  const fight = state.fight;
  const opponent = fight ? findOpponent(data, fight.opponent) : undefined;
  if (!fight || !opponent) return { ok: false, error: message(data, 'noFight') };
  const b = data.balance.fights;
  const rng = new Rng(state.rngState);
  const lines: string[] = [];
  let health = state.health;
  let theirs = fight.health;
  let lastPunch = 0;
  const hit = (share: number) => {
    const dmg = Math.max(1, Math.round(opponent.power * rng.range(1 - b.luck, 1 + b.luck) * share));
    health = Math.max(0, health - dmg);
    return dmg;
  };

  if (move === 'run') {
    const chance = clamp(b.runBase + (state.stats.strength - opponent.strength) * b.runPerLevel, 0.05, 0.95);
    if (rng.chance(chance)) {
      const next = tick({ ...state, rngState: rng.getState(), fight: null }, data);
      return { ok: true, state: next, messages: [message(data, 'ranAway', { name: opponent.name })] };
    }
    lines.push(message(data, 'runFailed', { name: opponent.name, amount: hit(1) }));
  } else if (move === 'punch') {
    lastPunch = punch(state, data, rng);
    theirs = Math.max(0, theirs - lastPunch);
    lines.push(message(data, 'youHit', { amount: lastPunch }));
    if (theirs > 0) lines.push(message(data, 'theyHit', { name: opponent.name, amount: hit(1) }));
  } else {
    lines.push(message(data, 'youBlock', { name: opponent.name, amount: hit(b.blockTaken) }));
    if (rng.chance(b.counterChance)) {
      lastPunch = Math.round(punch(state, data, rng) / 2);
      theirs = Math.max(0, theirs - lastPunch);
      lines.push(message(data, 'counter', { amount: lastPunch }));
    }
  }

  const after = tick({ ...state, health, rngState: rng.getState(), fight: { ...fight, health: theirs, round: fight.round + 1, last: lines } }, data);
  if (theirs <= 0) return winFight(after, data, opponent, fight.source, lastPunch - fight.health, rng, lines);
  if (health <= 0) return loseFight(after, data, opponent, fight.source, rng, lines);
  return { ok: true, state: after, messages: lines };
}

/** Your punch: Strength-based, with some luck. */
function punch(state: GameState, data: GameData, rng: Rng): number {
  const b = data.balance.fights;
  return Math.max(1, Math.round((b.punchBase + state.stats.strength * b.punchPerStrength) * rng.range(1 - b.luck, 1 + b.luck)));
}

/** Each round takes a few minutes and some energy. */
function tick(state: GameState, data: GameData): GameState {
  const b = data.balance.fights;
  return { ...state, minute: state.minute + b.roundMinutes, energy: Math.max(0, state.energy - b.roundEnergy) };
}
