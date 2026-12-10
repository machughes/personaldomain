import { describe, expect, it } from 'vitest';
import { validateGameData } from '../../src/engine/validate';
import { rawCopy } from './fixtures';

const errorsAfter = (change: (raw: Record<string, any>) => void): string => {
  const raw = rawCopy();
  change(raw);
  return validateGameData(raw).join('\n');
};

describe('validateGameData', () => {
  it('accepts the shipped data', () => {
    expect(validateGameData(rawCopy())).toEqual([]);
  });

  it('reports a missing stat with its file and path', () => {
    expect(errorsAfter((r) => delete r.balance.start.strength)).toContain('balance.json › start.strength');
  });

  it('rejects a day that ends before it starts, and a late hour outside the day', () => {
    expect(errorsAfter((r) => (r.balance.clock.dayEndHour = 5))).toContain('dayEndHour must be after');
    expect(errorsAfter((r) => (r.balance.clock.lateNightHour = 3))).toContain('clock.lateNightHour');
  });

  it('rejects starting karma outside the range and unknown sections', () => {
    const errors = errorsAfter((r) => {
      r.balance.start.karma = 500;
      r.balance.extra = {};
    });
    expect(errors).toContain('start.karma');
    expect(errors).toContain('unknown section "extra"');
  });

  it('rejects an empty calendar', () => {
    expect(errorsAfter((r) => (r.balance.calendar.seasons = []))).toContain('calendar.seasons');
  });

  it('checks activities: place references, stat names and duplicate ids', () => {
    const errors = errorsAfter((r) => {
      r.activities[0].place = 'moon';
      r.activities[1].gains = { luck: 1 };
      r.activities[2].id = r.activities[3].id;
    });
    expect(errors).toContain('unknown place "moon"');
    expect(errors).toContain('unknown stat "luck"');
    expect(errors).toContain('duplicate id');
  });

  it('requires every message the engine uses', () => {
    expect(errorsAfter((r) => delete r.messages.text.rentPaid)).toContain('messages.json › text.rentPaid');
    expect(errorsAfter((r) => delete r.messages.statNames.charm)).toContain('statNames.charm');
  });
});
