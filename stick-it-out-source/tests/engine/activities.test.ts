import { describe, expect, it } from 'vitest';
import { act } from '../../src/engine/actions';
import { activitiesAt, activityBlocker, doActivity, findActivity } from '../../src/engine/activities';
import { at, data, newGame, ok, withActivity } from './fixtures';

describe('doActivity', () => {
  it('spends time, energy and cash, and raises the stat', () => {
    const s = at(newGame(), 'gym');
    const { state, messages } = ok(doActivity(s, data, 'gym_workout'));
    expect(state.minute).toBe(s.minute + 120);
    expect(state.energy).toBe(s.energy - 25);
    expect(state.cash).toBe(s.cash - 15);
    expect(state.stats.strength).toBe(s.stats.strength + 1);
    expect(messages).toContain('+1 Strength');
    expect(messages).toContain('-$15');
  });

  it('can restore energy and health', () => {
    const s = { ...at(newGame(), 'diner'), energy: 50, health: 60 };
    const { state, messages } = ok(doActivity(s, data, 'diner_meal'));
    expect(state.energy).toBe(60);
    expect(state.health).toBe(75);
    expect(state.cash).toBe(s.cash - 8);
    expect(messages).toContain('+15 Health');
  });

  it('does not change the state it was given', () => {
    const s = newGame();
    const before = JSON.stringify(s);
    doActivity(s, data, 'gym_workout');
    expect(JSON.stringify(s)).toBe(before);
  });

  it('refuses unknown activities', () => {
    expect(doActivity(newGame(), data, 'fly')).toEqual({ ok: false, error: "You can't do that here." });
  });

  it('refuses when you cannot afford it', () => {
    const r = doActivity({ ...at(newGame(), 'gym'), cash: 10 }, data, 'gym_workout');
    expect(r).toEqual({ ok: false, error: 'That costs $15. You have $10.' });
  });

  it('refuses when you are too tired, but a nap still works', () => {
    const tired = { ...newGame(), energy: 5 };
    expect(doActivity(at(tired, 'gym'), data, 'gym_workout').ok).toBe(false);
    const { state } = ok(doActivity(at(tired, 'home'), data, 'home_nap'));
    expect(state.energy).toBe(30);
  });

  it('caps restored energy at the maximum', () => {
    const { state } = ok(doActivity(at(newGame(), 'home'), data, 'home_nap'));
    expect(state.energy).toBe(state.maxEnergy);
  });

  it('refuses when there is not enough time before 2am', () => {
    const late = { ...newGame(), minute: 25 * 60 };
    const r = doActivity(at(late, 'library'), data, 'library_study');
    expect(r).toEqual({ ok: false, error: 'Not enough time left today. You have to be in bed by 2:00am.' });
    expect(doActivity(at(late, 'bar'), data, 'bar_drink').ok).toBe(true);
  });

  it('checks stat requirements and keeps karma in range', () => {
    const d = withActivity({
      id: 'charity_gala',
      place: 'bar',
      name: 'Host a charity night',
      minutes: 60,
      energy: 10,
      cash: 0,
      gains: { karma: 500 },
      requires: { charm: 5 },
      doneText: 'Everyone feels great about themselves.',
    });
    const s = at(newGame(), 'bar');
    expect(doActivity(s, d, 'charity_gala')).toEqual({ ok: false, error: 'You need 5 Charm for this.' });
    const { state } = ok(doActivity({ ...s, stats: { ...s.stats, charm: 5 } }, d, 'charity_gala'));
    expect(state.karma).toBe(data.balance.karma.max);
  });

  it('must be done at the place, and the place must be open', () => {
    expect(doActivity(newGame(), data, 'gym_workout')).toEqual({
      ok: false,
      error: "You need to be at Iron Pete's Gym for that.",
    });
    const d = { ...withActivity({ ...findActivity(data, 'bar_drink')!, id: 'espresso', place: 'cafe' }) };
    expect(doActivity(at(newGame(), 'cafe'), d, 'espresso')).toEqual({
      ok: false,
      error: "Grind House Café isn't open yet. Check back soon.",
    });
  });

  it('lists activities by place and explains blockers', () => {
    expect(activitiesAt(data, 'gym').map((a) => a.id)).toEqual(['gym_workout', 'gym_trainer']);
    const gym = findActivity(data, 'gym_workout')!;
    expect(activityBlocker(at(newGame(), 'gym'), data, gym)).toBeNull();
  });
});

describe('a full day', () => {
  it('fits a workout, study, a drink and karaoke between 6am and 2am', () => {
    let s = newGame();
    const places = { gym_workout: 'gym', library_study: 'library', bar_drink: 'bar', bar_karaoke: 'bar' };
    for (const [id, place] of Object.entries(places)) s = ok(doActivity(at(s, place), data, id)).state;
    expect(s.minute).toBe(6 * 60 + 120 + 180 + 60 + 120);
    expect(s.energy).toBe(100 - 25 - 20 - 10 - 20);
    expect(s.cash).toBe(50 - 15 - 8 - 20);
    expect(s.stats).toEqual({ strength: 2, smarts: 2, charm: 4 });
  });
});

describe('act', () => {
  it('routes activities and sleep', () => {
    const s = newGame();
    expect(ok(act(at(s, 'bar'), data, { type: 'activity', id: 'bar_drink' })).state.stats.charm).toBe(2);
    expect(ok(act(at(s, 'home'), data, { type: 'sleep' })).state.day).toBe(1);
    expect(ok(act(s, data, { type: 'move', dir: 'left' })).state.x).toBe(s.x - 1);
  });
});
