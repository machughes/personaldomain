import { describe, expect, it } from 'vitest';
import { act } from '../../src/engine/actions';
import { parseSave, SAVE_FORMAT } from '../../src/engine/save';
import type { GameState } from '../../src/engine/types';
import { at, data, newGame, ok } from './fixtures';

const wealthy = (cash = 20000): GameState => ({ ...newGame(), cash, peakCash: cash });
const buyAt = (s: GameState, id: string, where = id): GameState =>
  ok(act(at(s, where), data, { type: 'buyProperty', property: id })).state;
/** Sleeps until the next first-of-the-month morning. */
function untilRentDay(s: GameState): GameState {
  do {
    s = ok(act(at(s, 'home'), data, { type: 'sleep' })).state;
  } while (s.day % data.balance.calendar.daysPerMonth !== 0);
  return s;
}

describe('buying property', () => {
  it('goes on the market once your cash has reached its listing level', () => {
    const s = { ...newGame(), cash: 5000 };
    expect(act(at(s, 'brick_9'), data, { type: 'buyProperty', property: 'brick_9' })).toEqual({
      ok: false,
      error: "9 Brick Row isn't for sale yet.",
    });
    // Any action that leaves you with more cash raises your peak.
    const moved = ok(act(s, data, { type: 'move', dir: 'left' })).state;
    expect(moved.peakCash).toBe(5000);
    expect(ok(act(at(moved, 'brick_9'), data, { type: 'buyProperty', property: 'brick_9' })).state.properties).toEqual({
      brick_9: { mailbox: 0, renovated: false },
    });
  });

  it('can be bought at the door or at the realty office, once', () => {
    const atRealty = buyAt(wealthy(), 'pond_3', 'realty');
    expect(atRealty.cash).toBe(20000 - 2600);
    expect(atRealty.minute).toBe(newGame().minute + data.balance.properties.buyMinutes);
    expect(act(at(atRealty, 'pond_3'), data, { type: 'buyProperty', property: 'pond_3' })).toEqual({
      ok: false,
      error: '3 Pond Lane is already yours.',
    });
    expect(act(at(wealthy(), 'gym'), data, { type: 'buyProperty', property: 'pond_3' }).ok).toBe(false);
  });
});

describe('rent', () => {
  it('piles up in the mailbox each month, with no cap, until you collect it', () => {
    let s = buyAt(wealthy(), 'brick_9');
    s = untilRentDay(s);
    expect(s.properties.brick_9?.mailbox).toBe(110);
    s = untilRentDay(s);
    expect(s.properties.brick_9?.mailbox).toBe(220);
    const r = ok(act(at(s, 'brick_9'), data, { type: 'collectRent', property: 'brick_9' }));
    expect(r.state.cash).toBe(s.cash + 220);
    expect(r.state.properties.brick_9?.mailbox).toBe(0);
    expect(r.messages).toEqual(['You empty the mailbox at 9 Brick Row: $220 in rent.']);
    expect(act(r.state, data, { type: 'collectRent', property: 'brick_9' }).ok).toBe(false);
  });

  it('a renovation raises the rent once', () => {
    let s = buyAt(wealthy(), 'brick_9');
    s = ok(act(s, data, { type: 'renovate', property: 'brick_9' })).state;
    expect(s.cash).toBe(20000 - 1800 - 600);
    expect(act(s, data, { type: 'renovate', property: 'brick_9' })).toEqual({
      ok: false,
      error: '9 Brick Row has already been renovated.',
    });
    s = untilRentDay(s);
    expect(s.properties.brick_9?.mailbox).toBe(150);
  });

  it("can't touch a property you don't own", () => {
    expect(act(at(wealthy(), 'elm_18'), data, { type: 'collectRent', property: 'elm_18' })).toEqual({
      ok: false,
      error: "18 Elm Street isn't yours.",
    });
  });

  it('the manager deposits rent minus a cut, so you never walk to the mailbox', () => {
    let s = buyAt(wealthy(), 'brick_9');
    s = buyAt(s, 'elm_18');
    expect(act(at(wealthy(), 'realty'), data, { type: 'hireManager' })).toEqual({
      ok: false,
      error: "You'll need to own a property first.",
    });
    s = ok(act(at(s, 'realty'), data, { type: 'hireManager' })).state;
    expect(s.manager).toBe(true);
    const before = s.cash;
    s = untilRentDay(s);
    const rent = 110 + 210;
    expect(s.cash - before).toBe(Math.round(rent * 0.85) - data.balance.home.rentPerMonth);
    expect(s.properties.brick_9?.mailbox).toBe(0);
  });
});

describe('saves from before properties', () => {
  it('upgrade with nothing owned and peak cash at today’s cash', () => {
    const v2: Record<string, unknown> = { ...newGame(), version: 2, cash: 900 };
    delete v2.properties;
    delete v2.manager;
    delete v2.peakCash;
    const r = parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 2, savedAt: 0, state: v2 }), data);
    expect(r.ok && r.state).toMatchObject({ properties: {}, manager: false, peakCash: 900, version: 6 });
  });
});
