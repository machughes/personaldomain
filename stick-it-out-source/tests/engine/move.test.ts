import { describe, expect, it } from 'vitest';
import { move } from '../../src/engine/move';
import { doorOf, placeAtDoor } from '../../src/engine/town';
import { data, newGame, ok } from './fixtures';

const { walk, sprint } = data.balance.movement;

describe('move', () => {
  it('starts you at the bus station door', () => {
    const s = newGame();
    expect(placeAtDoor(data.town, s.x, s.y)).toBe('bus_station');
  });

  it('walking costs minutes and no energy', () => {
    const s = newGame();
    const { state } = ok(move(s, data, 'left'));
    expect([state.x, state.y]).toEqual([s.x - 1, s.y]);
    expect(state.minute).toBe(s.minute + walk.minutesPerTile);
    expect(state.energy).toBe(s.energy);
  });

  it('sprinting is faster but costs energy, and needs energy', () => {
    const s = newGame();
    const { state } = ok(move(s, data, 'left', 'sprint'));
    expect(state.minute).toBe(s.minute + sprint.minutesPerTile);
    expect(state.energy).toBe(s.energy - sprint.energyPerTile);
    expect(move({ ...s, energy: 0 }, data, 'left', 'sprint')).toEqual({
      ok: false,
      error: "You're too tired to sprint. Walking it is.",
    });
    expect(move({ ...s, energy: 0 }, data, 'left').ok).toBe(true);
  });

  it('cannot walk into buildings, trees, water or off the map, and that costs no time', () => {
    const s = newGame();
    expect(move(s, data, 'up')).toEqual({ ok: false, error: "Something's in the way." }); // the bus station
    expect(move({ ...s, x: 1, y: 1 }, data, 'up').ok).toBe(false); // tree border
    expect(move({ ...s, x: 2, y: 16 }, data, 'down').ok).toBe(true); // shore
    expect(move({ ...s, x: 3, y: 16 }, data, 'down').ok).toBe(false); // pond
  });

  it('warns once when you cross midnight', () => {
    const { messages } = ok(move({ ...newGame(), minute: 24 * 60 - 1 }, data, 'left'));
    expect(messages).toEqual(['It\'s past midnight. You need to be in bed by 2:00am.']);
  });

  it('passing out at 2am sends you home, next morning, groggy and robbed', () => {
    const s = { ...newGame(), minute: 26 * 60 - 1, cash: 100, energy: 40 };
    const { state, messages } = ok(move(s, data, 'left'));
    const home = doorOf(data.town, 'home')!;
    expect([state.x, state.y]).toEqual([home.x, home.y]);
    expect(state.day).toBe(1);
    expect(state.minute).toBe(6 * 60);
    expect(state.energy).toBe(75);
    expect(state.cash).toBe(100 - data.balance.passOut.cashLost);
    expect(messages[0]).toContain('You collapse on the sidewalk');
    expect(messages[1]).toContain('$20');
  });

  it('a broke pass-out loses nothing', () => {
    const { state, messages } = ok(move({ ...newGame(), minute: 26 * 60 - 1, cash: -5 }, data, 'left'));
    expect(state.cash).toBe(-5);
    expect(messages.join(' ')).not.toContain('wallet');
  });
});
