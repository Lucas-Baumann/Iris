import { describe, expect, it } from 'vitest';
import {
  calculateRoutineStreak,
  detectTimeConflicts,
  matchesRecurrence,
} from './recurrence.js';

describe('matchesRecurrence', () => {
  it('handles DAILY with interval', () => {
    const rule = { recurrenceType: 'DAILY' as const, recurrenceInterval: 2 };
    expect(matchesRecurrence(rule, '2026-03-01', '2026-03-01')).toBe(true);
    expect(matchesRecurrence(rule, '2026-03-01', '2026-03-02')).toBe(false);
    expect(matchesRecurrence(rule, '2026-03-01', '2026-03-03')).toBe(true);
  });

  it('handles WEEKDAYS skipping Saturday and Sunday', () => {
    const rule = { recurrenceType: 'WEEKDAYS' as const };
    // 2026-03-06 is Friday, 2026-03-07 is Saturday, 2026-03-08 is Sunday, 2026-03-09 is Monday
    expect(matchesRecurrence(rule, '2026-03-02', '2026-03-06')).toBe(true);
    expect(matchesRecurrence(rule, '2026-03-02', '2026-03-07')).toBe(false);
    expect(matchesRecurrence(rule, '2026-03-02', '2026-03-08')).toBe(false);
    expect(matchesRecurrence(rule, '2026-03-02', '2026-03-09')).toBe(true);
  });

  it('handles WEEKLY with specific daysOfWeek', () => {
    const rule = {
      recurrenceType: 'WEEKLY' as const,
      recurrenceDaysOfWeek: [1, 3, 5], // Mon, Wed, Fri
    };
    expect(matchesRecurrence(rule, '2026-03-01', '2026-03-02')).toBe(true); // Mon
    expect(matchesRecurrence(rule, '2026-03-01', '2026-03-03')).toBe(false); // Tue
    expect(matchesRecurrence(rule, '2026-03-01', '2026-03-04')).toBe(true); // Wed
  });

  it('clamps MONTHLY dayOfMonth for shorter months (e.g. Feb)', () => {
    const rule = {
      recurrenceType: 'MONTHLY' as const,
      recurrenceDayOfMonth: 31,
    };
    expect(matchesRecurrence(rule, '2026-01-31', '2026-02-28')).toBe(true);
    expect(matchesRecurrence(rule, '2026-01-31', '2026-03-31')).toBe(true);
    expect(matchesRecurrence(rule, '2026-01-31', '2026-04-30')).toBe(true);
  });
});

describe('calculateRoutineStreak', () => {
  it('preserves streak on SKIPPED without incrementing it', () => {
    const rule = { recurrenceType: 'DAILY' as const };
    const checkins = new Map<string, 'DONE' | 'SKIPPED'>([
      ['2026-03-01', 'DONE'],
      ['2026-03-02', 'DONE'],
      ['2026-03-03', 'SKIPPED'],
      ['2026-03-04', 'DONE'],
    ]);

    const result = calculateRoutineStreak(rule, '2026-03-01', checkins, '2026-03-04', 7);
    expect(result.currentStreak).toBe(3);
    expect(result.bestStreak).toBe(3);
    expect(result.doneCount).toBe(3);
    expect(result.skippedCount).toBe(1);
    expect(result.adherenceRate).toBe(100);
  });

  it('does not break streak when today is still pending', () => {
    const rule = { recurrenceType: 'DAILY' as const };
    const checkins = new Map<string, 'DONE' | 'SKIPPED'>([
      ['2026-03-01', 'DONE'],
      ['2026-03-02', 'DONE'],
    ]);

    const result = calculateRoutineStreak(rule, '2026-03-01', checkins, '2026-03-03', 7);
    expect(result.currentStreak).toBe(2);
  });

  it('breaks streak on missed scheduled day', () => {
    const rule = { recurrenceType: 'DAILY' as const };
    const checkins = new Map<string, 'DONE' | 'SKIPPED'>([
      ['2026-03-01', 'DONE'],
      ['2026-03-02', 'DONE'],
      // 2026-03-03 missed
      ['2026-03-04', 'DONE'],
    ]);

    const result = calculateRoutineStreak(rule, '2026-03-01', checkins, '2026-03-04', 7);
    expect(result.currentStreak).toBe(1);
    expect(result.bestStreak).toBe(2);
  });
});

describe('detectTimeConflicts', () => {
  it('flags overlapping non-allDay items and ignores touching boundaries', () => {
    const conflicts = detectTimeConflicts([
      {
        id: 'a',
        allDay: false,
        startAt: '2026-03-01T09:00:00.000Z',
        endAt: '2026-03-01T10:00:00.000Z',
      },
      {
        id: 'b',
        allDay: false,
        startAt: '2026-03-01T09:30:00.000Z',
        endAt: '2026-03-01T11:00:00.000Z',
      },
      {
        id: 'c',
        allDay: false,
        startAt: '2026-03-01T11:00:00.000Z',
        endAt: '2026-03-01T12:00:00.000Z',
      },
      {
        id: 'all-day',
        allDay: true,
        startAt: '2026-03-01T00:00:00.000Z',
        endAt: '2026-03-01T23:59:59.000Z',
      },
    ]);

    expect(conflicts.has('a')).toBe(true);
    expect(conflicts.has('b')).toBe(true);
    expect(conflicts.has('c')).toBe(false);
    expect(conflicts.has('all-day')).toBe(false);
  });
});
