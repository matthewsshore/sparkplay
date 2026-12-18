import { afterEach, describe, expect, it, vi } from 'vitest';
import { singleton } from '@/singleton';
import { warmDb } from './warm';

afterEach(() => vi.restoreAllMocks());

describe('opening the database at server start', () => {
  it('opens it once and writes a db-open speed line', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const open = vi.fn(() => Promise.resolve('db'));
    expect(await warmDb(open)).toBeGreaterThanOrEqual(0);
    expect(open).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0]?.[0])).toMatch(/^\[perf\] \S+ db-open ms=\d+$/);
  });

  it('a failed open is forgotten, so the first request tries again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const failing = singleton('db', () => Promise.reject(new Error('locked')));
    failing.catch(() => {});
    expect(await warmDb(() => failing)).toBeUndefined();
    const again = singleton('db', () => Promise.resolve('opened'));
    expect(await again).toBe('opened');
  });
});
