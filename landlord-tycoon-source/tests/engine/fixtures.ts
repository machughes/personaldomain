import { acceptApplicant, startGame } from '../../src/engine/actions';
import { canAfford } from '../../src/engine/applicants';
import { rawData } from '../../src/engine/rawData';
import { createNewGame } from '../../src/engine/state';
import type { GameState } from '../../src/engine/types';
import { loadGameData } from '../../src/engine/validate';

const loaded = loadGameData(rawData);
if (!loaded.ok) throw new Error(`Shipped data invalid:\n${loaded.errors.join('\n')}`);

/** The shipped, validated game data. */
export const data = loaded.data;

/** Accepts the first affordable applicant for every empty unit. */
export function fillUnits(state: GameState): GameState {
  let next = state;
  for (const unit of next.properties.flatMap((p) => p.units)) {
    if (unit.tenantId) continue;
    const pick = next.applicants.find((a) => a.unitId === unit.id && canAfford(unit.rent, a.tenant, data));
    if (!pick) throw new Error(`no affordable applicant for ${unit.id}`);
    const r = acceptApplicant(next, data, pick.id);
    if (!r.ok) throw new Error(r.error);
    next = r.state;
  }
  return next;
}

/** A game past move-in day: every unit filled, phase 'playing'. */
export function startedGame(seed: number, startId = 'eastgate', playerName?: string): GameState {
  const r = startGame(fillUnits(createNewGame(data, { seed, startId, playerName })));
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

/** Makes every tenant certain to pay (reliability 100, plenty of income), for tests about other systems. */
export function reliableTenants(state: GameState): GameState {
  const tenants = Object.fromEntries(
    Object.entries(state.tenants).map(([id, t]) => [
      id,
      { ...t, income: 1e6, traits: { ...t.traits, reliability: 100, incomeStability: 100 } },
    ]),
  );
  return { ...state, tenants };
}
