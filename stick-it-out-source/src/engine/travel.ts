// What one tile of movement costs: on foot (walking or sprinting, faster with
// coffee) or on the best vehicle you own.
import type { GameData, Item, MoveMode } from './dataTypes';
import { ownedInSlot } from './items';
import type { GameState } from './types';

export interface MoveCost {
  minutesPerTile: number;
  energyPerTile: number;
  /** Set when riding instead of walking. */
  vehicle?: Item;
}

export function moveCost(state: GameState, data: GameData, mode: MoveMode): MoveCost {
  const { movement, coffee } = data.balance;
  const speedup = state.coffeeCups > 0 ? 1 - coffee.footSpeedup : 1;
  const onFoot = movement[mode];
  const foot: MoveCost = { minutesPerTile: onFoot.minutesPerTile * speedup, energyPerTile: onFoot.energyPerTile };
  const vehicle = ownedInSlot(state, data, 'vehicle');
  if (!vehicle?.minutesPerTile) return foot;
  const ride: MoveCost = { minutesPerTile: vehicle.minutesPerTile, energyPerTile: 0, vehicle };
  // Riding is the default; sprinting only wins when it's actually faster.
  if (mode === 'walk' || ride.minutesPerTile <= foot.minutesPerTile) return ride;
  return foot;
}

/** Adds minutes, keeping fractions tidy (vehicles and coffee move in parts of a minute). */
export function addMinutes(minute: number, minutes: number): number {
  return Math.round((minute + minutes) * 1000) / 1000;
}
