// Save checks for the Milestone 7 fields: a fight in progress, heat, the stash, prices and Vic.
import type { GameData } from './dataTypes';
import type { Checker, Obj } from './validateSchema';

const SOURCES = ['bar', 'street', 'work', 'vic'];

export function checkStreet(c: Checker, s: Obj, data: GameData): void {
  if (s.fight !== null) {
    const f = c.obj(s.fight, 'fight');
    if (f) {
      c.onlyKeys(f, 'fight', ['opponent', 'health', 'round', 'source', 'last'], 'field');
      const id = c.str(f.opponent, 'fight.opponent');
      if (id !== null && !data.opponents.some((o) => o.id === id)) c.fail('fight.opponent', `unknown opponent "${id}"`);
      c.num(f.health, 'fight.health', { min: 0, integer: true });
      c.num(f.round, 'fight.round', { min: 0, integer: true });
      const src = c.str(f.source, 'fight.source');
      if (src !== null && !SOURCES.includes(src)) c.fail('fight.source', `unknown source "${src}"`);
      c.arr(f.last, 'fight.last')?.forEach((line, i) => c.str(line, `fight.last[${i}]`));
    }
  }
  c.num(s.fightsWon, 'fightsWon', { min: 0, integer: true });
  c.num(s.heat, 'heat', { min: 0, integer: true });
  const productIds = data.dealing.products.map((p) => p.id);
  const stash = c.obj(s.stash, 'stash');
  if (stash) {
    c.onlyKeys(stash, 'stash', productIds, 'product');
    for (const id of Object.keys(stash)) c.num(stash[id], `stash.${id}`, { min: 0, integer: true });
  }
  const market = c.obj(s.market, 'market');
  if (market) {
    c.onlyKeys(market, 'market', data.dealing.spots.map((sp) => sp.place), 'spot');
    for (const [place, raw] of Object.entries(market)) {
      const m = c.obj(raw, `market.${place}`);
      if (!m) continue;
      c.onlyKeys(m, `market.${place}`, productIds, 'product');
      for (const id of Object.keys(m)) c.num(m[id], `market.${place}.${id}`, { min: 0 });
    }
  }
  const vic = c.obj(s.vic, 'vic');
  if (vic) {
    c.onlyKeys(vic, 'vic', ['active', 'houses', 'beaten', 'lastFight'], 'field');
    c.bool(vic.active, 'vic.active');
    c.num(vic.beaten, 'vic.beaten', { min: 0, integer: true });
    c.num(vic.lastFight, 'vic.lastFight', { min: -1, integer: true });
    const houses = c.obj(vic.houses, 'vic.houses');
    for (const [id, day] of Object.entries(houses ?? {})) {
      if (!data.properties.some((p) => p.id === id)) c.fail(`vic.houses.${id}`, `unknown property "${id}"`);
      c.num(day, `vic.houses.${id}`, { min: 0, integer: true });
    }
  }
}
