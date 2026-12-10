import { describe, expect, it } from 'vitest';
import { act } from '../../src/engine/actions';
import { carrying, findProduct, sellPrice, spotAt } from '../../src/engine/dealing';
import { parseSave, SAVE_FORMAT } from '../../src/engine/save';
import { vicBuys } from '../../src/engine/vic';
import { Rng } from '../../src/engine/rng';
import type { GameState } from '../../src/engine/types';
import { at, data, newGame, ok } from './fixtures';

const night = (s: GameState): GameState => ({ ...s, minute: 19 * 60, cash: 1000 });
const buy = (s: GameState, product: string, qty: number) => act(at(s, 'alley'), data, { type: 'buyStash', product, qty });

describe('the alley contact', () => {
  it('only deals after dark, to people with low enough karma', () => {
    expect(buy({ ...newGame(), cash: 1000 }, 'giggle_beans', 1).ok).toBe(false);
    expect(buy({ ...night(newGame()), karma: 50 }, 'giggle_beans', 1)).toEqual({ ok: false, error: data.messages.text.contactRefuses });
    const s = ok(buy(night(newGame()), 'giggle_beans', 3)).state;
    expect(s.stash).toEqual({ giggle_beans: 3 });
    expect(s.cash).toBe(1000 - 60);
  });

  it('limits what you can carry', () => {
    const s = ok(buy(night(newGame()), 'giggle_beans', 8)).state;
    expect(carrying(s)).toBe(8);
    expect(buy(s, 'moon_taffy', 3).ok).toBe(false);
    expect(buy(s, 'moon_taffy', 2).ok).toBe(true);
  });
});

describe('selling', () => {
  it('sells the whole stack at a spot for the day’s price, adding heat and costing karma', () => {
    const s0 = { ...at(night(newGame()), 'lakeside'), stash: { giggle_beans: 5 }, market: { lakeside: { giggle_beans: 1.2 } } };
    const spot = spotAt(data, 'lakeside')!;
    const each = sellPrice(s0, data, spot, findProduct(data, 'giggle_beans')!);
    const beans = findProduct(data, "giggle_beans")!;
    expect(each).toBe(Math.round(beans.street * spot.bias.giggle_beans! * 1.2 * (1 + data.balance.dealing.charmPerLevel)));
    const s = ok(act(s0, data, { type: 'sellStash', product: 'giggle_beans' })).state;
    expect(s.stash.giggle_beans).toBeUndefined();
    expect(s.karma).toBe(s0.karma + data.balance.dealing.karmaPerSale);
    // Either a clean sale (heat up, cash up) or a bust (fine, heat reset).
    if (s.heat === beans.heat * 5) expect(s.cash).toBe(s0.cash + each * 5);
  });

  it('refuses when you have nothing or you are not at a spot', () => {
    const s = at(night(newGame()), 'lakeside');
    expect(act(s, data, { type: 'sellStash', product: 'giggle_beans' }).ok).toBe(false);
    expect(act({ ...at(s, 'gym'), stash: { giggle_beans: 1 } }, data, { type: 'sellStash', product: 'giggle_beans' }).ok).toBe(false);
  });

  it('gets you busted sooner or later when the heat is high, and jailed when it is very high', () => {
    let busted = false;
    for (let seed = 1; seed < 40 && !busted; seed++) {
      const s0 = { ...at(night(newGame()), 'fountain'), rngState: seed, heat: 200, stash: { zoom_gum: 1, moon_taffy: 2 } };
      const r = ok(act(s0, data, { type: 'sellStash', product: 'zoom_gum' }));
      if (!r.messages.some((m) => m.includes("Fine:"))) continue;
      busted = true;
      expect(r.state.stash).toEqual({});
      expect(r.state.day).toBe(s0.day + 1);
    }
    expect(busted).toBe(true);
  });

  it('can get you mugged into a street fight', () => {
    let mugged = false;
    for (let seed = 1; seed < 200 && !mugged; seed++) {
      const s0 = { ...at(night(newGame()), 'bus_plaza'), rngState: seed, stash: { giggle_beans: 1, moon_taffy: 1 } };
      const s = ok(act(s0, data, { type: 'sellStash', product: 'giggle_beans' })).state;
      if (s.fight) {
        mugged = true;
        expect(s.fight.source).toBe('street');
      }
    }
    expect(mugged).toBe(true);
  });
});

describe('overnight', () => {
  it('cools the heat and moves the prices', () => {
    const s = ok(act({ ...at(newGame(), 'home'), heat: 30 }, data, { type: 'sleep' })).state;
    expect(s.heat).toBe(30 - data.balance.dealing.heatDecay);
    for (const spot of data.dealing.spots) {
      for (const p of data.dealing.products) {
        const m = s.market[spot.place]![p.id]!;
        expect(m).toBeGreaterThanOrEqual(0.7);
        expect(m).toBeLessThanOrEqual(1.3);
      }
    }
  });
});

describe('Vic Rentmore', () => {
  const rich = (): GameState => ({ ...newGame(), cash: 50000, peakCash: 50000 });

  it('shows up when you buy your first house', () => {
    const r = ok(act(at(rich(), 'brick_9'), data, { type: 'buyProperty', property: 'brick_9' }));
    expect(r.state.vic.active).toBe(true);
    expect(r.messages.join(' ')).toContain('Vic Rentmore');
  });

  it('snaps up listed houses you have not bought, then flips them at a markup', () => {
    const s0 = { ...rich(), vic: { ...rich().vic, active: true }, properties: { brick_9: { mailbox: 0, renovated: false } } };
    const always = { ...data, balance: { ...data.balance, vic: { ...data.balance.vic, buyChance: 1 } } };
    const r = vicBuys(s0, always, new Rng(1));
    expect(r.state.vic.houses.brick_9).toBeUndefined();
    expect(Object.keys(r.state.vic.houses).length).toBe(data.properties.length - 1);
    const id = 'elm_18';
    expect(act(at(r.state, id), data, { type: 'buyProperty', property: id }).ok).toBe(false);
    const later = { ...r.state, day: r.state.day + data.balance.vic.resaleDays };
    const bought = ok(act(at(later, id), data, { type: 'buyProperty', property: id })).state;
    const price = data.properties.find((p) => p.id === id)!.price;
    expect(bought.cash).toBe(later.cash - Math.round(price * data.balance.vic.markup));
    expect(bought.vic.houses[id]).toBeUndefined();
  });

  it('can be fought at the bar once you are strong enough, then lies low', () => {
    const s0 = { ...at(rich(), 'bar'), vic: { active: true, houses: {}, beaten: 0, lastFight: -1 } };
    expect(act(s0, data, { type: 'challengeVic' }).ok).toBe(false);
    let s = ok(act({ ...s0, stats: { ...s0.stats, strength: 40 } }, data, { type: 'challengeVic' })).state;
    for (let i = 0; i < 100 && s.fight; i++) s = ok(act(s, data, { type: 'fight', move: 'punch' })).state;
    expect(s.vic.beaten).toBe(1);
    expect(s.vic.lastFight).toBe(s.day);
    expect(act(s, data, { type: 'challengeVic' }).ok).toBe(false);
    expect(vicBuys(s, data, new Rng(1)).messages[0]).toContain('lying low');
  });
});

describe('saves from before fights', () => {
  it('upgrade with no fight, no heat and a quiet Vic', () => {
    const v5: Record<string, unknown> = { ...newGame(), version: 5 };
    for (const k of ['fight', 'fightsWon', 'heat', 'stash', 'market', 'vic']) delete v5[k];
    const r = parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 5, savedAt: 0, state: v5 }), data);
    expect(r.ok && r.state).toMatchObject({ fight: null, heat: 0, stash: {}, vic: { active: false }, version: 6 });
  });

  it('reject unknown products and opponents', () => {
    const bad = { ...newGame(), stash: { candy_corn: 1 } };
    expect(parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 6, savedAt: 0, state: bad }), data).ok).toBe(false);
    const bad2 = { ...newGame(), fight: { opponent: 'nobody', health: 1, round: 0, source: 'bar', last: [] } };
    expect(parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 6, savedAt: 0, state: bad2 }), data).ok).toBe(false);
  });
});
