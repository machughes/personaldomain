import { describe, expect, it } from 'vitest';
import { act } from '../../src/engine/actions';
import { activeGoals, goalStatus, netWorth } from '../../src/engine/goals';
import { parseSave, SAVE_FORMAT } from '../../src/engine/save';
import { at, fullData as data, newGame, ok } from './fixtures';

describe('goals', () => {
  it('start with the first three unfinished goals showing', () => {
    expect(activeGoals(newGame(), data, 3).map((g) => g.id)).toEqual(['first_job', 'first_hundred', 'book_smart']);
  });

  it('are marked done and pay out right after the action that meets them', () => {
    const s = at(newGame(), 'diner');
    const r = ok(act(s, data, { type: 'apply', career: 'diner' }));
    expect(r.state.goals).toEqual(['first_job']);
    expect(r.messages).toContain('🎯 Goal done: Get a job!');
    expect(r.state.cash).toBe(s.cash + 20);
    expect(activeGoals(r.state, data, 3)[0]!.id).toBe('first_hundred');
  });

  it('count any goal you meet, even ones further down the list', () => {
    const s = { ...at(newGame(), 'library'), stats: { strength: 1, smarts: 2, charm: 1 }, xp: { strength: 0, smarts: 45, charm: 0 } };
    const r = ok(act(s, data, { type: 'activity', id: 'library_study' }));
    expect(r.state.goals).toContain('book_smart');
    expect(r.state.goals).not.toContain('first_job');
  });

  it('show progress for number goals', () => {
    const s = { ...newGame(), cash: 62 };
    expect(goalStatus(s, data, { type: 'cash', amount: 100 })).toEqual({ done: false, progress: '$62/$100' });
    expect(goalStatus(s, data, { type: 'allStats', level: 20 })).toEqual({ done: false, progress: '1/20' });
  });

  it('count houses at their price toward net worth', () => {
    const s = { ...newGame(), cash: 500, properties: { brick_9: { mailbox: 0, renovated: false } } };
    expect(netWorth(s, data)).toBe(500 + 1800);
  });

  it('upgrade old saves with no goals done, and reject unknown goals', () => {
    const v4: Record<string, unknown> = { ...newGame(), version: 4 };
    delete v4.goals;
    const r = parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 4, savedAt: 0, state: v4 }), data);
    expect(r.ok && r.state.goals).toEqual([]);
    const bad = parseSave(JSON.stringify({ format: SAVE_FORMAT, version: 5, savedAt: 0, state: { ...newGame(), goals: ['moon'] } }), data);
    expect(bad.ok).toBe(false);
  });
});
