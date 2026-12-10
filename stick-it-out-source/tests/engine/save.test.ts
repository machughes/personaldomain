import { describe, expect, it } from 'vitest';
import { act, type Action } from '../../src/engine/actions';
import { parseSave, SAVE_FORMAT, serializeSave } from '../../src/engine/save';
import type { GameState } from '../../src/engine/types';
import { at, data, newGame, ok } from './fixtures';

/** A short but varied run: walk, get hired, work, train, sleep, a few days over. */
function script(): Action[] {
  const day: Action[] = [
    { type: 'apply', career: 'diner' },
    { type: 'work' },
    { type: 'choose', index: 0 },
    { type: 'activity', id: 'diner_meal' },
    { type: 'sleep' },
  ];
  return [...day, ...day, ...day, ...day];
}

/** Plays actions, putting the player at the right door first; failed actions are skipped. */
function play(s: GameState, actions: Action[]): GameState {
  for (const a of actions) {
    const where = a.type === 'sleep' ? 'home' : 'diner';
    const r = act(at(s, where), data, a);
    if (r.ok) s = r.state;
  }
  return s;
}

const load = (text: string): GameState => {
  const r = parseSave(text, data);
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe('saving and loading', () => {
  it('round-trips a game exactly', () => {
    const s = play(newGame(7), script());
    expect(s.job).not.toBeNull();
    const text = serializeSave(s, 1234);
    const r = parseSave(text, data);
    expect(r).toEqual({ ok: true, state: s, savedAt: 1234 });
  });

  it('continues identically after a reload: no rerolling events by reloading', () => {
    const first = script().slice(0, 7);
    const rest = script().slice(7);
    const straight = play(newGame(9), [...first, ...rest]);
    const midway = load(serializeSave(play(newGame(9), first), 0));
    expect(play(midway, rest)).toEqual(straight);
  });

  it('keeps a pending work event pending', () => {
    let s = at(newGame(3), 'diner');
    s = ok(act(s, data, { type: 'apply', career: 'diner' })).state;
    s = { ...s, pendingEvent: 'grease_fire' };
    const loaded = load(serializeSave(s, 0));
    expect(loaded.pendingEvent).toBe('grease_fire');
    expect(act(loaded, data, { type: 'move', dir: 'up' }).ok).toBe(false);
  });

  it('rejects text that is not a save', () => {
    expect(parseSave('hello', data)).toEqual({ ok: false, error: "This isn't a Stick It Out save (it isn't valid JSON)." });
    expect(parseSave('{"a":1}', data)).toEqual({ ok: false, error: "This isn't a Stick It Out save." });
    expect(parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 1 }), data).ok).toBe(false);
  });

  it('refuses saves from a newer version of the game', () => {
    const text = JSON.stringify({ format: SAVE_FORMAT, version: 99, savedAt: 0, state: newGame() });
    const r = parseSave(text, data);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain('newer version');
  });

  it('rejects damaged saves with a reason', () => {
    const broken = (change: (s: Record<string, any>) => void): string => {
      const s: Record<string, any> = JSON.parse(JSON.stringify(newGame()));
      change(s);
      const r = parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 2, savedAt: 0, state: s }), data);
      return r.ok ? '' : r.error;
    };
    expect(broken((s) => (s.cash = 'lots'))).toContain('cash');
    expect(broken((s) => delete s.stats.charm)).toContain('stats.charm');
    expect(broken((s) => (s.job = { career: 'astronaut' }))).toContain('unknown career "astronaut"');
    expect(broken((s) => ((s.x = 0), (s.y = 0)))).toContain('inside a wall');
    expect(broken((s) => (s.pendingEvent = 'alien_invasion'))).toContain('unknown event');
    expect(broken((s) => (s.energy = 500))).toContain('energy');
    expect(broken((s) => (s.cheat = true))).toContain('unknown field "cheat"');
  });
});

describe('older saves', () => {
  it('upgrades a version 1 save (before shops) with nothing owned', () => {
    const v1: Record<string, unknown> = { ...newGame(), version: 1 };
    delete v1.owned;
    delete v1.coffeeCups;
    const r = parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 1, savedAt: 5, state: v1 }), data);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.state).toEqual({ ...newGame(), owned: [], coffeeCups: 0 });
  });

  it('rejects unknown or doubled-up items', () => {
    const bad = (owned: string[]) =>
      parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 2, savedAt: 0, state: { ...newGame(), owned } }), data);
    expect(bad(['jetpack']).ok).toBe(false);
    expect(bad(['skateboard', 'bike']).ok).toBe(false);
    expect(bad(['skateboard', 'laptop']).ok).toBe(true);
  });
});

describe('saves from before once-a-day activities', () => {
  it('upgrade with nothing done today, and reject unknown activity ids', () => {
    const v3: Record<string, unknown> = { ...newGame(), version: 3 };
    delete v3.doneToday;
    const r = parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 3, savedAt: 0, state: v3 }), data);
    expect(r.ok && r.state).toMatchObject({ doneToday: [], version: 4 });
    const bad = parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 4, savedAt: 0, state: { ...newGame(), doneToday: ['nope'] } }), data);
    expect(bad.ok).toBe(false);
  });
});
