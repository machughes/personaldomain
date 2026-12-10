// Moving one tile. Each step costs minutes (and energy when sprinting).
// Time only passes when you move or act; reaching bedtime makes you pass out.
import { formatClock } from './calendar';
import type { GameData, MoveMode } from './dataTypes';
import { passOut } from './sleep';
import { addMinutes, moveCost } from './travel';
import { message } from './text';
import { DIRECTIONS, isWalkable, type Direction } from './town';
import type { ActionResult, GameState } from './types';

export function move(state: GameState, data: GameData, dir: Direction, mode: MoveMode = 'walk'): ActionResult {
  const x = state.x + DIRECTIONS[dir].x;
  const y = state.y + DIRECTIONS[dir].y;
  if (!isWalkable(data.town, x, y)) return { ok: false, error: message(data, 'blocked') };

  const cost = moveCost(state, data, mode);
  if (state.energy < cost.energyPerTile) return { ok: false, error: message(data, 'tooTiredToSprint') };

  const { clock } = data.balance;
  const minute = addMinutes(state.minute, cost.minutesPerTile);
  const next: GameState = { ...state, x, y, minute, energy: state.energy - cost.energyPerTile };
  const messages: string[] = [];
  const midnight = clock.lateNightHour * 60;
  if (state.minute < midnight && minute >= midnight) {
    messages.push(message(data, 'gettingLate', { time: formatClock(clock.dayEndHour * 60) }));
  }
  if (minute >= clock.dayEndHour * 60) return passOut(next, data, messages);
  return { ok: true, state: next, messages };
}
