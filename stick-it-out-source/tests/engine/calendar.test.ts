import { describe, expect, it } from 'vitest';
import { dateOf, daysPerYear, formatClock, formatDate, minutesLeft } from '../../src/engine/calendar';
import { data } from './fixtures';

const cal = data.balance.calendar;

describe('calendar', () => {
  it('has 12 months of 10 days', () => {
    expect(cal.months).toHaveLength(12);
    expect(cal.months[0]).toBe('January');
    expect(cal.daysPerMonth).toBe(10);
    expect(daysPerYear(cal)).toBe(120);
  });

  it('turns day numbers into dates', () => {
    expect(formatDate(0, cal)).toBe('January 1, Year 1');
    expect(formatDate(9, cal)).toBe('January 10, Year 1');
    expect(formatDate(10, cal)).toBe('February 1, Year 1');
    expect(formatDate(119, cal)).toBe('December 10, Year 1');
    expect(dateOf(120, cal)).toEqual({ year: 2, monthIndex: 0, month: 'January', dayOfMonth: 1 });
  });

  it('formats clock times, including past midnight', () => {
    expect(formatClock(6 * 60)).toBe('6:00am');
    expect(formatClock(12 * 60 + 30)).toBe('12:30pm');
    expect(formatClock(24 * 60)).toBe('12:00am');
    expect(formatClock(25 * 60 + 15)).toBe('1:15am');
  });

  it('counts minutes until the 2am bedtime', () => {
    expect(minutesLeft(6 * 60, data.balance.clock)).toBe(20 * 60);
    expect(minutesLeft(26 * 60, data.balance.clock)).toBe(0);
  });
});
