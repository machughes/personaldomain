// Where the save lives: one localStorage slot. The engine's save.ts does the
// checking; this file only reads and writes text, and never throws (storage
// can be full, disabled or blocked in private browsing).
import type { GameData } from '../engine/dataTypes';
import { parseSave, serializeSave, type LoadResult } from '../engine/save';
import type { GameState } from '../engine/types';

const SLOT = 'stick-it-out/save';
/** A save that failed to load is kept here, so starting over doesn't destroy it. */
const DAMAGED_SLOT = 'stick-it-out/save-damaged';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The saved game, an error if it can't be loaded, or null if there is none. */
export function readSave(data: GameData): LoadResult | null {
  let text: string | null = null;
  try {
    text = storage()?.getItem(SLOT) ?? null;
  } catch {
    return null;
  }
  return text === null ? null : parseSave(text, data);
}

/** Saves the game; returns false if the browser refused. */
export function writeSave(state: GameState): boolean {
  try {
    const store = storage();
    if (!store) return false;
    store.setItem(SLOT, serializeSave(state, Date.now()));
    return true;
  } catch {
    return false;
  }
}

/** Moves an unreadable save aside before a new game overwrites it. */
export function setAsideDamagedSave(): void {
  try {
    const store = storage();
    const text = store?.getItem(SLOT);
    if (store && text) store.setItem(DAMAGED_SLOT, text);
  } catch {
    // Nothing more to do: the new game will still start.
  }
}
