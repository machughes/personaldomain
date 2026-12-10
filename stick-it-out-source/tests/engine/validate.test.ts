import { describe, expect, it } from 'vitest';
import balance from '../../src/data/balance.json';
import { validateBalance } from '../../src/engine/validate';

const clone = (): Record<string, any> => JSON.parse(JSON.stringify(balance));

describe('validateBalance', () => {
  it('accepts the shipped balance.json', () => {
    expect(validateBalance(balance)).toEqual([]);
  });

  it('reports a missing stat with its path', () => {
    const b = clone();
    delete b.start.strength;
    expect(validateBalance(b)).toEqual([expect.stringContaining('start.strength')]);
  });

  it('rejects a day that ends before it starts', () => {
    const b = clone();
    b.clock.dayEndHour = 5;
    expect(validateBalance(b).join('\n')).toContain('dayEndHour must be after');
  });

  it('rejects starting karma outside the karma range and unknown sections', () => {
    const b = clone();
    b.start.karma = 500;
    b.extra = {};
    const errors = validateBalance(b).join('\n');
    expect(errors).toContain('start.karma');
    expect(errors).toContain('unknown section "extra"');
  });
});
