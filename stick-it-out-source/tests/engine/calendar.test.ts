import { describe, expect, it } from 'vitest';
import { dateOf, daysPerYear, formatClock, formatDate, minutesLeft } from '../../src/engine/calendar';
import { data } from './fixtures';

const cal = data.balance.calendar;

describe('calendar', () => {
  it('has 4 seasons of 28 days', () => {
    expect(cal.seasons).toEqual(['Spring', 'Summer', 'Fall', 'Winter']);
    expect(daysPerYear(cal)).toBe(112);
  });

  it('turns day numbers into dates', () => {
    expect(formatDate(0, cal)).toBe('Spring 1, Year 1');
    expect(formatDate(27, cal)).toBe('Spring 28, Year 1');
    expect(formatDate(28, cal)).toBe('Summer 1, Year 1');
    expect(formatDate(111, cal)).toBe('Winter 28, Year 1');
    expect(dateOf(112, cal)).toEqual({ year: 2, seasonIndex: 0, season: 'Spring', dayOfSeason: 1 });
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
