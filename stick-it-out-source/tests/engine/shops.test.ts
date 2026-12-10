import { describe, expect, it } from 'vitest';
import { act } from '../../src/engine/actions';
import { hasItem } from '../../src/engine/items';
import { moveCost } from '../../src/engine/travel';
import type { GameState } from '../../src/engine/types';
import { at, data, newGame, ok } from './fixtures';

const rich = (s: GameState = newGame()): GameState => ({ ...s, cash: 10000 });
const buy = (s: GameState, item: string, place: string): GameState =>
  ok(act(at(s, place), data, { type: 'buy', item })).state;

describe('buying things', () => {
  it('costs cash and time, and fills the slot', () => {
    const s = rich();
    const r = ok(act(at(s, 'bike_shop'), data, { type: 'buy', item: 'skateboard' }));
    expect(r.state.cash).toBe(10000 - 120);
    expect(r.state.minute).toBe(s.minute + data.balance.shopping.buyMinutes);
    expect(r.state.owned).toEqual(['skateboard']);
    expect(r.messages[0]).toBe('You buy the skateboard for $120.');
  });

  it('replaces the old item when you upgrade, and refuses a downgrade', () => {
    let s = buy(rich(), 'skateboard', 'bike_shop');
    const up = ok(act(at(s, 'bike_shop'), data, { type: 'buy', item: 'bike' }));
    expect(up.state.owned).toEqual(['bike']);
    expect(up.messages).toContain('Your old skateboard goes out with the trash.');
    s = up.state;
    expect(hasItem(s, data, 'skateboard')).toBe(true);
    expect(act(at(s, 'bike_shop'), data, { type: 'buy', item: 'skateboard' })).toEqual({
      ok: false,
      error: 'You already own the ten-speed bike, which is as good or better.',
    });
  });

  it('needs the cash, the stats, and to be at the shop', () => {
    expect(act(at(newGame(), 'bike_shop'), data, { type: 'buy', item: 'bike' }).ok).toBe(false);
    expect(act(at({ ...rich(), stats: { strength: 1, smarts: 1, charm: 1 } }, 'bike_shop'), data, { type: 'buy', item: 'scooter' })).toEqual({
      ok: false,
      error: 'You need Smarts 1/6 for this.',
    });
    expect(act(at(rich(), 'gym'), data, { type: 'buy', item: 'bike' }).ok).toBe(false);
  });

  it('a better bed raises max energy', () => {
    let s = buy(rich(), 'foam_mattress', 'store');
    expect(s.maxEnergy).toBe(115);
    s = buy(s, 'real_bed', 'store');
    expect(s.maxEnergy).toBe(135);
  });
});

describe('getting around', () => {
  it('vehicles cut the minutes per tile and cost no energy', () => {
    expect(moveCost(newGame(), data, 'walk').minutesPerTile).toBe(3);
    const s = buy(rich(), 'bike', 'bike_shop');
    expect(moveCost(s, data, 'walk')).toMatchObject({ minutesPerTile: 1, energyPerTile: 0 });
    expect(moveCost(s, data, 'sprint')).toMatchObject({ minutesPerTile: 1, energyPerTile: 0 });
  });

  it('a caffeinated sprint still beats a skateboard', () => {
    const s = buy(rich(), 'skateboard', 'bike_shop');
    expect(moveCost(s, data, 'walk').minutesPerTile).toBe(1.75);
    const caffeinated = { ...s, coffeeCups: 1 };
    expect(moveCost(caffeinated, data, 'sprint')).toMatchObject({ minutesPerTile: 1.5, energyPerTile: 1 });
  });

  it('moving keeps fractional minutes exact and shows whole minutes', () => {
    let s = buy({ ...rich(), stats: { strength: 1, smarts: 6, charm: 1 } }, 'scooter', 'bike_shop');
    const start = s.minute;
    for (let i = 0; i < 4; i++) {
      const r = act(s, data, { type: 'move', dir: i % 2 ? 'left' : 'right' });
      s = ok(r).state;
    }
    expect(s.minute).toBe(start + 3);
  });
});

describe('coffee', () => {
  it('restores energy, speeds up walking, and is limited per day', () => {
    let s = at({ ...newGame(), energy: 50 }, 'cafe');
    const first = ok(act(s, data, { type: 'activity', id: 'cafe_drip' }));
    expect(first.state.energy).toBe(65);
    expect(first.messages.some((m) => m.includes('walk faster'))).toBe(true);
    expect(moveCost(first.state, data, 'walk').minutesPerTile).toBe(2.25);
    s = ok(act(first.state, data, { type: 'activity', id: 'cafe_drip' })).state;
    expect(act(s, data, { type: 'activity', id: 'cafe_drip' })).toEqual({
      ok: false,
      error: "Your hands are shaking. That's enough coffee for today.",
    });
    const slept = ok(act(at(s, 'home'), data, { type: 'sleep' })).state;
    expect(slept.coffeeCups).toBe(0);
  });
});

describe('home gear', () => {
  it('trains you each night you go to bed', () => {
    let s = buy(rich(), 'weight_bench', 'store');
    s = buy(s, 'bookshelf', 'store');
    const r = ok(act(at(s, 'home'), data, { type: 'sleep' }));
    expect(r.state.stats.strength).toBe(2); // 20 XP: level 1 → 2 at 20
    expect(r.state.xp.smarts).toBe(8);
    expect(r.messages).toContain('Your stuff at home trained you overnight.');
  });

  it('does nothing when you pass out instead', () => {
    let s = buy(rich(), 'weight_bench', 'store');
    s = { ...at(s, 'gym'), minute: data.balance.clock.dayEndHour * 60 - 1 };
    const r = ok(act(s, data, { type: 'move', dir: 'down' }));
    expect(r.state.day).toBe(1);
    expect(r.state.xp.strength).toBe(0);
    expect(r.state.stats.strength).toBe(1);
  });
});

describe('the computer', () => {
  const smart = (s: GameState): GameState => ({ ...s, stats: { ...s.stats, smarts: 12 } });

  const evening = (s: GameState): GameState => ({ ...s, minute: data.balance.gigs.startHour * 60 });
  const gig = { type: 'activity', id: 'gig_bugfix' } as const;

  it('is needed for evening gigs and online classes', () => {
    const s = at(evening(smart(rich())), 'home');
    expect(act(s, data, gig)).toEqual({ ok: false, error: "You need the used laptop for this." });
    const withLaptop = at({ ...buy(s, 'laptop', 'electronics'), minute: s.minute }, 'home');
    const r = ok(act(withLaptop, data, gig));
    expect(r.state.cash).toBe(withLaptop.cash + 25);
    expect(r.state.xp.smarts).toBe(8);
    expect(ok(act(withLaptop, data, { type: 'activity', id: 'home_online_class' })).state.xp.smarts).toBe(25);
  });

  it('gigs are evening work, one a night, on top of a day job', () => {
    let s = at(buy(smart(rich()), 'laptop', 'electronics'), 'home');
    expect(act(s, data, gig)).toEqual({ ok: false, error: 'Clients only send gigs after your shift or after 6:00pm.' });
    s = ok(act(at(s, 'diner'), data, { type: 'apply', career: 'diner' })).state;
    s = ok(act(s, data, { type: 'work' })).state;
    s = answerEvent(s);
    s = at(evening(s), 'home');
    const first = ok(act(s, data, gig)).state;
    expect(first.job?.career).toBe('diner');
    expect(act(first, data, { type: 'activity', id: 'gig_app' })).toEqual({
      ok: false,
      error: "You've done tonight's gig. Clients will have more tomorrow evening.",
    });
    const tomorrow = ok(act(first, data, { type: 'sleep' })).state;
    expect(act(evening(tomorrow), data, gig).ok).toBe(true);
  });

  it('better gigs need the workstation', () => {
    const s = at(evening({ ...buy(smart(rich()), 'laptop', 'electronics'), stats: { strength: 1, smarts: 20, charm: 10 } }), 'home');
    expect(act(s, data, { type: 'activity', id: 'gig_client' })).toEqual({
      ok: false,
      error: "You need the workstation for this.",
    });
  });

  it('the crypto gamble is decided by the saved dice, and pays back by outcome', () => {
    const s = at(buy(smart(rich()), 'laptop', 'electronics'), 'home');
    const a = ok(act(s, data, { type: 'activity', id: 'home_crypto' }));
    const b = ok(act(s, data, { type: 'activity', id: 'home_crypto' }));
    expect(a).toEqual(b);
    expect(a.state.rngState).not.toBe(s.rngState);
    const results = new Set<number>();
    let t = s;
    for (let i = 0; i < 40; i++) {
      const r = ok(act({ ...t, minute: s.minute, doneToday: [] }, data, { type: 'activity', id: 'home_crypto' }));
      results.add(r.state.cash - t.cash);
      t = r.state;
    }
    expect([...results].sort((x, y) => x - y)).toEqual([-50, -10, 25, 150]);
  });

  it('crypto is once a day, and the limit resets in the morning', () => {
    const s = at(buy(smart(rich()), 'laptop', 'electronics'), 'home');
    const once = ok(act(s, data, { type: 'activity', id: 'home_crypto' })).state;
    expect(act(once, data, { type: 'activity', id: 'home_crypto' })).toEqual({ ok: false, error: 'Once a day is plenty. Try again tomorrow.' });
    const morning = ok(act(once, data, { type: 'sleep' })).state;
    expect(morning.doneToday).toEqual([]);
    expect(act(morning, data, { type: 'activity', id: 'home_crypto' }).ok).toBe(true);
  });

  it('gigs open right after your shift, before evening', () => {
    let s = at(buy(smart(rich()), 'laptop', 'electronics'), 'diner');
    s = ok(act(s, data, { type: 'apply', career: 'diner' })).state;
    s = ok(act({ ...s, minute: 7 * 60 }, data, { type: 'work' })).state;
    while (s.pendingEvent) s = ok(act(s, data, { type: 'choose', index: 0 })).state;
    expect(s.minute).toBeLessThan(18 * 60);
    expect(act(at(s, 'home'), data, gig).ok).toBe(true);
  });
});

describe('items in careers', () => {
  it('a rank that needs an item holds back the promotion until you own it', () => {
    const d = {
      ...data,
      careers: data.careers.map((c) =>
        c.id === 'diner' ? { ...c, ranks: c.ranks.map((r, i) => (i === 1 ? { ...r, needsItem: 'laptop' } : r)) } : c,
      ),
    };
    let s = { ...at(newGame(), 'diner'), stats: { strength: 5, smarts: 5, charm: 5 } };
    s = ok(act(s, d, { type: 'apply', career: 'diner' })).state;
    s = { ...s, job: { ...s.job!, shiftsAtRank: 4 } };
    const r = ok(act(s, d, { type: 'work' }));
    expect(r.state.job?.rank).toBe(0);
    expect(r.messages).toContain("Your boss says you're ready for Line Cook, once you have the used laptop.");
  });
});

/** Picks the first choice without a skill check, if a work event is waiting. */
function answerEvent(s: GameState): GameState {
  const event = data.workEvents.find((e) => e.id === s.pendingEvent);
  if (!event) return s;
  const index = (event.choices ?? []).findIndex((c) => !c.requires);
  return ok(act(s, data, { type: 'choose', index })).state;
}
