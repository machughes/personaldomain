// The one entry point the UI uses to change the game. Each action returns
// { ok, state, messages } or { ok: false, error }; the old state is never changed.
import { doActivity } from './activities';
import type { GameData } from './dataTypes';
import { sleep } from './sleep';
import type { ActionResult, GameState } from './types';

export type Action = { type: 'activity'; id: string } | { type: 'sleep' };

export function act(state: GameState, data: GameData, action: Action): ActionResult {
  switch (action.type) {
    case 'activity':
      return doActivity(state, data, action.id);
    case 'sleep':
      return sleep(state, data);
  }
}
