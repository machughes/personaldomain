// Checks items.json: shop items, one slot each, with the field their slot uses.
import { ITEM_SLOTS, STAT_IDS } from './dataTypes';
import { Checker, itemLabel, type Obj } from './validateSchema';

/** What each slot's items must carry (and nothing from other slots). */
const SLOT_FIELDS: Record<(typeof ITEM_SLOTS)[number], string | null> = {
  vehicle: 'minutesPerTile',
  bed: 'maxEnergy',
  strength: 'sleepXp',
  smarts: 'sleepXp',
  charm: 'sleepXp',
  computer: null,
};
const EFFECT_FIELDS = ['minutesPerTile', 'maxEnergy', 'sleepXp'];

/** Also fills itemIds with the ids found, for reference checks. */
export function validateItems(raw: unknown, placeIds: ReadonlySet<string>, itemIds: Set<string>): string[] {
  const c = new Checker('items.json');
  const list = c.arr(raw, '', 1);
  if (!list) return c.errors;
  for (const id of c.ids(list)) itemIds.add(id);
  const tiers = new Set<string>();
  list.forEach((item, i) => {
    const path = itemLabel(item, i);
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'name', 'place', 'slot', 'tier', 'price', 'blurb', 'requires', ...EFFECT_FIELDS], 'field');
    c.str(o.name, `${path}.name`);
    c.str(o.blurb, `${path}.blurb`);
    c.oneOf(o.place, `${path}.place`, [...placeIds], 'place');
    c.num(o.price, `${path}.price`, { min: 1, integer: true });
    const slot = c.oneOf(o.slot, `${path}.slot`, ITEM_SLOTS, 'slot');
    const tier = c.num(o.tier, `${path}.tier`, { min: 1, integer: true });
    if (slot && tier !== null) {
      if (tiers.has(`${slot}:${tier}`)) c.fail(`${path}.tier`, `another ${slot} item already has tier ${tier}`);
      tiers.add(`${slot}:${tier}`);
    }
    if (o.requires !== undefined) statObject(c, o.requires, `${path}.requires`);
    if (!slot) return;
    const wanted = SLOT_FIELDS[slot];
    for (const field of EFFECT_FIELDS) {
      if (field === wanted && o[field] === undefined) c.fail(path, `${slot} items need "${field}"`);
      if (field !== wanted && o[field] !== undefined) c.fail(`${path}.${field}`, `doesn't apply to ${slot} items`);
    }
    if (o.minutesPerTile !== undefined) quarterMinutes(c, o.minutesPerTile, `${path}.minutesPerTile`);
    if (o.maxEnergy !== undefined) c.num(o.maxEnergy, `${path}.maxEnergy`, { min: 1, integer: true });
    if (o.sleepXp !== undefined) statObject(c, o.sleepXp, `${path}.sleepXp`);
  });
  return c.errors;
}

/** Movement minutes come in quarters, so clock sums stay exact. */
export function quarterMinutes(c: Checker, v: unknown, path: string): void {
  const n = c.num(v, path, { min: 0.25, max: 60 });
  if (n !== null && !Number.isInteger(n * 4)) c.fail(path, `${n} must be a multiple of 0.25`);
}

function statObject(c: Checker, raw: unknown, path: string): void {
  const o: Obj | null = c.obj(raw, path);
  if (!o) return;
  c.onlyKeys(o, path, STAT_IDS, 'stat');
  for (const [key, v] of Object.entries(o)) c.num(v, `${path}.${key}`, { min: 1, integer: true });
}
