import { describe, expect, it } from 'vitest';
import { reportSince } from './report-since';
import {
  fromPacific,
  pacificDateTime,
  pacificDay,
  pacificTime,
  startOfPacificDay,
  toPacific,
} from './time';

describe('admin times are Pacific time', () => {
  it('shows times in Pacific time, winter (PST) and summer (PDT)', () => {
    const winter = new Date('2026-12-02T02:10:00Z'); // 6:10 PM PST the day before
    expect(pacificDateTime(winter)).toBe('12/1/26, 6:10 PM PT');
    expect(pacificTime(winter)).toBe('18:10');
    expect(pacificDay(winter)).toBe('Tue, Dec 1, 2026');
    const summer = new Date('2026-07-04T17:00:00Z'); // 10:00 AM PDT
    expect(pacificTime(summer)).toBe('10:00');
    expect(pacificTime(null)).toBe('-');
  });

  it('reads a datetime-local value as Pacific time, and writes one back', () => {
    expect(fromPacific('2026-12-02T09:30')?.toISOString()).toBe('2026-12-02T17:30:00.000Z');
    expect(fromPacific('2026-07-04T09:30')?.toISOString()).toBe('2026-07-04T16:30:00.000Z');
    expect(toPacific(new Date('2026-12-02T17:30:00Z'))).toBe('2026-12-02T09:30');
    expect(fromPacific('not a time')).toBeUndefined();
  });

  it("the report starts at midnight Pacific by default, and takes the kid test's start time", () => {
    const now = new Date('2026-12-02T06:00:00Z'); // 10 PM on Dec 1 in Pacific time
    expect(startOfPacificDay(now).toISOString()).toBe('2026-12-01T08:00:00.000Z');
    expect(reportSince(undefined, now).toISOString()).toBe('2026-12-01T08:00:00.000Z');
    expect(reportSince('2026-12-02T09:30', now).toISOString()).toBe('2026-12-02T17:30:00.000Z');
    expect(reportSince('2026-12-02T17:30:00.000Z', now).toISOString()).toBe(
      '2026-12-02T17:30:00.000Z',
    );
  });
});
