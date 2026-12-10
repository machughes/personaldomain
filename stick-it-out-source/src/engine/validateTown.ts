// Checks town.json: tile rows, buildings, doors, and that every door can be
// reached on foot from where you start.
import { TILES, type Town } from './dataTypes';
import { findPath, isWalkable } from './town';
import { Checker, itemLabel, type Obj } from './validateSchema';

export function validateTown(raw: unknown, placeIds: ReadonlySet<string>): string[] {
  const c = new Checker('town.json');
  const root = c.obj(raw, '');
  if (!root) return c.errors;
  c.onlyKeys(root, '', ['width', 'height', 'start', 'tiles', 'buildings'], 'field');
  const width = c.num(root.width, 'width', { min: 4, max: 200, integer: true });
  const height = c.num(root.height, 'height', { min: 4, max: 200, integer: true });
  if (width === null || height === null) return c.errors;

  const rows = c.arr(root.tiles, 'tiles', height, height);
  rows?.forEach((row, y) => {
    const r = c.str(row, `tiles[${y}]`);
    if (r === null) return;
    if (r.length !== width) c.fail(`tiles[${y}]`, `has ${r.length} tiles, expected ${width}`);
    for (const ch of r) {
      if (!(ch in TILES)) c.fail(`tiles[${y}]`, `unknown tile "${ch}" (known: ${Object.keys(TILES).join(' ')})`);
    }
  });

  const inBounds = (p: Obj | null, path: string): boolean => {
    if (!p) return false;
    const x = c.num(p.x, `${path}.x`, { min: 0, max: width - 1, integer: true });
    const y = c.num(p.y, `${path}.y`, { min: 0, max: height - 1, integer: true });
    return x !== null && y !== null;
  };
  inBounds(c.obj(root.start, 'start'), 'start');

  const list = c.arr(root.buildings, 'buildings', 1) ?? [];
  const seenPlaces = new Set<string>();
  list.forEach((item, i) => {
    const path = itemLabel(item, i, 'buildings');
    const b = c.obj(item, path);
    if (!b) return;
    c.onlyKeys(b, path, ['place', 'x', 'y', 'w', 'h', 'door'], 'field');
    const place = c.oneOf(b.place, `${path}.place`, [...placeIds], 'place');
    if (place !== null) {
      if (seenPlaces.has(place)) c.fail(`${path}.place`, `"${place}" already has a building`);
      seenPlaces.add(place);
    }
    inBounds(b, path);
    c.num(b.w, `${path}.w`, { min: 1, integer: true });
    c.num(b.h, `${path}.h`, { min: 1, integer: true });
    inBounds(c.obj(b.door, `${path}.door`), `${path}.door`);
  });
  for (const id of placeIds) if (!seenPlaces.has(id)) c.fail('buildings', `place "${id}" has no building`);
  if (c.errors.length > 0) return c.errors;

  // Structure is sound; now check how the pieces fit together.
  const town = raw as Town;
  const blocked = (x: number, y: number): boolean => !TILES[town.tiles[y]![x] as keyof typeof TILES].walkable;
  town.buildings.forEach((b, i) => {
    const path = `buildings › ${b.place}`;
    if (b.x + b.w > width || b.y + b.h > height) c.fail(path, 'runs off the edge of the map');
    for (let y = b.y; y < Math.min(b.y + b.h, height); y++) {
      for (let x = b.x; x < Math.min(b.x + b.w, width); x++) {
        if (blocked(x, y)) c.fail(path, `sits on a tree or water at ${x},${y}`);
        town.buildings.forEach((o, j) => {
          if (j > i && x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h) c.fail(path, `overlaps ${o.place}`);
        });
      }
    }
    const { x, y } = b.door;
    const touches = x >= b.x - 1 && x <= b.x + b.w && y >= b.y - 1 && y <= b.y + b.h;
    const diagonal = (x === b.x - 1 || x === b.x + b.w) && (y === b.y - 1 || y === b.y + b.h);
    if (!touches || diagonal) c.fail(`${path}.door`, 'must be the tile right next to the building');
    if (blocked(x, y)) c.fail(`${path}.door`, 'is on a tree or water');
  });
  if (c.errors.length > 0) return c.errors;

  if (!isWalkable(town, town.start.x, town.start.y)) {
    c.fail('start', 'is not a walkable tile');
    return c.errors;
  }
  for (const b of town.buildings) {
    if (!findPath(town, town.start, b.door)) c.fail(`buildings › ${b.place}.door`, "can't be reached on foot from start");
  }
  return c.errors;
}
