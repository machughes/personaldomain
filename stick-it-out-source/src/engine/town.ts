// The town map: what's at a tile, where you can walk, and how to get there.
import { TILES, type Building, type Point, type Town } from './dataTypes';

export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
} as const;
export type Direction = keyof typeof DIRECTIONS;

export function buildingAt(town: Town, x: number, y: number): Building | undefined {
  return town.buildings.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
}

export function isWalkable(town: Town, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= town.width || y >= town.height) return false;
  const ch = town.tiles[y]?.[x] as keyof typeof TILES | undefined;
  if (!ch || !TILES[ch]?.walkable) return false;
  return !buildingAt(town, x, y);
}

/** The place whose door is at this tile, if any. */
export function placeAtDoor(town: Town, x: number, y: number): string | undefined {
  return town.buildings.find((b) => b.door.x === x && b.door.y === y)?.place;
}

export function doorOf(town: Town, placeId: string): Point | undefined {
  return town.buildings.find((b) => b.place === placeId)?.door;
}

/**
 * Shortest walk from one tile to another (breadth-first, 4 directions).
 * Returns the tiles to step on, not including `from`; [] if already there;
 * null if there's no way through.
 */
export function findPath(town: Town, from: Point, to: Point): Point[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  if (!isWalkable(town, to.x, to.y)) return null;
  const key = (x: number, y: number): number => y * town.width + x;
  const cameFrom = new Map<number, number>([[key(from.x, from.y), -1]]);
  const queue: Point[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]!;
    for (const d of Object.values(DIRECTIONS)) {
      const x = p.x + d.x;
      const y = p.y + d.y;
      const k = key(x, y);
      if (cameFrom.has(k) || !isWalkable(town, x, y)) continue;
      cameFrom.set(k, key(p.x, p.y));
      if (x === to.x && y === to.y) return unwind(cameFrom, k, town.width);
      queue.push({ x, y });
    }
  }
  return null;
}

function unwind(cameFrom: Map<number, number>, end: number, width: number): Point[] {
  const path: Point[] = [];
  for (let k = end; cameFrom.get(k) !== -1; k = cameFrom.get(k)!) {
    path.push({ x: k % width, y: Math.floor(k / width) });
  }
  return path.reverse();
}

/** Where a tap on a tile should walk to: a building's door, or the tile itself. */
export function tapTarget(town: Town, x: number, y: number): Point | null {
  const b = buildingAt(town, x, y);
  if (b) return b.door;
  return isWalkable(town, x, y) ? { x, y } : null;
}
