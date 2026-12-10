// Applying Effects (stat, karma, health, energy and cash changes) with the
// limits each one has, plus the "+1 Strength" style lines that describe them.
import { NAMED_STATS, STAT_IDS, type Effects, type GameData, type Stats } from './dataTypes';
import { addXp } from './skills';
import { message, money } from './text';
import type { GameState } from './types';

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

/** Stat amounts in Effects are XP, not levels. */
export function applyEffects(state: GameState, data: GameData, fx: Effects): { state: GameState; messages: string[] } {
  const { karma } = data.balance;
  let stats = state.stats;
  let xp = state.xp;
  const levelUps: string[] = [];
  for (const stat of STAT_IDS) {
    const amount = fx[stat];
    if (!amount) continue;
    const r = addXp(data, stats, xp, stat, amount);
    stats = r.stats;
    xp = r.xp;
    if (r.newLevel !== null) {
      levelUps.push(message(data, 'levelUp', { stat: data.messages.statNames[stat], level: r.newLevel }));
    }
  }
  const next: GameState = {
    ...state,
    stats,
    xp,
    cash: state.cash + (fx.cash ?? 0),
    karma: clamp(state.karma + (fx.karma ?? 0), karma.min, karma.max),
    health: clamp(state.health + (fx.health ?? 0), 0, state.maxHealth),
    energy: clamp(state.energy + (fx.energy ?? 0), 0, state.maxEnergy),
  };
  return { state: next, messages: [...describeEffects(data, fx), ...levelUps] };
}

/** "+$40", "+10 Strength XP", "-5 Karma". Energy is left out; the HUD shows it. */
export function describeEffects(data: GameData, fx: Effects): string[] {
  const lines: string[] = [];
  if (fx.cash && fx.cash > 0) lines.push(message(data, 'paid', { amount: money(fx.cash) }));
  if (fx.cash && fx.cash < 0) lines.push(message(data, 'spent', { amount: money(-fx.cash) }));
  for (const stat of NAMED_STATS) {
    const amount = fx[stat];
    if (!amount) continue;
    const name = data.messages.statNames[stat];
    const isSkill = (STAT_IDS as readonly string[]).includes(stat);
    if (isSkill && amount > 0) lines.push(message(data, 'xpGain', { amount, stat: name }));
    else lines.push(message(data, amount > 0 ? 'gain' : 'loss', { amount, stat: name }));
  }
  return lines;
}

/** The first stat requirement not met, or null when all are. */
export function missingStat(state: GameState, requires: Partial<Stats>): { stat: keyof Stats; amount: number } | null {
  for (const stat of STAT_IDS) {
    const need = requires[stat];
    if (need !== undefined && state.stats[stat] < need) return { stat, amount: need };
  }
  return null;
}
