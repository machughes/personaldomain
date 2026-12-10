// The goals ledger: a list of things to aim for, checked after every action.
// Any goal can be finished at any time; the UI shows the next few unfinished
// ones and keeps the rest a mystery.
import { findCareer } from './careers';
import { STAT_IDS, type GameData, type Goal, type GoalCheck } from './dataTypes';
import { applyEffects } from './effects';
import { findItem, ownedInSlot } from './items';
import { message, money } from './text';
import type { GameState } from './types';

export interface GoalStatus {
  done: boolean;
  /** "62/100"-style progress, when there's a number to show. */
  progress?: string;
}

/** Cash plus what your houses cost. */
export function netWorth(state: GameState, data: GameData): number {
  return state.cash + data.properties.filter((p) => state.properties[p.id]).reduce((sum, p) => sum + p.price, 0);
}

function count(value: number, target: number, prefix = ''): GoalStatus {
  const shown = (n: number): string => (prefix === '$' ? `$${money(n)}` : String(n));
  return { done: value >= target, progress: `${shown(Math.max(0, Math.min(value, target)))}/${shown(target)}` };
}

export function goalStatus(state: GameState, data: GameData, check: GoalCheck): GoalStatus {
  switch (check.type) {
    case 'hired':
      return { done: state.job !== null };
    case 'cash':
      return count(Math.floor(state.cash), check.amount, '$');
    case 'netWorth':
      return count(Math.floor(netWorth(state, data)), check.amount, '$');
    case 'stat':
      return count(state.stats[check.stat], check.level);
    case 'anyStat':
      return count(Math.max(...STAT_IDS.map((s) => state.stats[s])), check.level);
    case 'allStats':
      return count(Math.min(...STAT_IDS.map((s) => state.stats[s])), check.level);
    case 'rank':
      return { done: (state.job?.rank ?? 0) >= check.rank };
    case 'topRank': {
      const career = state.job ? findCareer(data, state.job.career) : undefined;
      return { done: !!career && state.job!.rank === career.ranks.length - 1 };
    }
    case 'slot':
      return { done: ownedInSlot(state, data, check.slot) !== undefined };
    case 'homeGear': {
      const slots = new Set(state.owned.map((id) => findItem(data, id)?.slot).filter((s) => s === 'strength' || s === 'smarts' || s === 'charm'));
      return count(slots.size, check.count);
    }
    case 'gig':
      return { done: state.gigDay >= 0 };
    case 'properties':
      return count(Object.keys(state.properties).length, check.count);
    case 'renovated':
      return count(Object.values(state.properties).filter((h) => h.renovated).length, check.count);
    case 'manager':
      return { done: state.manager };
    case 'fightsWon':
      return count(state.fightsWon, check.count);
    case 'vicBeaten':
      return count(state.vic.beaten, check.count);
  }
}

/** The next unfinished goals, in ledger order. */
export function activeGoals(state: GameState, data: GameData, howMany: number): Goal[] {
  return data.goals.filter((g) => !state.goals.includes(g.id)).slice(0, howMany);
}

/** Marks newly met goals as done and pays their rewards. */
export function checkGoals(state: GameState, data: GameData): { state: GameState; messages: string[] } {
  let next = state;
  const messages: string[] = [];
  for (const goal of data.goals) {
    if (next.goals.includes(goal.id) || !goalStatus(next, data, goal.check).done) continue;
    next = { ...next, goals: [...next.goals, goal.id] };
    messages.push(message(data, 'goalDone', { title: goal.title }));
    const paid = applyEffects(next, data, goal.reward);
    next = paid.state;
    messages.push(...paid.messages);
  }
  return { state: next, messages };
}
