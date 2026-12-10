// Looking up careers, ranks and pay.
import { STAT_IDS, type Balance, type Career, type GameData, type Rank, type Stats } from './dataTypes';
import type { Job } from './types';

export function findCareer(data: GameData, id: string): Career | undefined {
  return data.careers.find((c) => c.id === id);
}

export function careersAt(data: GameData, placeId: string): Career[] {
  return data.careers.filter((c) => c.place === placeId);
}

export function currentRank(data: GameData, job: Job): Rank | undefined {
  return findCareer(data, job.career)?.ranks[job.rank];
}

/**
 * Performance pay: being better than the rank asks pays. Each level above a
 * required stat adds `performancePerLevel`, up to `performanceCap`. Ranks with
 * no stat requirements have no bonus.
 */
export function performanceBonus(rank: Rank, stats: Stats, balance: Balance): number {
  let above = 0;
  for (const stat of STAT_IDS) {
    const need = rank.requires[stat];
    if (need !== undefined) above += Math.max(0, stats[stat] - need);
  }
  return Math.min(balance.jobs.performanceCap, above * balance.jobs.performancePerLevel);
}

/** Pay for one shift before tips: the rank's pay plus raises and performance pay. */
export function shiftPay(rank: Rank, job: Job, stats: Stats, data: GameData): number {
  return Math.round(rank.pay * (1 + job.raise + performanceBonus(rank, stats, data.balance)));
}

/** True if the clock is past this career's latest on-time start. */
export function isLate(career: Career, minute: number): boolean {
  return minute > career.lateHour * 60;
}
