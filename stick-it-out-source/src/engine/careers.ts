// Looking up careers, ranks and pay.
import type { Career, GameData, Rank } from './dataTypes';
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

/** Pay for one shift before tips: the rank's pay plus raises. */
export function shiftPay(rank: Rank, job: Job): number {
  return Math.round(rank.pay * (1 + job.raise));
}
