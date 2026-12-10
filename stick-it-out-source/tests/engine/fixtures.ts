import type { Activity, GameData } from '../../src/engine/dataTypes';
import { rawData } from '../../src/engine/rawData';
import { createNewGame, type GameState } from '../../src/engine/state';
import { doorOf } from '../../src/engine/town';
import type { ActionResult } from '../../src/engine/types';
import { loadGameData } from '../../src/engine/validate';

/** All the real data, goals included. */
export const fullData: GameData = loadGameData();
/** The real data without goals, so goal rewards don't muddle other tests' numbers. */
export const data: GameData = { ...fullData, goals: [] };

/** A deep copy of the raw data files, for tests that break them on purpose. */
export function rawCopy(): Record<string, any> {
  return JSON.parse(JSON.stringify(rawData));
}

export function newGame(seed = 1): GameState {
  return createNewGame(data, { seed, playerName: 'Tester' });
}

/** The state, moved to stand at a place's door. */
export function at(state: GameState, placeId: string): GameState {
  const door = doorOf(data.town, placeId);
  if (!door) throw new Error(`no building for ${placeId}`);
  return { ...state, x: door.x, y: door.y };
}

/** Game data with one extra activity, for tests that need a specific shape. */
export function withActivity(activity: Activity): GameData {
  return { ...data, activities: [...data.activities, activity] };
}

/** Unwraps a successful result; fails the test with the error otherwise. */
export function ok(result: ActionResult): Extract<ActionResult, { ok: true }> {
  if (!result.ok) throw new Error(`expected ok, got error: ${result.error}`);
  return result;
}
