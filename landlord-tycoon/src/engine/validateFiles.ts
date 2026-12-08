// Shape and range checks for each config file. Cross-file references are
// checked here too, using the ids gathered in Refs by validate.ts.
import {
  EVENT_CONDITION_KEYS,
  EVENT_FLAG_EFFECTS,
  EVENT_NUMBER_EFFECTS,
  EVENT_TRAIT_EFFECTS,
  SERVICE_EFFECT_KEYS,
  TRAIT_SYSTEMS,
} from './dataTypes';
import { type Checker, type NumberRules, itemLabel, join } from './validateSchema';

/** Ids and limits other files may refer to. Filled in as files are checked. */
export interface Refs {
  stat: NumberRules; // range for traits, mood, condition, reputation
  traitIds: string[];
  neighborhoodIds: string[];
  propertyTypeIds: string[];
  tiers: number[];
}

/** Runs check on every item of an array file, with a path label per item. */
function eachItem(c: Checker, raw: unknown, minLength: number, check: (o: Record<string, unknown>, at: string) => void): void {
  const items = c.arr(raw, '', minLength);
  if (!items) return;
  c.ids(items);
  items.forEach((item, i) => {
    const at = itemLabel(item, i);
    const o = c.obj(item, at);
    if (o) check(o, at);
  });
}

export function checkBalance(c: Checker, raw: unknown, refs: Refs): void {
  const b = c.obj(raw, '');
  if (!b) return;
  const limits = c.obj(b.limits, 'limits');
  if (limits) {
    const statMin = c.num(limits.statMin, 'limits.statMin', { integer: true });
    const statMax = c.num(limits.statMax, 'limits.statMax', { integer: true });
    if (statMin !== null && statMax !== null) {
      if (statMin >= statMax) c.fail('limits', 'statMin must be below statMax');
      else refs.stat = { min: statMin, max: statMax };
    }
    const credMin = c.num(limits.creditScoreMin, 'limits.creditScoreMin', { integer: true, min: 0 });
    const credMax = c.num(limits.creditScoreMax, 'limits.creditScoreMax', { integer: true, min: 0 });
    if (credMin !== null && credMax !== null && credMin >= credMax) {
      c.fail('limits', 'creditScoreMin must be below creditScoreMax');
    }
    c.num(limits.historyMonths, 'limits.historyMonths', { integer: true, min: 1 });
    c.num(limits.tenantMemorySize, 'limits.tenantMemorySize', { integer: true, min: 1 });
  }

  const start = c.obj(b.start, 'start');
  if (start) {
    c.str(start.playerName, 'start.playerName');
    c.num(start.cash, 'start.cash');
    const cred = limits ? { min: Number(limits.creditScoreMin), max: Number(limits.creditScoreMax) } : {};
    c.num(start.creditScore, 'start.creditScore', { integer: true, ...cred });
    c.num(start.reputation, 'start.reputation', refs.stat);
    c.num(start.propertyCondition, 'start.propertyCondition', refs.stat);
    c.num(start.year, 'start.year', { integer: true, min: 1 });
    c.num(start.month, 'start.month', { integer: true, min: 1, max: 12 });
    c.str(start.propertyTypeId, 'start.propertyTypeId');
    c.str(start.neighborhoodId, 'start.neighborhoodId');
  }

  const economy = c.obj(b.economy, 'economy');
  if (economy) {
    for (const key of ['mortgageInterestRateAnnual', 'propertyTaxRateAnnual', 'insuranceRateAnnual']) {
      c.num(economy[key], join('economy', key), { min: 0, max: 1 });
    }
  }

  const property = c.obj(b.property, 'property');
  if (property) c.range(property.streetNumber, 'property.streetNumber', { integer: true, min: 1 });
}

/** Reference checks for balance.json that need the other files' ids. */
export function checkBalanceRefs(c: Checker, raw: unknown, refs: Refs, tierOfType: Map<string, number>): void {
  const start = (raw as { start?: Record<string, unknown> } | null)?.start;
  if (!start) return;
  if (typeof start.neighborhoodId === 'string' && !refs.neighborhoodIds.includes(start.neighborhoodId)) {
    c.fail('start.neighborhoodId', `"${start.neighborhoodId}" is not in neighborhoods.json`);
  }
  if (typeof start.propertyTypeId === 'string') {
    const tier = tierOfType.get(start.propertyTypeId);
    if (tier === undefined) c.fail('start.propertyTypeId', `"${start.propertyTypeId}" is not in properties.json`);
    else if (tier !== 1) c.fail('start.propertyTypeId', `"${start.propertyTypeId}" is tier ${tier}; the start property must be tier 1`);
  }
}

export function checkProperties(c: Checker, raw: unknown, refs: Refs, tierOfType: Map<string, number>): void {
  eachItem(c, raw, 1, (p, at) => {
    c.str(p.name, join(at, 'name'));
    c.str(p.description, join(at, 'description'));
    const tier = c.num(p.tier, join(at, 'tier'), { integer: true, min: 1 });
    if (tier !== null && typeof p.id === 'string') tierOfType.set(p.id, tier);
    c.range(p.units, join(at, 'units'), { integer: true, min: 1 });
    c.range(p.bedrooms, join(at, 'bedrooms'), { integer: true, min: 0 });
    c.num(p.basePrice, join(at, 'basePrice'), { min: 1 });
    c.num(p.rentPerBedroom, join(at, 'rentPerBedroom'), { min: 0 });
    c.num(p.upkeepPerUnitMonthly, join(at, 'upkeepPerUnitMonthly'), { min: 0 });
    c.str(p.unitLabelTemplate, join(at, 'unitLabelTemplate'));
    c.str(p.nameTemplate, join(at, 'nameTemplate'));
    const unlock = c.obj(p.unlock, join(at, 'unlock'));
    if (unlock) {
      c.num(unlock.netWorth, join(at, 'unlock.netWorth'), { min: 0 });
      c.num(unlock.reputation, join(at, 'unlock.reputation'), refs.stat);
    }
  });
  refs.tiers = [...new Set(tierOfType.values())].sort((a, b) => a - b);
  refs.propertyTypeIds = [...tierOfType.keys()];
  if (!refs.tiers.includes(1)) c.fail('', 'needs at least one tier 1 property type to start the game with');
}

export function checkNeighborhoods(c: Checker, raw: unknown, refs: Refs): void {
  const o = c.obj(raw, '');
  if (!o) return;
  const city = c.obj(o.city, 'city');
  if (city) {
    c.str(city.name, 'city.name');
    c.str(city.description, 'city.description');
  }
  const items = c.arr(o.neighborhoods, 'neighborhoods', 1);
  if (!items) return;
  refs.neighborhoodIds = c.ids(items, 'neighborhoods');
  items.forEach((item, i) => {
    const at = itemLabel(item, i, 'neighborhoods');
    const n = c.obj(item, at);
    if (!n) return;
    c.str(n.name, join(at, 'name'));
    c.str(n.description, join(at, 'description'));
    c.num(n.rentMultiplier, join(at, 'rentMultiplier'), { min: 0.01 });
    c.num(n.valueMultiplier, join(at, 'valueMultiplier'), { min: 0.01 });
    c.num(n.applicantQuality, join(at, 'applicantQuality'), refs.stat);
  });
}

export function checkTraits(c: Checker, raw: unknown, refs: Refs): void {
  const items = c.arr(raw, '', 1);
  if (!items) return;
  refs.traitIds = c.ids(items);
  items.forEach((item, i) => {
    const at = itemLabel(item, i);
    const t = c.obj(item, at);
    if (!t) return;
    c.str(t.name, join(at, 'name'));
    c.str(t.description, join(at, 'description'));
    const affects = c.arr(t.affects, join(at, 'affects'), 1);
    affects?.forEach((s, j) => c.oneOf(s, join(at, `affects[${j}]`), TRAIT_SYSTEMS, 'system'));
  });
}

export function checkArchetypes(c: Checker, raw: unknown, refs: Refs): void {
  eachItem(c, raw, 1, (a, at) => {
    c.str(a.name, join(at, 'name'));
    c.str(a.description, join(at, 'description'));
    c.num(a.spawnWeight, join(at, 'spawnWeight'), { min: 0.0001 });
    c.range(a.income, join(at, 'income'), { min: 0 });
    const tiers = c.arr(a.tiers, join(at, 'tiers'), 1);
    tiers?.forEach((t, j) => {
      const tier = c.num(t, join(at, `tiers[${j}]`), { integer: true });
      if (tier !== null && !refs.tiers.includes(tier)) {
        c.fail(join(at, `tiers[${j}]`), `tier ${tier} has no property type in properties.json`);
      }
    });
    const traits = c.obj(a.traits, join(at, 'traits'));
    if (traits) {
      c.onlyKeys(traits, join(at, 'traits'), refs.traitIds, 'trait');
      for (const id of refs.traitIds) {
        if (traits[id] === undefined) c.fail(join(at, 'traits'), `missing a range for trait "${id}"`);
        else c.range(traits[id], join(at, `traits.${id}`), refs.stat);
      }
    }
    if (a.neighborhoodWeights !== undefined) {
      const w = c.obj(a.neighborhoodWeights, join(at, 'neighborhoodWeights'));
      if (w) {
        c.onlyKeys(w, join(at, 'neighborhoodWeights'), refs.neighborhoodIds, 'neighborhood');
        for (const [k, v] of Object.entries(w)) c.num(v, join(at, `neighborhoodWeights.${k}`), { min: 0 });
      }
    }
  });
}

export function checkEvents(c: Checker, raw: unknown, refs: Refs): void {
  eachItem(c, raw, 1, (e, at) => {
    c.str(e.title, join(at, 'title'));
    c.num(e.weight, join(at, 'weight'), { min: 0.0001 });
    if (Array.isArray(e.text)) {
      c.arr(e.text, join(at, 'text'), 1)?.forEach((s, j) => c.str(s, join(at, `text[${j}]`)));
    } else {
      c.str(e.text, join(at, 'text'));
    }
    const cond = c.obj(e.conditions, join(at, 'conditions'));
    if (cond) {
      c.onlyKeys(cond, join(at, 'conditions'), EVENT_CONDITION_KEYS, 'condition');
      for (const [k, v] of Object.entries(cond)) c.num(v, join(at, `conditions.${k}`));
    }
    const choices = c.arr(e.choices, join(at, 'choices'), 2, 4);
    choices?.forEach((ch, j) => {
      const cAt = join(at, `choices[${j}]`);
      const choice = c.obj(ch, cAt);
      if (!choice) return;
      c.str(choice.label, join(cAt, 'label'));
      const eff = c.obj(choice.effects, join(cAt, 'effects'));
      if (!eff) return;
      const known = [...EVENT_NUMBER_EFFECTS, ...EVENT_TRAIT_EFFECTS, ...EVENT_FLAG_EFFECTS];
      c.onlyKeys(eff, join(cAt, 'effects'), known, 'effect');
      for (const k of EVENT_NUMBER_EFFECTS) if (eff[k] !== undefined) c.num(eff[k], join(cAt, `effects.${k}`));
      for (const k of EVENT_FLAG_EFFECTS) if (eff[k] !== undefined) c.bool(eff[k], join(cAt, `effects.${k}`));
      for (const k of EVENT_TRAIT_EFFECTS) {
        if (eff[k] !== undefined) c.oneOf(eff[k], join(cAt, `effects.${k}`), refs.traitIds, 'trait');
      }
    });
  });
}

export function checkServices(c: Checker, raw: unknown, refs: Refs): void {
  eachItem(c, raw, 1, (s, at) => {
    c.str(s.name, join(at, 'name'));
    c.str(s.description, join(at, 'description'));
    const tier = c.num(s.requiredTier, join(at, 'requiredTier'), { integer: true });
    if (tier !== null && !refs.tiers.includes(tier)) {
      c.fail(join(at, 'requiredTier'), `tier ${tier} has no property type in properties.json`);
    }
    c.num(s.monthlyCostPerUnit, join(at, 'monthlyCostPerUnit'), { min: 0 });
    c.num(s.rentCeilingBonus, join(at, 'rentCeilingBonus'), { min: 0, max: 1 });
    const eff = c.obj(s.effects, join(at, 'effects'));
    if (eff) {
      c.onlyKeys(eff, join(at, 'effects'), SERVICE_EFFECT_KEYS, 'service effect');
      for (const [k, v] of Object.entries(eff)) c.num(v, join(at, `effects.${k}`));
    }
  });
}

export function checkNames(c: Checker, raw: unknown): void {
  const n = c.obj(raw, '');
  if (!n) return;
  for (const key of ['first', 'last', 'streets']) {
    const list = c.arr(n[key], key, 1);
    list?.forEach((s, i) => c.str(s, `${key}[${i}]`));
    if (list && new Set(list).size !== list.length) c.fail(key, 'contains duplicate names');
  }
}
