/**
 * Timezone- and DST-aware schedule calculation helpers.
 */

interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = fmt.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const hourRaw = get('hour');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: get('minute'),
    second: get('second'),
  };
}

/**
 * Converts a wall-clock date/time in `timeZone` to an exact UTC Date,
 * correctly resolving DST transitions by two-pass offset adjustment.
 */
export function zonedWallClockToUtc(
  wall: { year: number; month: number; day: number; hour: number; minute: number },
  timeZone: string
): Date {
  const safeTz = isValidTimeZone(timeZone) ? timeZone : 'UTC';
  const targetAsUtcMs = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    0,
    0
  );

  // First approximation
  let candidate = new Date(targetAsUtcMs);
  for (let i = 0; i < 3; i++) {
    const actual = getZonedParts(candidate, safeTz);
    const actualAsUtcMs = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      actual.second,
      0
    );
    const diffMs = targetAsUtcMs - actualAsUtcMs;
    if (diffMs === 0) break;
    candidate = new Date(candidate.getTime() + diffMs);
  }
  return candidate;
}

export function parseScheduleTime(scheduleTime: string): { hour: number; minute: number } {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(scheduleTime.trim());
  if (!match) {
    throw new Error(`Invalid schedule time "${scheduleTime}". Expected HH:mm (24-hour).`);
  }
  return { hour: Number(match[1]), minute: Number(match[2]) };
}

/**
 * Computes the next scheduled UTC Date for `scheduleTime` ("HH:mm") in `timezone`
 * strictly after `now`.
 */
export function computeNextRunAt(
  scheduleTime: string,
  timezone: string,
  now: Date = new Date()
): Date {
  const safeTz = isValidTimeZone(timezone) ? timezone : 'UTC';
  const { hour, minute } = parseScheduleTime(scheduleTime);
  const nowParts = getZonedParts(now, safeTz);

  let candidate = zonedWallClockToUtc(
    {
      year: nowParts.year,
      month: nowParts.month,
      day: nowParts.day,
      hour,
      minute,
    },
    safeTz
  );

  if (candidate.getTime() <= now.getTime()) {
    // Advance calendar date by 1 day in wall-clock terms
    const tomorrowUtc = new Date(
      Date.UTC(nowParts.year, nowParts.month - 1, nowParts.day + 1, 12, 0, 0)
    );
    const tomorrowParts = getZonedParts(tomorrowUtc, safeTz);
    candidate = zonedWallClockToUtc(
      {
        year: tomorrowParts.year,
        month: tomorrowParts.month,
        day: tomorrowParts.day,
        hour,
        minute,
      },
      safeTz
    );
  }

  return candidate;
}

export function formatLocalDateKey(date: Date, timezone: string): string {
  const parts = getZonedParts(date, timezone);
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  return `${parts.year}-${mm}-${dd}`;
}

export function formatNextRunLabel(date: Date, timezone: string): string {
  const safeTz = isValidTimeZone(timezone) ? timezone : 'UTC';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: safeTz,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}
