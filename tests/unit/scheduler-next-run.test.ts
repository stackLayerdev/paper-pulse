import { describe, it, expect } from 'vitest';
import {
  computeNextRunAt,
  formatLocalDateKey,
  getZonedParts,
  parseScheduleTime,
} from '@/lib/scheduler/next-run';

describe('Scheduler Timezone & DST Math', () => {
  it('computes next run on same day if time has not passed yet', () => {
    const now = new Date('2026-06-15T06:00:00Z');
    const next = computeNextRunAt('08:30', 'UTC', now);
    expect(next.toISOString()).toBe('2026-06-15T08:30:00.000Z');
  });

  it('advances to next day when schedule time has already passed', () => {
    const now = new Date('2026-06-15T09:00:00Z');
    const next = computeNextRunAt('08:30', 'UTC', now);
    expect(next.toISOString()).toBe('2026-06-16T08:30:00.000Z');
  });

  it('handles half-hour offset timezones (Asia/Kolkata UTC+5:30)', () => {
    // 07:30 IST = 02:00 UTC
    const now = new Date('2026-06-15T01:00:00Z');
    const next = computeNextRunAt('07:30', 'Asia/Kolkata', now);
    expect(next.toISOString()).toBe('2026-06-15T02:00:00.000Z');
    const parts = getZonedParts(next, 'Asia/Kolkata');
    expect(parts.hour).toBe(7);
    expect(parts.minute).toBe(30);
  });

  it('handles US DST spring-forward and fall-back transitions accurately', () => {
    // 2026 US DST starts March 8, 2026 (EST -5 -> EDT -4)
    const beforeSpring = new Date('2026-03-08T06:00:00Z'); // 01:00 EST
    const nextSpring = computeNextRunAt('07:30', 'America/New_York', beforeSpring);
    expect(nextSpring.toISOString()).toBe('2026-03-08T11:30:00.000Z'); // 07:30 EDT = 11:30 UTC

    // 2026 US DST ends Nov 1, 2026 (EDT -4 -> EST -5)
    const beforeFall = new Date('2026-11-01T05:00:00Z'); // 01:00 EDT
    const nextFall = computeNextRunAt('07:30', 'America/New_York', beforeFall);
    expect(nextFall.toISOString()).toBe('2026-11-01T12:30:00.000Z'); // 07:30 EST = 12:30 UTC
  });

  it('formats local date keys and validates HH:mm input', () => {
    expect(formatLocalDateKey(new Date('2026-06-15T22:00:00Z'), 'Asia/Tokyo')).toBe(
      '2026-06-16'
    );
    expect(() => parseScheduleTime('25:00')).toThrow();
  });
});
