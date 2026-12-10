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
    expect(state.stats.strength).toBe(s.stats.strength);
    expect(state.xp.strength).toBe(10);
    expect(messages).toContain('+10 Strength XP');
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
    expect(doActivity(s, d, 'charity_gala')).toEqual({ ok: false, error: 'You need Charm 1/5 for this.' });
    const { state } = ok(doActivity({ ...s, stats: { ...s.stats, charm: 5 } }, d, 'charity_gala'));
    expect(state.karma).toBe(data.balance.karma.max);
  });

  it('must be done at the place, and the place must be open', () => {
    expect(doActivity(newGame(), data, 'gym_workout')).toEqual({
      ok: false,
      error: "You need to be at Iron Pete's Gym for that.",
    });
    const d = { ...withActivity({ ...findActivity(data, 'bar_drink')!, id: 'deposit', place: 'bank' }) };
    expect(doActivity(at(newGame(), 'bank'), d, 'deposit')).toEqual({
      ok: false,
      error: "First Brick Bank isn't open yet. Check back soon.",
    });
  });

  it('announces a level up', () => {
    const s = { ...at(newGame(), 'gym'), xp: { strength: 15, smarts: 0, charm: 0 } };
    const { state, messages } = ok(doActivity(s, data, 'gym_workout'));
    expect(state.stats.strength).toBe(2);
    expect(state.xp.strength).toBe(5);
    expect(messages).toContain('Level up! Strength is now level 2.');
  });

  it('locks higher training tiers until your skill level is high enough', () => {
    const s = { ...at(newGame(), 'gym'), cash: 1000 };
    expect(doActivity(s, data, 'gym_boxing')).toEqual({ ok: false, error: 'You need Strength 1/8 for this.' });
    const strong = { ...s, stats: { ...s.stats, strength: 8 } };
    const { state, messages } = ok(doActivity(strong, data, 'gym_boxing'));
    expect(messages).toContain('+60 Strength XP');
    expect(state.cash).toBe(1000 - 80);
  });

  it('gives more XP per session at each tier', () => {
    for (const ids of [
      ['gym_workout', 'gym_trainer', 'gym_boxing', 'gym_pro'],
      ['library_study', 'library_class', 'library_course', 'library_seminar'],
      ['bar_drink', 'bar_karaoke', 'bar_trivia', 'bar_standup'],
    ]) {
      const xp = ids.map((id) => {
        const g = findActivity(data, id)!.gains;
        return (g.strength ?? 0) + (g.smarts ?? 0) + (g.charm ?? 0);
      });
      for (let i = 1; i < xp.length; i++) expect(xp[i]).toBeGreaterThan(xp[i - 1]!);
    }
  });

  it('lists activities by place and explains blockers', () => {
    expect(activitiesAt(data, 'gym').map((a) => a.id)).toEqual(['gym_workout', 'gym_trainer', 'gym_boxing', 'gym_pro']);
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
    // 8 + 20 Charm XP passes level 2's 20 XP; the rest is progress.
    expect(s.stats).toEqual({ strength: 1, smarts: 1, charm: 2 });
    expect(s.xp).toEqual({ strength: 10, smarts: 10, charm: 8 });
  });
});

describe('act', () => {
  it('routes activities and sleep', () => {
    const s = newGame();
    expect(ok(act(at(s, 'bar'), data, { type: 'activity', id: 'bar_drink' })).state.xp.charm).toBe(8);
    expect(ok(act(at(s, 'home'), data, { type: 'sleep' })).state.day).toBe(1);
    expect(ok(act(s, data, { type: 'move', dir: 'left' })).state.x).toBe(s.x - 1);
  });
});
