// Creating a new game. GameState types live in types.ts.
import type { GameData } from './dataTypes';
import { seedToState } from './rng';
import { ZERO_XP } from './skills';
import { SAVE_VERSION, type GameState } from './types';

export type { ActionResult, GameState } from './types';

export interface NewGameOptions {
  seed: number;
  playerName: string;
}

export function createNewGame(data: GameData, options: NewGameOptions): GameState {
  const { start, clock } = data.balance;
  return {
    version: SAVE_VERSION,
    playerName: options.playerName.trim() || 'Stick',
    rngState: seedToState(options.seed),
    day: 0,
    minute: clock.dayStartHour * 60,
    x: data.town.start.x,
    y: data.town.start.y,
    cash: start.cash,
    stats: { strength: start.strength, smarts: start.smarts, charm: start.charm },
    xp: { ...ZERO_XP },
    karma: start.karma,
    energy: start.maxEnergy,
    maxEnergy: start.maxEnergy,
    health: start.maxHealth,
    maxHealth: start.maxHealth,
    job: null,
    pendingEvent: null,
    owned: [],
    coffeeCups: 0,
    gigDay: -1,
    doneToday: [],
    goals: [],
    fight: null,
    fightsWon: 0,
    heat: 0,
    stash: {},
    market: {},
    vic: { active: false, houses: {}, beaten: 0, lastFight: -1 },
    properties: {},
    manager: false,
    peakCash: start.cash,
  };
}
