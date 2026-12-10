// The one entry point the UI uses to change the game. Each action returns
// { ok, state, messages } or { ok: false, error }; the old state is never changed.
import { doActivity } from './activities';
import type { GameData, MoveMode } from './dataTypes';
import { buyItem } from './items';
import { buyProperty, collectRent, hireManager, renovate } from './properties';
import { applyForJob, waitForShift, workShift } from './jobs';
import { move } from './move';
import { sleep } from './sleep';
import type { Direction } from './town';
import { message } from './text';
import type { ActionResult, GameState } from './types';
import { checkGoals } from './goals';
import { chooseEventOption } from './workEvents';
import { challengeVic, fightMove, startBarFight, type FightMove } from './fights';
import { buyStash, sellStash } from './dealing';

export type Action =
  | { type: 'activity'; id: string }
  | { type: 'sleep' }
  | { type: 'move'; dir: Direction; mode?: MoveMode }
  | { type: 'apply'; career: string }
  | { type: 'work' }
  | { type: 'waitForShift' }
  | { type: 'choose'; index: number }
  | { type: 'buy'; item: string }
  | { type: 'buyProperty'; property: string }
  | { type: 'collectRent'; property: string }
  | { type: 'renovate'; property: string }
  | { type: 'hireManager' }
  | { type: 'barFight' }
  | { type: 'challengeVic' }
  | { type: 'fight'; move: FightMove }
  | { type: 'buyStash'; product: string; qty: number }
  | { type: 'sellStash'; product: string };

export function act(state: GameState, data: GameData, action: Action): ActionResult {
  if (state.pendingEvent && action.type !== 'choose') return { ok: false, error: message(data, 'eventPending') };
  if (state.fight && action.type !== 'fight') return { ok: false, error: message(data, 'inFight') };
  const result = dispatch(state, data, action);
  if (!result.ok) return result;
  const peakCash = Math.max(result.state.peakCash, result.state.cash);
  const goals = checkGoals({ ...result.state, peakCash }, data);
  return { ...result, state: goals.state, messages: [...result.messages, ...goals.messages] };
}

function dispatch(state: GameState, data: GameData, action: Action): ActionResult {
  switch (action.type) {
    case 'activity':
      return doActivity(state, data, action.id);
    case 'sleep':
      return sleep(state, data);
    case 'move':
      return move(state, data, action.dir, action.mode);
    case 'apply':
      return applyForJob(state, data, action.career);
    case 'work':
      return workShift(state, data);
    case 'waitForShift':
      return waitForShift(state, data);
    case 'choose':
      return chooseEventOption(state, data, action.index);
    case 'buy':
      return buyItem(state, data, action.item);
    case 'buyProperty':
      return buyProperty(state, data, action.property);
    case 'collectRent':
      return collectRent(state, data, action.property);
    case 'renovate':
      return renovate(state, data, action.property);
    case 'hireManager':
      return hireManager(state, data);
    case 'barFight':
      return startBarFight(state, data);
    case 'challengeVic':
      return challengeVic(state, data);
    case 'fight':
      return fightMove(state, data, action.move);
    case 'buyStash':
      return buyStash(state, data, action.product, action.qty);
    case 'sellStash':
      return sellStash(state, data, action.product);
  }
}
