// Applicants for empty units, rent levels, and whether an applicant can afford a unit.
// Gender and age are rolled for display only: nothing here or in rentRoll.ts reads them.
import type { GameData } from './dataTypes';
import { findNeighborhood, findType, unitRent } from './properties';
import type { Rng } from './rng';
import { generateTenant, pickArchetype } from './tenants';
import type { Applicant, GameState, Property, Tenant, Unit } from './types';

/** What the unit would rent for at market rate. */
export function marketRent(property: Property, unit: Unit, data: GameData): number {
  return unitRent(findType(data, property.typeId), findNeighborhood(data, property.location), unit.bedrooms);
}

/** The rent for a unit at a rent level (Low, Market, High). */
export function rentAtLevel(property: Property, unit: Unit, levelId: string, data: GameData): number {
  const level = data.balance.rentLevels.find((l) => l.id === levelId);
  if (!level) throw new Error(`Unknown rent level "${levelId}" (run validate-data)`);
  return Math.round(marketRent(property, unit, data) * level.multiplier);
}

/** Rent as a share of a tenant's income per season (0.3 = 30%). */
export function rentShare(rent: number, tenant: Pick<Tenant, 'income'>): number {
  return tenant.income > 0 ? rent / tenant.income : Infinity;
}

export function canAfford(rent: number, tenant: Pick<Tenant, 'income'>, data: GameData): boolean {
  return rentShare(rent, tenant) <= data.balance.rent.maxAffordableShare;
}

/** One line of history: from the band matching their real reliability, or, sometimes, a misleading one. */
function historyLine(rng: Rng, data: GameData, reliability: number): string {
  const bands = data.applicants.historyBands;
  const honest = bands.find((b) => reliability >= b.minReliability) ?? bands.at(-1)!;
  const misleading = rng.chance(data.balance.applicants.misleadingHistoryChance);
  const others = bands.filter((b) => b !== honest);
  const band = misleading && others.length > 0 ? rng.pick(others) : honest;
  return rng.pick(band.lines);
}

/**
 * Rolls balance.applicants.perUnit applicants for an empty unit. At least one
 * can afford the unit's current rent, so the unit can always be filled.
 */
export function rollApplicants(
  rng: Rng,
  data: GameData,
  state: GameState,
  property: Property,
  unit: Unit,
): { applicants: Applicant[]; counter: number } {
  const tier = findType(data, property.typeId).tier;
  const used = Object.values(state.tenants).map((t) => t.name);
  const out: Applicant[] = [];
  let counter = state.counters.applicant;

  const roll = (): Tenant => {
    counter++;
    return generateTenant(rng, data, {
      id: `a${counter}`,
      archetypeId: pickArchetype(rng, data, tier, property.location),
      moveInTurn: state.turn,
      usedNames: [...used, ...out.map((a) => a.tenant.name)],
    });
  };

  const affordable = () => out.some((a) => canAfford(unit.rent, a.tenant, data));
  const perUnit = data.balance.applicants.perUnit;
  const rerolls = 20; // tries to find someone who can afford the unit before nudging their income
  for (let i = 0; i < perUnit; i++) {
    let tenant = roll();
    if (i === perUnit - 1 && !affordable()) {
      for (let t = 0; t < rerolls && !canAfford(unit.rent, tenant, data); t++) tenant = roll();
      if (!canAfford(unit.rent, tenant, data)) {
        tenant = { ...tenant, income: Math.ceil(unit.rent / data.balance.rent.maxAffordableShare) };
      }
    }
    out.push({
      id: tenant.id,
      unitId: unit.id,
      tenant,
      history: historyLine(rng, data, tenant.traits.reliability ?? 0),
      arrivedTurn: state.turn,
    });
  }
  return { applicants: out, counter };
}

/** Replaces the applicants for the given empty units with a fresh set each. */
export function refreshApplicants(state: GameState, data: GameData, rng: Rng, unitIds: string[]): GameState {
  let next = state;
  for (const property of state.properties) {
    for (const unit of property.units) {
      if (!unitIds.includes(unit.id) || unit.tenantId) continue;
      const fresh = rollApplicants(rng, data, next, property, unit);
      next = {
        ...next,
        applicants: [...next.applicants.filter((a) => a.unitId !== unit.id), ...fresh.applicants],
        counters: { ...next.counters, applicant: fresh.counter },
      };
    }
  }
  return next;
}

/** Ids of every empty unit the player owns. */
export function emptyUnitIds(state: GameState): string[] {
  return state.properties.flatMap((p) => p.units.filter((u) => !u.tenantId).map((u) => u.id));
}
