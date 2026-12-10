import { describe, expect, it } from 'vitest';
import { act } from '../../src/engine/actions';
import type { GameData, WorkEvent } from '../../src/engine/dataTypes';
import { applyForJob, careersAt, workShift } from '../../src/engine/jobs';
import { xpToNext } from '../../src/engine/skills';
import type { GameState } from '../../src/engine/types';
import { at, data, newGame, ok } from './fixtures';

/** Data where work events never (or always) happen, optionally with only these events. */
function withEvents(chance: number, events?: WorkEvent[]): GameData {
  return {
    ...data,
    balance: { ...data.balance, jobs: { ...data.balance.jobs, eventChance: chance } },
    workEvents: events ?? data.workEvents,
  };
}
const quiet = withEvents(0);

function hired(career: string, place: string, extra: Partial<GameState> = {}): GameState {
  const s = { ...at(newGame(), place), ...extra };
  const job = ok(applyForJob(s, quiet, career)).state;
  return { ...job, minute: Math.max(job.minute, startOf(job)) };
}

/** The first minute this job's shift can start. */
function startOf(s: GameState): number {
  return (data.careers.find((c) => c.id === s.job?.career)?.startHour ?? 6) * 60;
}

/** Works shifts, sleeping in between so energy and time never run out. */
function workShifts(s: GameState, d: GameData, count: number): { state: GameState; messages: string[] } {
  const messages: string[] = [];
  for (let i = 0; i < count; i++) {
    const r = ok(workShift({ ...s, energy: s.maxEnergy, minute: startOf(s), day: s.day + 1 }, d));
    s = r.state;
    messages.push(...r.messages);
  }
  return { state: s, messages };
}

describe('applying for jobs', () => {
  it('hires you at the first rank and takes interview time', () => {
    const s = at(newGame(), 'diner');
    const { state, messages } = ok(applyForJob(s, data, 'diner'));
    expect(state.job).toMatchObject({ career: 'diner', rank: 0, shiftsAtRank: 0, warnings: 0 });
    expect(state.minute).toBe(s.minute + data.balance.jobs.interviewMinutes);
    expect(messages).toEqual(["You're hired! Dishwasher at Dot's Diner. Pay is $40 a shift."]);
  });

  it('needs you at the place, qualified, and not already working there', () => {
    expect(applyForJob(newGame(), data, 'diner').ok).toBe(false);
    expect(applyForJob(at(newGame(), 'office'), data, 'office')).toEqual({
      ok: false,
      error: 'They want Smarts 1/4 for the Intern job.',
    });
    expect(applyForJob(hired('diner', 'diner'), data, 'diner')).toEqual({ ok: false, error: 'You already work here.' });
  });

  it('quits your old job when you take a new one', () => {
    const s = at(hired('diner', 'diner'), 'bar');
    const { state, messages } = ok(applyForJob({ ...s, stats: { ...s.stats, charm: 2 } }, data, 'bartender'));
    expect(state.job?.career).toBe('bartender');
    expect(messages[0]).toContain('You hand in your apron as Dishwasher');
  });

  it('lists the jobs at a place', () => {
    expect(careersAt(data, 'bar').map((c) => c.id)).toEqual(['bartender', 'bouncer']);
  });
});

describe('working shifts', () => {
  it('pays, takes time and energy, and counts the shift', () => {
    const s = hired('diner', 'diner');
    const { state, messages } = ok(workShift(s, quiet));
    expect(state.cash).toBe(s.cash + 40);
    expect(state.minute).toBe(s.minute + 480);
    expect(state.energy).toBe(s.energy - 40);
    expect(state.job).toMatchObject({ shiftsAtRank: 1, totalShifts: 1 });
    expect(messages).toContain('Paycheck: $40.');
  });

  it('trains your skills on the job, more at higher ranks', () => {
    const s = hired('diner', 'diner');
    const { state, messages } = ok(workShift(s, quiet));
    expect(state.xp.strength).toBe(5);
    expect(messages).toContain('+5 Strength XP');
    for (const career of data.careers) {
      const totals = career.ranks.map((r) => Object.values(r.xp).reduce((a, b) => a + (b ?? 0), 0));
      for (let i = 1; i < totals.length; i++) expect(totals[i]).toBeGreaterThan(totals[i - 1]!);
    }
  });

  it('can promote you the moment on-the-job XP levels up the skill you were missing', () => {
    const s = hired('diner', 'diner', { stats: { strength: 1, smarts: 3, charm: 1 } });
    const cook = workShifts(s, quiet, data.careers[0]!.ranks[0]!.shiftsToPromote).state;
    expect(cook.job?.rank).toBe(1);
    // Line Cook earns Smarts XP each shift; sit one XP short of the level the next rank needs.
    const needs = data.careers[0]!.ranks[2]!.requires;
    const ready = {
      ...cook,
      stats: { ...cook.stats, smarts: needs.smarts! - 1, charm: needs.charm! },
      xp: { ...cook.xp, smarts: xpToNext(data, needs.smarts! - 1) - 1 },
      job: { ...cook.job!, shiftsAtRank: data.careers[0]!.ranks[1]!.shiftsToPromote - 1 },
    };
    const { state, messages } = workShifts(ready, quiet, 1);
    expect(state.stats.smarts).toBe(needs.smarts);
    expect(state.job?.rank).toBe(2);
    expect(messages.findIndex((m) => m.startsWith('Level up!'))).toBeLessThan(messages.findIndex((m) => m.startsWith('Promoted')));
  });

  it('refuses without the job, away from work, or when too tired', () => {
    expect(workShift(at(newGame(), 'diner'), quiet)).toEqual({ ok: false, error: "You don't work here. Ask about a job first." });
    const s = hired('diner', 'diner');
    expect(workShift(at(s, 'gym'), quiet).ok).toBe(false);
    expect(workShift({ ...s, energy: 10 }, quiet)).toEqual({ ok: false, error: "You're too tired for that. Get some sleep." });
  });

  it('allows one shift per day', () => {
    const s = ok(workShift(hired('diner', 'diner'), quiet)).state;
    expect(workShift(s, quiet)).toEqual({ ok: false, error: data.messages.text.shiftDone });
    expect(workShift({ ...s, day: s.day + 1, minute: 360 }, quiet).ok).toBe(true);
  });

  it('wipes a warning after enough clean shifts', () => {
    const s = hired('diner', 'diner');
    const warned = { ...s, job: { ...s.job!, warnings: 2 } };
    const { state, messages } = workShifts(warned, quiet, data.balance.jobs.shiftsToClearWarning);
    expect(state.job?.warnings).toBe(1);
    expect(messages).toContain(data.messages.text.warningCleared);
  });

  it('pays bartenders tips that grow with Charm', () => {
    const tipsAt = (charm: number): number => {
      let total = 0;
      for (let seed = 1; seed <= 40; seed++) {
        const s = { ...hired('bartender', 'bar', { stats: { strength: 1, smarts: 1, charm } }), rngState: seed };
        total += ok(workShift(s, quiet)).state.cash - s.cash - 30;
      }
      return total / 40;
    };
    const low = tipsAt(2);
    const high = tipsAt(10);
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(low * 4);
  });

  it('is deterministic for a seed', () => {
    const run = (): GameState => workShifts(hired('diner', 'diner'), data, 30).state;
    expect(run()).toEqual(run());
  });
});

describe('promotions', () => {
  it('promotes after enough shifts when your stats are high enough', () => {
    const s = hired('diner', 'diner', { stats: { strength: 1, smarts: 3, charm: 1 } });
    const needed = data.careers[0]!.ranks[0]!.shiftsToPromote;
    expect(workShifts(s, quiet, needed - 1).state.job?.rank).toBe(0);
    const { state, messages } = workShifts(s, quiet, needed);
    expect(state.job).toMatchObject({ rank: 1, shiftsAtRank: 0 });
    expect(messages).toContain('Promoted to Line Cook! Pay is now $60 a shift.');
    expect(ok(workShift({ ...state, energy: 100, minute: 360, day: state.day + 1 }, quiet)).state.cash).toBe(state.cash + 60);
  });

  it('tells you once which stat you need, then promotes when you have it', () => {
    const s = hired('diner', 'diner');
    const first = workShifts(s, quiet, data.careers[0]!.ranks[0]!.shiftsToPromote + 1);
    expect(first.state.job?.rank).toBe(0);
    const nudges = first.messages.filter((m) => m.includes('ready for Line Cook'));
    expect(nudges).toEqual(["Your boss says you're ready for Line Cook, once you have Smarts 1/3."]);
    const stronger = { ...first.state, stats: { ...first.state.stats, smarts: 3 } };
    expect(workShifts(stronger, quiet, 1).state.job?.rank).toBe(1);
  });

  it('stops at the top rank', () => {
    const s = hired('diner', 'diner', { stats: { strength: 20, smarts: 20, charm: 20 } });
    expect(workShifts(s, quiet, 60).state.job?.rank).toBe(3);
  });
});

describe('work events', () => {
  const instant: WorkEvent = { id: 'tip', careers: [], weight: 1, text: 'A tip!', effects: { cash: 10, raise: 0.5 } };
  const choice: WorkEvent = {
    id: 'pick',
    careers: ['diner'],
    weight: 1,
    text: 'Pick one.',
    choices: [
      { label: 'Good', text: 'Nice.', effects: { karma: 5, promotionProgress: 2 } },
      { label: 'Bad', text: 'Oops.', effects: { warning: 1 } },
    ],
  };

  it('applies effects-only events right away, including raises', () => {
    const d = withEvents(1, [instant]);
    const s = hired('diner', 'diner');
    const { state, messages } = ok(workShift(s, d));
    expect(state.cash).toBe(s.cash + 40 + 10);
    expect(state.job?.raise).toBe(0.5);
    expect(messages).toContain('A tip!');
    expect(messages).toContain('Raise! Your pay goes up 50%.');
    expect(ok(workShift({ ...state, energy: 100, minute: 360, day: state.day + 1 }, d)).state.cash).toBeGreaterThanOrEqual(state.cash + 60);
  });

  it('waits for a choice, blocking everything else until you pick', () => {
    const d = withEvents(1, [choice]);
    const s = ok(workShift(hired('diner', 'diner'), d)).state;
    expect(s.pendingEvent).toBe('pick');
    expect(act(s, d, { type: 'move', dir: 'up' })).toEqual({ ok: false, error: 'Deal with what\'s in front of you first.' });
    expect(act(s, d, { type: 'choose', index: 5 }).ok).toBe(false);
    const { state, messages } = ok(act(s, d, { type: 'choose', index: 0 }));
    expect(state.pendingEvent).toBeNull();
    expect(state.karma).toBe(5);
    expect(state.job?.shiftsAtRank).toBe(3);
    expect(messages).toEqual(['Nice.', '+5 Karma', 'That counts for 2 extra shifts toward your next promotion.']);
  });

  it('fires you after too many warnings', () => {
    const d = withEvents(1, [choice]);
    let s = hired('diner', 'diner');
    const all: string[] = [];
    for (let i = 0; i < 3; i++) {
      s = ok(workShift({ ...s, energy: 100, minute: 360, day: s.day + 1 }, d)).state;
      const r = ok(act(s, d, { type: 'choose', index: 1 }));
      s = r.state;
      all.push(...r.messages);
    }
    expect(s.job).toBeNull();
    expect(all).toContain('That\'s warning 3 of 3.');
    expect(all.at(-1)).toContain("You're fired");
  });

  it('locks a skill-check choice until you have the level', () => {
    const check: WorkEvent = {
      ...choice,
      choices: [
        { label: 'Clever', text: 'Smart move.', effects: { cash: 50 }, requires: { smarts: 5 } },
        { label: 'Plain', text: 'Fine.', effects: {} },
      ],
    };
    const d = withEvents(1, [check]);
    const s = ok(workShift(hired('diner', 'diner'), d)).state;
    expect(act(s, d, { type: 'choose', index: 0 })).toEqual({ ok: false, error: 'You need Smarts 1/5 for this.' });
    const smart = { ...s, stats: { ...s.stats, smarts: 5 } };
    expect(ok(act(smart, d, { type: 'choose', index: 0 })).state.cash).toBe(smart.cash + 50);
  });

  it('only rolls events for your career', () => {
    const d = withEvents(1, [choice]);
    const s = hired('bouncer', 'bar', { stats: { strength: 4, smarts: 1, charm: 1 } });
    expect(ok(workShift(s, d)).state.pendingEvent).toBeNull();
  });
});

describe('shift start times', () => {
  it('waits for the start hour, and a late start is a warning', () => {
    const s = hired('diner', 'diner');
    expect(workShift({ ...s, minute: 5 * 60 }, quiet)).toEqual({ ok: false, error: "Your shift can't start until 6:00am." });
    const onTime = ok(workShift({ ...s, minute: 8 * 60 }, quiet));
    expect(onTime.state.job?.warnings).toBe(0);
    const late = ok(workShift({ ...s, minute: 8 * 60 + 15 }, quiet));
    expect(late.state.job?.warnings).toBe(1);
    expect(late.state.job?.shiftsAtRank).toBe(1);
    expect(late.messages).toContain('You clock in at 8:15am. You were due by 8:00am.');
  });

  it('night jobs start in the evening', () => {
    const s = hired('bartender', 'bar', { stats: { strength: 1, smarts: 1, charm: 2 } });
    expect(s.minute).toBe(16 * 60);
    expect(ok(workShift(s, quiet)).state.minute).toBe(24 * 60);
  });
});

describe('performance pay', () => {
  it('pays more for stat levels above what the rank asks, up to the cap', () => {
    const base = hired('bartender', 'bar', { stats: { strength: 1, smarts: 1, charm: 2 } });
    const pay = (charm: number): number => ok(workShift({ ...base, stats: { ...base.stats, charm }, rngState: 7 }, { ...quiet, careers: quiet.careers.map((c) => ({ ...c, tipsPerCharm: 0 })) })).state.cash - base.cash;
    expect(pay(2)).toBe(30);
    expect(pay(12)).toBe(33); // 10 levels above Charm 2: +10%
    expect(pay(200)).toBe(48); // capped at +60%
  });
});
