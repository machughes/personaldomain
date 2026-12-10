// What changed after an action, turned into feedback you can see: floating
// "+$40" and "+20 📚" over the figure, a flash on the HUD chips that moved,
// and a level-up note that says what the new level opens up. Cosmetic only.
import { STAT_IDS, type GameData, type StatId } from '../engine/dataTypes';
import { xpToNext } from '../engine/skills';
import type { GameState } from '../engine/types';

export const STAT_ICONS: Record<StatId, string> = { strength: '💪', smarts: '📚', charm: '😎' };

export interface LevelUp {
  stat: StatId;
  level: number;
  /** Things this level just unlocked (activities, items, job ranks). */
  opens: string[];
}

export interface Rewards {
  floats: { text: string; color: string }[];
  /** HUD keys to flash: 'cash' or a stat id. */
  flash: string[];
  levelUps: LevelUp[];
}

const GREEN = '#7dff9a';
const RED = '#ff8a80';
const BLUE = '#9fd3ff';
const GOLD = '#ffd54a';

export function rewardsBetween(before: GameState, after: GameState, data: GameData): Rewards {
  const out: Rewards = { floats: [], flash: [], levelUps: [] };
  // A new day resets lots of things; the log and the night fade tell that story.
  const cash = Math.round(after.cash - before.cash);
  if (cash !== 0) {
    out.floats.push({ text: `${cash > 0 ? '+' : '-'}$${Math.abs(cash)}`, color: cash > 0 ? GREEN : RED });
    out.flash.push('cash');
  }
  for (const stat of STAT_IDS) {
    const gained = xpGained(data, before.stats[stat], before.xp[stat], after.stats[stat], after.xp[stat]);
    if (gained <= 0) continue;
    out.flash.push(stat);
    if (after.stats[stat] > before.stats[stat]) {
      out.floats.push({ text: `⬆ ${data.messages.statNames[stat]} ${after.stats[stat]}!`, color: GOLD });
      out.levelUps.push({ stat, level: after.stats[stat], opens: unlocked(data, stat, before.stats[stat], after.stats[stat]) });
    } else {
      out.floats.push({ text: `+${gained} ${STAT_ICONS[stat]}`, color: BLUE });
    }
  }
  return out;
}

/** XP earned between two (level, xp) points, counting whole levels passed. */
function xpGained(data: GameData, l0: number, x0: number, l1: number, x1: number): number {
  if (l1 < l0 || (l1 === l0 && x1 <= x0)) return 0;
  if (l1 === l0) return x1 - x0;
  let total = xpToNext(data, l0) - x0;
  for (let l = l0 + 1; l < l1; l++) total += xpToNext(data, l);
  return total + x1;
}

/** Names of things whose requirement for this stat falls in (from, to]. */
function unlocked(data: GameData, stat: StatId, from: number, to: number): string[] {
  const hit = (need: number | undefined): boolean => need !== undefined && need > from && need <= to;
  const names: string[] = [];
  for (const a of data.activities) if (hit(a.requires?.[stat])) names.push(a.name);
  for (const i of data.items) if (hit(i.requires?.[stat])) names.push(i.name);
  for (const c of data.careers) for (const r of c.ranks) if (hit(r.requires[stat])) names.push(`${r.title} (${c.name})`);
  return names;
}
