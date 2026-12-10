import type { Activity, GameData } from '../../src/engine/dataTypes';
import { rawData } from '../../src/engine/rawData';
import { createNewGame, type GameState } from '../../src/engine/state';
import type { ActionResult } from '../../src/engine/types';
import { loadGameData } from '../../src/engine/validate';

export const data: GameData = loadGameData();

/** A deep copy of the raw data files, for tests that break them on purpose. */
export function rawCopy(): Record<string, any> {
  return JSON.parse(JSON.stringify(rawData));
}

export function newGame(seed = 1): GameState {
  return createNewGame(data, { seed, playerName: 'Tester' });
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
