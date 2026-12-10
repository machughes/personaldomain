// Checks fights.json, dealing.json and their balance.json sections.
import { Checker, itemLabel, type Obj } from './validateSchema';

const WHERE = ['bar', 'street', 'special'];

export function validateOpponents(raw: unknown): string[] {
  const c = new Checker('fights.json');
  const list = c.arr(raw, '', 1);
  if (!list) return c.errors;
  c.ids(list);
  const seen = new Set<string>();
  list.forEach((item, i) => {
    const path = itemLabel(item, i);
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'name', 'intro', 'strength', 'health', 'power', 'cash', 'xp', 'where', 'level'], 'field');
    c.str(o.name, `${path}.name`);
    c.str(o.intro, `${path}.intro`);
    c.num(o.strength, `${path}.strength`, { min: 1, integer: true });
    c.num(o.health, `${path}.health`, { min: 1, integer: true });
    c.num(o.power, `${path}.power`, { min: 1, integer: true });
    c.num(o.xp, `${path}.xp`, { min: 0, integer: true });
    pair(c, o.cash, `${path}.cash`, 0);
    pair(c, o.level, `${path}.level`, 1);
    const where = c.str(o.where, `${path}.where`);
    if (where !== null) {
      if (!WHERE.includes(where)) c.fail(`${path}.where`, `must be one of ${WHERE.join(', ')}`);
      seen.add(where);
    }
  });
  for (const w of ['bar', 'street']) if (!seen.has(w)) c.fail('', `needs at least one "${w}" opponent`);
  if (!list.some((o) => (o as Obj | null)?.id === 'vic')) c.fail('', 'needs an opponent with id "vic"');
  return c.errors;
}

/** A [min, max] pair of whole numbers. */
function pair(c: Checker, v: unknown, path: string, min: number): void {
  const a = c.arr(v, path, 2, 2);
  if (!a) return;
  const lo = c.num(a[0], `${path}[0]`, { min, integer: true });
  const hi = c.num(a[1], `${path}[1]`, { min, integer: true });
  if (lo !== null && hi !== null && hi < lo) c.fail(path, 'max is below min');
}

export function validateDealing(raw: unknown, placeIds: ReadonlySet<string>): string[] {
  const c = new Checker('dealing.json');
  const root = c.obj(raw, '');
  if (!root) return c.errors;
  c.onlyKeys(root, '', ['contact', 'products', 'spots'], 'field');
  const contact = c.str(root.contact, 'contact');
  if (contact !== null && !placeIds.has(contact)) c.fail('contact', `unknown place "${contact}"`);
  const products = c.arr(root.products, 'products', 1) ?? [];
  const productIds = new Set(c.ids(products, 'products'));
  products.forEach((item, i) => {
    const path = itemLabel(item, i, 'products');
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'name', 'blurb', 'cost', 'street', 'heat'], 'field');
    c.str(o.name, `${path}.name`);
    c.str(o.blurb, `${path}.blurb`);
    const cost = c.num(o.cost, `${path}.cost`, { min: 1, integer: true });
    const street = c.num(o.street, `${path}.street`, { min: 1, integer: true });
    if (cost !== null && street !== null && street <= cost) c.fail(`${path}.street`, 'must be more than the cost');
    c.num(o.heat, `${path}.heat`, { min: 0, integer: true });
  });
  const spots = c.arr(root.spots, 'spots', 1) ?? [];
  const spotPlaces = new Set<string>();
  spots.forEach((item, i) => {
    const path = `spots[${i}]`;
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['place', 'bias'], 'field');
    const place = c.str(o.place, `${path}.place`);
    if (place !== null) {
      if (!placeIds.has(place)) c.fail(`${path}.place`, `unknown place "${place}"`);
      if (place === contact) c.fail(`${path}.place`, "can't be the contact's place");
      if (spotPlaces.has(place)) c.fail(`${path}.place`, `"${place}" is listed twice`);
      spotPlaces.add(place);
    }
    const bias = c.obj(o.bias, `${path}.bias`);
    if (!bias) return;
    c.onlyKeys(bias, `${path}.bias`, [...productIds], 'product');
    for (const id of productIds) c.num(bias[id], `${path}.bias.${id}`, { min: 0.1, max: 3 });
  });
  return c.errors;
}

const SECTIONS: Record<string, Record<string, { min?: number; max?: number; integer?: boolean }>> = {
  fights: {
    punchBase: { min: 1 }, punchPerStrength: { min: 0 }, luck: { min: 0, max: 0.9 }, blockTaken: { min: 0, max: 1 },
    counterChance: { min: 0, max: 1 }, runBase: { min: 0, max: 1 }, runPerLevel: { min: 0, max: 1 },
    roundMinutes: { min: 1, integer: true }, roundEnergy: { min: 0, integer: true }, loseCashShare: { min: 0, max: 1 },
    loseCashMax: { min: 0, integer: true }, clinicBill: { min: 0, integer: true }, loseMinutes: { min: 0, integer: true },
    wakeHealth: { min: 1, integer: true }, overkill: { min: 0 }, tooFarChance: { min: 0, max: 1 },
    tooFarKarma: { max: 0, integer: true }, barKarma: { max: 0, integer: true }, barMinutes: { min: 0, integer: true },
  },
  health: { workMin: { min: 0, integer: true } },
  dealing: {
    carry: { min: 1, integer: true }, contactHour: { min: 0, max: 30, integer: true }, maxKarma: { integer: true },
    karmaPerSale: { max: 0, integer: true }, marketSwing: { min: 0, max: 0.9 }, charmPerLevel: { min: 0, max: 0.1 },
    charmCap: { min: 0, max: 1 }, heatDecay: { min: 0, integer: true }, bustPerHeat: { min: 0, max: 0.05 },
    fineBase: { min: 0, integer: true }, finePerHeat: { min: 0, integer: true }, heatAfterBust: { min: 0, integer: true },
    jailHeat: { min: 1, integer: true }, muggingChance: { min: 0, max: 1 }, sellMinutes: { min: 0, integer: true },
    buyMinutes: { min: 0, integer: true },
  },
  vic: {
    buyChance: { min: 0, max: 1 }, resaleDays: { min: 1, integer: true }, markup: { min: 1, max: 3 },
    fightLevel: { min: 1, integer: true }, rematchDays: { min: 1, integer: true },
  },
};

/** balance.fights, health, dealing, vic and karmaPrices, checked with the rest of balance.json. */
export function validateStreetBalance(c: Checker, root: Obj): void {
  for (const [name, fields] of Object.entries(SECTIONS)) {
    const o = c.obj(root[name], name);
    if (!o) continue;
    c.onlyKeys(o, name, Object.keys(fields), 'field');
    for (const [key, rules] of Object.entries(fields)) c.num(o[key], `${name}.${key}`, rules);
  }
  c.num(root.karmaPrices, 'karmaPrices', { min: 0, max: 0.5 });
}
