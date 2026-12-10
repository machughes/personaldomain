// How a fight ends: the spoils for a win, the clinic for a loss.
import type { GameData } from './dataTypes';
import type { Opponent } from './streetTypes';
import { applyEffects, clamp } from './effects';
import type { Rng } from './rng';
import { wakeAtHome } from './sleep';
import { message, money } from './text';
import type { ActionResult, Fight, GameState } from './types';

export function winFight(
  state: GameState, data: GameData, opponent: Opponent, source: Fight['source'], overkill: number, rng: Rng, lines: string[],
): ActionResult {
  const b = data.balance.fights;
  const loot = rng.int(opponent.cash[0], opponent.cash[1]);
  const messages = [...lines];
  let next: GameState = { ...state, fight: null, fightsWon: state.fightsWon + 1 };
  if (source === 'vic') next = { ...next, vic: { ...next.vic, beaten: next.vic.beaten + 1, lastFight: next.day } };
  const tooFar = source !== 'vic' && overkill >= b.overkill && rng.chance(b.tooFarChance);
  const won = applyEffects(next, data, { cash: loot, strength: opponent.xp, karma: tooFar ? b.tooFarKarma : 0 });
  // The rewards first, so the headline ("You win!") is the newest line.
  messages.push(...won.messages);
  if (tooFar) messages.push(message(data, 'wentTooFar', { name: opponent.name }));
  messages.push(message(data, source === 'vic' ? 'vicBeaten' : 'fightWon', { name: opponent.name }));
  return { ok: true, state: { ...won.state, rngState: rng.getState() }, messages };
}

export function loseFight(
  state: GameState, data: GameData, opponent: Opponent, source: Fight['source'], rng: Rng, lines: string[],
): ActionResult {
  const b = data.balance.fights;
  const taken = Math.min(b.loseCashMax, Math.floor(Math.max(0, state.cash) * b.loseCashShare));
  const messages = [...lines, message(data, 'fightLost', { name: opponent.name })];
  if (taken > 0) messages.push(message(data, 'fightRobbed', { name: opponent.name, amount: money(taken) }));
  const lostStash = source === 'street' && Object.values(state.stash).some((n) => n > 0);
  if (lostStash) messages.push(message(data, 'stashTaken', { name: opponent.name }));
  messages.push(message(data, 'clinicBill', { amount: money(b.clinicBill) }));
  const next: GameState = {
    ...state,
    fight: null,
    rngState: rng.getState(),
    cash: state.cash - taken - b.clinicBill,
    stash: lostStash ? {} : state.stash,
    health: clamp(b.wakeHealth, 1, state.maxHealth),
    minute: state.minute + b.loseMinutes,
  };
  if (next.minute >= data.balance.clock.dayEndHour * 60) return wakeAtHome(next, data, messages);
  return { ok: true, state: next, messages };
}
