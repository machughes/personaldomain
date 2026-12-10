import { describe, expect, it } from 'vitest';
import { act } from '../../src/engine/actions';
import { beginFight, findOpponent, pickOpponent } from '../../src/engine/fights';
import { itemPrice, findItem } from '../../src/engine/items';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { chooseEventOption } from '../../src/engine/workEvents';
import { at, data, newGame, ok } from './fixtures';

const strong = (s: GameState, strength: number): GameState => ({ ...s, stats: { ...s.stats, strength } });
const fighting = (s: GameState, id: string): GameState => beginFight(s, findOpponent(data, id)!, 'bar');

/** Punches until the fight ends; returns the final result's state and messages. */
function slug(s: GameState) {
  let messages: string[] = [];
  for (let i = 0; i < 200 && s.fight; i++) {
    const r = ok(act(s, data, { type: 'fight', move: 'punch' }));
    s = r.state;
    messages = r.messages;
  }
  return { state: s, messages };
}

describe('bar fights', () => {
  it('start at the bar with someone your size, and block other actions until done', () => {
    expect(act(newGame(), data, { type: 'barFight' }).ok).toBe(false);
    const s = ok(act(at(newGame(), 'bar'), data, { type: 'barFight' })).state;
    expect(s.fight?.source).toBe('bar');
    expect(findOpponent(data, s.fight!.opponent)!.where).toBe('bar');
    expect(s.karma).toBe(newGame().karma + data.balance.fights.barKarma);
    expect(act(s, data, { type: 'sleep' })).toEqual({ ok: false, error: data.messages.text.inFight });
  });

  it('pick an opponent whose level range fits, or the closest one', () => {
    const rng = new Rng(5);
    expect(pickOpponent(data, rng, 'bar', 1).id).toBe('darts_dave');
    expect(pickOpponent(data, rng, 'bar', 500).id).toBe('the_accountant');
  });

  it('pay cash, Strength XP and a win when you knock them out', () => {
    const s0 = fighting(strong(at(newGame(), 'bar'), 30), 'darts_dave');
    const { state, messages } = slug(s0);
    expect(state.fight).toBeNull();
    expect(state.fightsWon).toBe(1);
    expect(state.cash).toBeGreaterThanOrEqual(s0.cash + 10);
    expect(state.xp.strength + state.stats.strength).toBeGreaterThan(s0.xp.strength + 30);
    expect(messages.some((m) => m.includes('You win'))).toBe(true);
    expect(state.minute).toBeGreaterThan(s0.minute);
  });

  it('send you to the clinic when you lose: cash taken, a bill, three hours and low health', () => {
    const s0 = { ...fighting(at(newGame(), 'bar'), 'the_accountant'), cash: 200, minute: 10 * 60 };
    const { state, messages } = slug(s0);
    const b = data.balance.fights;
    expect(state.fight).toBeNull();
    expect(state.health).toBe(b.wakeHealth);
    expect(state.cash).toBe(200 - Math.min(b.loseCashMax, Math.floor(200 * b.loseCashShare)) - b.clinicBill);
    expect(state.minute).toBeGreaterThanOrEqual(s0.minute + b.loseMinutes);
    expect(messages.at(-1)).toContain('Brickton Clinic');
  });

  it('wake you at home the next morning when the clinic runs past bedtime', () => {
    const s0 = { ...fighting(at(newGame(), 'bar'), 'the_accountant'), minute: 24 * 60 };
    const { state } = slug(s0);
    expect(state.day).toBe(s0.day + 1);
    expect(state.health).toBeGreaterThanOrEqual(data.balance.fights.wakeHealth);
  });

  it('let you run, sometimes', () => {
    let s = fighting(strong(at(newGame(), 'bar'), 20), 'darts_dave');
    for (let i = 0; i < 30 && s.fight; i++) s = ok(act(s, data, { type: 'fight', move: 'run' })).state;
    expect(s.fight).toBeNull();
    expect(s.fightsWon).toBe(0);
  });

  it('blocking takes less damage than trading punches', () => {
    const s0 = { ...fighting(at(newGame(), 'bar'), 'big_lou'), rngState: 42 };
    const blocked = ok(act(s0, data, { type: 'fight', move: 'block' })).state;
    const punched = ok(act(s0, data, { type: 'fight', move: 'punch' })).state;
    expect(blocked.health).toBeGreaterThan(punched.health);
  });
});

describe('getting hurt', () => {
  it('keeps you off shifts and out of fights below the health floor', () => {
    const hired = { ...ok(act(at(newGame(), 'diner'), data, { type: 'apply', career: 'diner' })).state, minute: 7 * 60, health: 20 };
    const r = act(hired, data, { type: 'work' });
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain('too banged up to work');
    expect(act(at(hired, 'bar'), data, { type: 'barFight' }).ok).toBe(false);
  });

  it('heals with first aid from the store', () => {
    const s = ok(act({ ...at(newGame(), 'store'), health: 25 }, data, { type: 'activity', id: 'store_first_aid' })).state;
    expect(s.health).toBe(65);
  });
});

describe('work events that turn into fights', () => {
  it('start the fight when you pick that choice', () => {
    const s = { ...newGame(), pendingEvent: 'rowdy_guy' };
    const r = ok(chooseEventOption(s, data, 1));
    expect(r.state.fight).toMatchObject({ opponent: 'list_guy', source: 'work' });
  });
});

describe('karma and prices', () => {
  it('good karma gets a discount, bad karma pays more', () => {
    const bed = findItem(data, data.items[0]!.id)!;
    const s = newGame();
    expect(itemPrice({ ...s, karma: 0 }, data, bed)).toBe(bed.price);
    expect(itemPrice({ ...s, karma: 100 }, data, bed)).toBe(Math.round(bed.price * 0.9));
    expect(itemPrice({ ...s, karma: -100 }, data, bed)).toBe(Math.round(bed.price * 1.1));
  });
});
