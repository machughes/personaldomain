import { describe, expect, it } from 'vitest';
import type { RawGameData } from '../../src/engine/dataTypes';
import { rawData } from '../../src/engine/rawData';
import { loadGameData, validateGameData } from '../../src/engine/validate';

/** A deep copy of the shipped data that a test can break. */
function cloneData(): RawGameData {
  return structuredClone(rawData);
}

// Loosely typed handles into the clone, for breaking things.
type Any = Record<string, any>;

function expectError(data: RawGameData, ...fragments: string[]): void {
  const errors = validateGameData(data);
  const match = errors.find((e) => fragments.every((f) => e.includes(f)));
  expect(match, `expected an error containing ${JSON.stringify(fragments)}, got:\n${errors.join('\n')}`).toBeDefined();
}

describe('shipped data', () => {
  it('passes validation', () => {
    expect(validateGameData(rawData)).toEqual([]);
  });

  it('loads as typed GameData', () => {
    const result = loadGameData(rawData);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.traits.length).toBeGreaterThan(0);
  });
});

describe('validation catches broken data', () => {
  it('missing required field', () => {
    const d = cloneData();
    delete (d.events as Any[])[0]!.title;
    expectError(d, 'events.json', 'burst_pipe.title', 'missing');
  });

  it('wrong type', () => {
    const d = cloneData();
    (d.events as Any[])[0]!.choices[1].effects.mood = 'very sad';
    expectError(d, 'events.json', 'burst_pipe.choices[1].effects.mood', 'expected a number');
  });

  it('out-of-range value', () => {
    const d = cloneData();
    (d.archetypes as Any[])[0]!.traits.noise = { min: 10, max: 140 };
    expectError(d, 'tenantArchetypes.json', 'traits.noise.max', 'above the maximum 100');
  });

  it('range with min above max', () => {
    const d = cloneData();
    (d.properties as Any[])[0]!.units = { min: 4, max: 2 };
    expectError(d, 'properties.json', 'duplex.units', 'min (4) is greater than max (2)');
  });

  it('duplicate id', () => {
    const d = cloneData();
    const services = d.services as Any[];
    services[1]!.id = services[0]!.id;
    expectError(d, 'services.json', 'duplicate id');
  });

  it('archetype with an unknown trait, and one missing a trait', () => {
    const d = cloneData();
    const traits = (d.archetypes as Any[])[0]!.traits;
    traits.charisma = { min: 0, max: 50 };
    delete traits.loyalty;
    expectError(d, 'tenantArchetypes.json', 'unknown trait "charisma"');
    expectError(d, 'tenantArchetypes.json', 'missing a range for trait "loyalty"');
  });

  it('event that reveals an unknown trait', () => {
    const d = cloneData();
    (d.events as Any[])[1]!.choices[0].effects.revealTrait = 'juggling';
    expectError(d, 'events.json', 'revealTrait', 'unknown trait "juggling"');
  });

  it('event effect outside the fixed vocabulary', () => {
    const d = cloneData();
    (d.events as Any[])[0]!.choices[0].effects.happiness = 5;
    expectError(d, 'events.json', 'unknown effect "happiness"');
  });

  it('event with too few choices', () => {
    const d = cloneData();
    const ev = (d.events as Any[])[0]!;
    ev.choices = ev.choices.slice(0, 1);
    expectError(d, 'events.json', 'burst_pipe.choices', 'expected 2–4 items');
  });

  it('start neighborhood that does not exist', () => {
    const d = cloneData();
    (d.balance as Any).start.neighborhoodId = 'atlantis';
    expectError(d, 'balance.json', 'start.neighborhoodId', '"atlantis" is not in neighborhoods.json');
  });

  it('start property that is not tier 1', () => {
    const d = cloneData();
    (d.balance as Any).start.propertyTypeId = 'tower';
    expectError(d, 'balance.json', 'start.propertyTypeId', 'must be tier 1');
  });

  it('archetype neighborhood weight for an unknown neighborhood', () => {
    const d = cloneData();
    (d.archetypes as Any[])[0]!.neighborhoodWeights.downtown_abbey = 2;
    expectError(d, 'tenantArchetypes.json', 'unknown neighborhood "downtown_abbey"');
  });

  it('starting tenant archetype that does not exist', () => {
    const d = cloneData();
    (d.balance as Any).start.tenantArchetypeIds[1] = 'vampire';
    expectError(d, 'balance.json', 'start.tenantArchetypeIds[1]', '"vampire" is not in tenantArchetypes.json');
  });

  it('starting units that do not match the start property', () => {
    const d = cloneData();
    const start = (d.balance as Any).start;
    start.unitBedrooms = [2, 2, 2];
    start.tenantArchetypeIds.push('ghost');
    start.leaseTurns.push(4);
    expectError(d, 'balance.json', 'start.unitBedrooms', '3 units, but a duplex has 2–2');
    const d2 = cloneData();
    (d2.balance as Any).start.unitBedrooms[0] = 7;
    expectError(d2, 'balance.json', 'start.unitBedrooms[0]', 'outside');
  });

  it('starting lists with mismatched lengths', () => {
    const d = cloneData();
    (d.balance as Any).start.leaseTurns = [4];
    expectError(d, 'balance.json', 'one entry per unit');
  });

  it('mortgage milestones out of order', () => {
    const d = cloneData();
    (d.balance as Any).mortgage.progressMilestones = [10, 5];
    expectError(d, 'balance.json', 'progressMilestones', 'increasing order');
  });

  it('reports.json with a missing headline list or line label', () => {
    const d = cloneData();
    (d.reports as Any).headlines.quiet = [];
    delete (d.reports as Any).lines.maintenance;
    expectError(d, 'reports.json', 'headlines.quiet', 'at least 1');
    expectError(d, 'reports.json', 'lines.maintenance', 'missing');
  });

  it('seasons.json with a missing name or no headlines', () => {
    const d = cloneData();
    delete (d.seasons as Any[])[0]!.name;
    (d.seasons as Any[])[3]!.headlines = [];
    expectError(d, 'seasons.json', 'name', 'missing');
    expectError(d, 'seasons.json', 'headlines', 'at least 1');
  });

  it('a start season past the end of the year', () => {
    const d = cloneData();
    (d.balance as Any).start.season = 5;
    expectError(d, 'balance.json', 'start.season');
  });

  it('tax, purchase and property fields out of range or missing', () => {
    const d = cloneData();
    (d.balance as Any).tax.lateFeeFraction = -0.1;
    (d.balance as Any).purchase.downPaymentFraction = 1.5;
    delete (d.properties as Any[])[1]!.maintenancePerUnit;
    delete (d.properties as Any[])[1]!.unlockText;
    expectError(d, 'balance.json', 'tax.lateFeeFraction');
    expectError(d, 'balance.json', 'purchase.downPaymentFraction');
    expectError(d, 'properties.json', 'condo.maintenancePerUnit', 'missing');
    expectError(d, 'properties.json', 'condo.unlockText', 'missing');
  });

  it('a whole file of the wrong shape', () => {
    const d = cloneData();
    d.names = ['not', 'an', 'object'];
    expectError(d, 'names.json', 'expected an object');
  });

  it('reports every error at once, not just the first', () => {
    const d = cloneData();
    delete (d.events as Any[])[0]!.title;
    (d.services as Any[])[0]!.monthlyCostPerUnit = -5;
    expect(validateGameData(d).length).toBeGreaterThanOrEqual(2);
    expect(loadGameData(d).ok).toBe(false);
  });
});
