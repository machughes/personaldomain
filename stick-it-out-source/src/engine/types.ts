// The game state. Plain JSON, so it saves and loads as is (see save.ts).
import type { Stats } from './dataTypes';

export const SAVE_VERSION = 5;

export interface GameState {
  version: number;
  playerName: string;
  /** Seeded RNG position; see rng.ts. */
  rngState: number;
  /** Days since the game began; day 0 is the first day of the first month. */
  day: number;
  /**
   * Minutes past midnight of the current day. Can pass 1440 after midnight (1:00am is 1500).
   * Can have a fraction: vehicles and coffee move you in parts of a minute.
   */
  minute: number;
  /** Tile position in town.json. */
  x: number;
  y: number;
  cash: number;
  /** Skill levels. */
  stats: Stats;
  /** XP earned toward each skill's next level. */
  xp: Stats;
  karma: number;
  energy: number;
  maxEnergy: number;
  health: number;
  maxHealth: number;
  job: Job | null;
  /** A work event waiting for the player to pick a choice. */
  pendingEvent: string | null;
  /** Item ids from items.json, at most one per slot. */
  owned: string[];
  /** Cups of coffee today; any at all means you walk faster. */
  coffeeCups: number;
  /** Day of the last freelance gig; one per evening. -1 for never. */
  gigDay: number;
  /** Once-a-day activities already done today (reset each morning). */
  doneToday: string[];
  /** Ids of goals already done, in the order they were done. */
  goals: string[];
  /** Properties you own, by property id. */
  properties: Record<string, Holding>;
  /** True once you've hired the property manager. */
  manager: boolean;
  /** The most cash you've ever had; houses go on the market as it grows. */
  peakCash: number;
}

export interface Holding {
  /** Rent waiting to be collected. */
  mailbox: number;
  renovated: boolean;
}

export interface Job {
  career: string;
  /** Index into the career's ranks. */
  rank: number;
  /** Shifts (plus bonus progress) since the last promotion. */
  shiftsAtRank: number;
  /** Pay multiplier on top of the rank's pay: 0.1 is +10%. */
  raise: number;
  warnings: number;
  /** Shifts since the last warning; enough of them clear one. */
  cleanShifts: number;
  /** Day of the last shift worked; one shift per day. */
  lastShiftDay: number;
  /** True once the boss has said which stat you're missing for the next rank. */
  nudged: boolean;
  totalShifts: number;
}

export type ActionResult =
  | { ok: true; state: GameState; messages: string[] }
  | { ok: false; error: string };
