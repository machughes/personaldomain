// The game state. Plain JSON, so it saves and loads as is (Milestone 4).
import type { Stats } from './dataTypes';

export const SAVE_VERSION = 1;

export interface GameState {
  version: number;
  playerName: string;
  /** Seeded RNG position; see rng.ts. */
  rngState: number;
  /** Days since the game began; day 0 is the first day of the first month. */
  day: number;
  /** Minutes past midnight of the current day. Can pass 1440 after midnight (1:00am is 1500). */
  minute: number;
  /** Tile position in town.json. */
  x: number;
  y: number;
  cash: number;
  stats: Stats;
  karma: number;
  energy: number;
  maxEnergy: number;
  health: number;
  maxHealth: number;
}

export type ActionResult =
  | { ok: true; state: GameState; messages: string[] }
  | { ok: false; error: string };
