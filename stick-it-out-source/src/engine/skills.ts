// Stats are skill levels. Training earns experience (XP); enough XP raises
// the level, and every level needs more XP than the one before. The cost grows
// as a power of the level (not exponentially) so that better training tiers and
// higher job ranks keep the number of sessions per level in a steady band.
import { STAT_IDS, type GameData, type StatId, type Stats } from './dataTypes';

/** XP needed to go from `level` to `level + 1`. */
export function xpToNext(data: GameData, level: number): number {
  const { xpBase, xpPower } = data.balance.skills;
  return Math.round(xpBase * Math.max(1, level) ** xpPower);
}

/** Total XP it takes to climb from level 1 to `level`. */
export function totalXpFor(data: GameData, level: number): number {
  let total = 0;
  for (let l = 1; l < level; l++) total += xpToNext(data, l);
  return total;
}

/**
 * Adds XP to one stat (negative XP only eats into the current level's
 * progress; levels never go down). Returns the new levels, XP and any level-ups.
 */
export function addXp(
  data: GameData,
  stats: Stats,
  xp: Stats,
  stat: StatId,
  amount: number,
): { stats: Stats; xp: Stats; newLevel: number | null } {
  const nextStats = { ...stats };
  const nextXp = { ...xp };
  nextXp[stat] = Math.max(0, nextXp[stat] + amount);
  let leveled = false;
  while (nextXp[stat] >= xpToNext(data, nextStats[stat])) {
    nextXp[stat] -= xpToNext(data, nextStats[stat]);
    nextStats[stat] += 1;
    leveled = true;
  }
  return { stats: nextStats, xp: nextXp, newLevel: leveled ? nextStats[stat] : null };
}

/** Share of the way to the next level, 0–1, for progress bars. */
export function levelProgress(data: GameData, level: number, xp: number): number {
  return Math.min(1, xp / xpToNext(data, level));
}

export const ZERO_XP: Stats = Object.fromEntries(STAT_IDS.map((s) => [s, 0])) as Stats;
