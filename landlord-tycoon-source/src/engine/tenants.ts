// Tenant generation. Mood and screening join this file in Milestone 4.
import type { GameData } from './dataTypes';
import type { Rng } from './rng';
import type { Gender, Tenant } from './types';

export interface TenantSpec {
  id: string;
  archetypeId: string;
  moveInTurn: number;
  usedNames?: string[]; // current tenants' names; a new tenant avoids sharing their last name
}

/** Rolls a new tenant from an archetype: name, traits within the archetype's ranges, income. */
export function generateTenant(rng: Rng, data: GameData, spec: TenantSpec): Tenant {
  const archetype = data.archetypes.find((a) => a.id === spec.archetypeId);
  if (!archetype) throw new Error(`generateTenant: unknown archetype "${spec.archetypeId}"`);

  const traits: Record<string, number> = {};
  for (const trait of data.traits) {
    const range = archetype.traits[trait.id];
    if (!range) throw new Error(`generateTenant: archetype "${archetype.id}" has no range for "${trait.id}"`);
    traits[trait.id] = rng.int(range.min, range.max);
  }

  const { name, gender } = rollName(rng, data, spec.usedNames ?? []);
  return {
    id: spec.id,
    name,
    gender,
    age: rng.int(archetype.age.min, archetype.age.max),
    job: rng.pick(archetype.jobs),
    quirk: rng.pick(archetype.quirks),
    archetypeId: archetype.id,
    traits,
    revealedTraits: [],
    mood: data.balance.tenants.startingMood,
    income: rng.int(archetype.income.min, archetype.income.max),
    turnsLate: 0,
    owed: 0,
    memory: [],
    moveInTurn: spec.moveInTurn,
  };
}

/** Picks an archetype that lives in this tier, weighted by spawnWeight and the neighborhood's weight for it. */
export function pickArchetype(rng: Rng, data: GameData, tier: number, neighborhoodId: string): string {
  const candidates = data.archetypes.filter((a) => a.tiers.includes(tier));
  const pool = candidates.length > 0 ? candidates : data.archetypes;
  return rng.weightedPick(pool, (a) => a.spawnWeight * (a.neighborhoodWeights?.[neighborhoodId] ?? 1)).id;
}

function rollName(rng: Rng, data: GameData, used: string[]): { name: string; gender: Gender } {
  const first = rng.pick(data.names.first);
  // Prefer a last name nobody else has, so neighbors don't read as relatives.
  // Falls back to the full pool once every last name is taken (large buildings).
  const usedLast = new Set(used.map((n) => n.split(' ').at(-1)));
  const fresh = data.names.last.filter((l) => !usedLast.has(l));
  return { name: `${first.name} ${rng.pick(fresh.length > 0 ? fresh : data.names.last)}`, gender: first.gender };
}

/** "Priya Okafor" → "PO". Used for avatars. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase())
    .slice(0, 2)
    .join('');
}
