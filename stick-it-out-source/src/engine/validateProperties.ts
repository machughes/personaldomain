// Checks properties.json: each property is a place with a building in town.json.
import { Checker, itemLabel } from './validateSchema';

export function validateProperties(raw: unknown, placeIds: ReadonlySet<string>, buildingPlaces: ReadonlySet<string>): string[] {
  const c = new Checker('properties.json');
  const list = c.arr(raw, '', 1);
  if (!list) return c.errors;
  c.ids(list);
  list.forEach((item, i) => {
    const path = itemLabel(item, i);
    const o = c.obj(item, path);
    if (!o) return;
    c.onlyKeys(o, path, ['id', 'price', 'rent', 'listAt', 'renovation'], 'field');
    if (typeof o.id === 'string') {
      if (!placeIds.has(o.id)) c.fail(`${path}.id`, `needs a place with the same id in places.json`);
      if (!buildingPlaces.has(o.id)) c.fail(`${path}.id`, `needs a building in town.json`);
    }
    const price = c.num(o.price, `${path}.price`, { min: 1, integer: true });
    const rent = c.num(o.rent, `${path}.rent`, { min: 1, integer: true });
    if (price !== null && rent !== null && rent >= price) c.fail(`${path}.rent`, 'should be far less than the price');
    c.num(o.listAt, `${path}.listAt`, { min: 0, integer: true });
    const reno = c.obj(o.renovation, `${path}.renovation`);
    if (reno) {
      c.onlyKeys(reno, `${path}.renovation`, ['cost', 'rent', 'text'], 'field');
      c.num(reno.cost, `${path}.renovation.cost`, { min: 1, integer: true });
      c.num(reno.rent, `${path}.renovation.rent`, { min: 1, integer: true });
      c.str(reno.text, `${path}.renovation.text`);
    }
  });
  return c.errors;
}

/** balance.properties, checked with the rest of balance.json. */
export function validatePropertyBalance(c: Checker, raw: unknown): void {
  const p = c.obj(raw, 'properties');
  if (!p) return;
  c.onlyKeys(p, 'properties', ['buyMinutes', 'collectMinutes', 'renovateMinutes', 'manager'], 'field');
  for (const key of ['buyMinutes', 'collectMinutes', 'renovateMinutes']) c.num(p[key], `properties.${key}`, { min: 0, integer: true });
  const m = c.obj(p.manager, 'properties.manager');
  if (!m) return;
  c.onlyKeys(m, 'properties.manager', ['fee', 'cut', 'hireMinutes'], 'field');
  c.num(m.fee, 'properties.manager.fee', { min: 0, integer: true });
  c.num(m.cut, 'properties.manager.cut', { min: 0, max: 1 });
  c.num(m.hireMinutes, 'properties.manager.hireMinutes', { min: 0, integer: true });
}
