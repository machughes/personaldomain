// Random work events after a shift. Some just happen; others wait for the
// player to choose (state.pendingEvent) and nothing else can happen until then.
import type { GameData, WorkEvent } from './dataTypes';
import { applyWorkEffects } from './promotion';
import type { Rng } from './rng';
import { needsText } from './requirements';
import { message } from './text';
import { beginFight, findOpponent } from './fights';
import type { ActionResult, GameState } from './types';

export function findWorkEvent(data: GameData, id: string): WorkEvent | undefined {
  return data.workEvents.find((e) => e.id === id);
}

export function eventsFor(data: GameData, careerId: string): WorkEvent[] {
  return data.workEvents.filter((e) => e.careers.length === 0 || e.careers.includes(careerId));
}

/** Rolls for an event after a shift. Uses the caller's rng so the state's RNG stays in step. */
export function maybeWorkEvent(state: GameState, data: GameData, rng: Rng): { state: GameState; messages: string[] } {
  if (!state.job || !rng.chance(data.balance.jobs.eventChance)) return { state, messages: [] };
  const pool = eventsFor(data, state.job.career);
  if (pool.length === 0) return { state, messages: [] };
  const event = rng.weightedPick(pool, (e) => e.weight);
  if (event.choices && event.choices.length > 0) {
    return { state: { ...state, pendingEvent: event.id }, messages: [] };
  }
  const result = applyWorkEffects(state, data, event.effects ?? {});
  return { state: result.state, messages: [event.text, ...result.messages] };
}

export function chooseEventOption(state: GameState, data: GameData, index: number): ActionResult {
  const event = state.pendingEvent ? findWorkEvent(data, state.pendingEvent) : undefined;
  const choice = event?.choices?.[index];
  if (!event || !choice) return { ok: false, error: message(data, 'unknownChoice') };
  const need = needsText(state, data, choice.requires);
  if (need) return { ok: false, error: message(data, 'needStat', { need }) };
  const result = applyWorkEffects({ ...state, pendingEvent: null }, data, choice.effects);
  const opponent = choice.fight ? findOpponent(data, choice.fight) : undefined;
  const next = opponent ? beginFight(result.state, opponent, 'work') : result.state;
  return { ok: true, state: next, messages: [choice.text, ...result.messages, ...(opponent ? [opponent.intro] : [])] };
}
