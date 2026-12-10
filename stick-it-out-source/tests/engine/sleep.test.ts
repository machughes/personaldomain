import { describe, expect, it } from 'vitest';
import { formatDate } from '../../src/engine/calendar';
import { sleep } from '../../src/engine/sleep';
import { at, data, newGame, ok } from './fixtures';

const rent = data.balance.home.rentPerMonth;

describe('sleep', () => {
  it('starts the next day at 6am with full energy and some health back', () => {
    const s = { ...at(newGame(), 'home'), minute: 22 * 60, energy: 10, health: 50 };
    const { state, messages } = ok(sleep(s, data));
    expect(state.day).toBe(1);
    expect(state.minute).toBe(6 * 60);
    expect(state.energy).toBe(state.maxEnergy);
    expect(state.health).toBe(70);
    expect(messages[0]).toContain('full energy');
  });

  it('gives less energy after a late night', () => {
    const { state, messages } = ok(sleep({ ...at(newGame(), 'home'), minute: 25 * 60, energy: 0 }, data));
    expect(state.energy).toBe(75);
    expect(messages[0]).toContain('groggy');
  });

  it('charges rent on the first morning of each month', () => {
    let s = { ...at(newGame(), 'home'), cash: 1000 };
    for (let i = 0; i < 9; i++) s = ok(sleep(s, data)).state;
    expect(s.cash).toBe(1000);
    const { state, messages } = ok(sleep(s, data));
    expect(formatDate(state.day, data.balance.calendar)).toBe('February 1, Year 1');
    expect(state.cash).toBe(1000 - rent);
    expect(messages).toContain("It's February in Brickton.");
  });

  it('lets rent push you into debt, and says so', () => {
    const { state, messages } = ok(sleep({ ...at(newGame(), 'home'), day: 9, cash: 20 }, data));
    expect(state.cash).toBe(20 - rent);
    expect(messages.at(-1)).toBe(`Rent day: $${rent}, and you couldn't cover it. You're $${rent - 20} in the hole.`);
  });

  it('only works at home', () => {
    expect(sleep(newGame(), data)).toEqual({ ok: false, error: "You can only sleep at home. Benches don't count." });
  });

  it('rolls over into a new year after December', () => {
    const { state, messages } = ok(sleep({ ...at(newGame(), 'home'), day: 119, cash: 1000 }, data));
    expect(formatDate(state.day, data.balance.calendar)).toBe('January 1, Year 2');
    expect(messages).toContain('Year 2 begins. Same town, slightly bigger you.');
  });

  it('charges rent 12 times a year', () => {
    let s = { ...at(newGame(), 'home'), cash: 10000 };
    for (let i = 0; i < 120; i++) s = ok(sleep(s, data)).state;
    expect(s.cash).toBe(10000 - 12 * rent);
  });
});
