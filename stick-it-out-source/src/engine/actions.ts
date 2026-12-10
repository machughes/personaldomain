// The one entry point the UI uses to change the game. Each action returns
// { ok, state, messages } or { ok: false, error }; the old state is never changed.
import { doActivity } from './activities';
import type { GameData, MoveMode } from './dataTypes';
import { move } from './move';
import { sleep } from './sleep';
import type { Direction } from './town';
import type { ActionResult, GameState } from './types';

export type Action =
  | { type: 'activity'; id: string }
  | { type: 'sleep' }
  | { type: 'move'; dir: Direction; mode?: MoveMode };

export function act(state: GameState, data: GameData, action: Action): ActionResult {
  switch (action.type) {
    case 'activity':
      return doActivity(state, data, action.id);
    case 'sleep':
      return sleep(state, data);
    case 'move':
      return move(state, data, action.dir, action.mode);
  }
}
