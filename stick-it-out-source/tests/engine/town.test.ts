import { describe, expect, it } from 'vitest';
import { buildingAt, findPath, isWalkable, placeAtDoor, tapTarget } from '../../src/engine/town';
import { data } from './fixtures';

const town = data.town;

describe('town', () => {
  it('has a building with a reachable door for every place', () => {
    for (const place of data.places) {
      const b = town.buildings.find((x) => x.place === place.id);
      expect(b, place.id).toBeDefined();
      expect(findPath(town, town.start, b!.door), place.id).not.toBeNull();
      expect(placeAtDoor(town, b!.door.x, b!.door.y)).toBe(place.id);
    }
  });

  it('knows which tiles are walkable', () => {
    const home = town.buildings.find((b) => b.place === 'home')!;
    expect(isWalkable(town, home.x, home.y)).toBe(false);
    expect(buildingAt(town, home.x, home.y)?.place).toBe('home');
    expect(isWalkable(town, 0, 0)).toBe(false);
    expect(isWalkable(town, -1, 5)).toBe(false);
    expect(isWalkable(town, town.start.x, town.start.y)).toBe(true);
  });

  it('finds the shortest path, step by step', () => {
    const path = findPath(town, { x: 1, y: 6 }, { x: 5, y: 6 })!;
    expect(path).toEqual([
      { x: 2, y: 6 },
      { x: 3, y: 6 },
      { x: 4, y: 6 },
      { x: 5, y: 6 },
    ]);
    expect(findPath(town, town.start, town.start)).toEqual([]);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!;
      const b = path[i]!;
      expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBe(1);
    }
  });

  it('returns null when the target is blocked', () => {
    expect(findPath(town, town.start, { x: 0, y: 0 })).toBeNull();
  });

  it('turns a tap on a building into its door', () => {
    const gym = town.buildings.find((b) => b.place === 'gym')!;
    expect(tapTarget(town, gym.x + 1, gym.y + 1)).toEqual(gym.door);
    expect(tapTarget(town, 0, 0)).toBeNull();
    expect(tapTarget(town, 1, 6)).toEqual({ x: 1, y: 6 });
  });
});
