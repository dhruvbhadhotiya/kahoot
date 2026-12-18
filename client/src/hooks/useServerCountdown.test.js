import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useServerCountdown } from './useServerCountdown.js';

const NOW = new Date('2026-01-01T00:00:00.000Z').getTime();

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useServerCountdown', () => {
  it('starts at the full limit and counts down with time', () => {
    const { result } = renderHook(() =>
      useServerCountdown({ releasedAt: NOW, serverNow: NOW, timeLimitSec: 10 }),
    );
    expect(result.current).toMatchObject({
      remainingMs: 10000,
      remainingSec: 10,
      progress: 1,
      started: true,
      paused: false,
    });

    act(() => {
      vi.advanceTimersByTime(3200);
    });
    expect(result.current.remainingMs).toBeCloseTo(6800, 0);
    expect(result.current.remainingSec).toBe(7);
    expect(result.current.progress).toBeCloseTo(0.68, 2);
  });

  it('waits for a future release time before starting', () => {
    const { result } = renderHook(() =>
      useServerCountdown({ releasedAt: NOW + 2000, serverNow: NOW, timeLimitSec: 10 }),
    );
    expect(result.current.started).toBe(false);
    expect(result.current.remainingMs).toBe(10000);

    act(() => {
      vi.advanceTimersByTime(2500);
    });
    expect(result.current.started).toBe(true);
    expect(result.current.remainingMs).toBeCloseTo(9500, 0);
  });

  it('compensates for clock offset between client and server', () => {
    // Server clock is 4s ahead of the local clock and released the question now.
    const serverNow = NOW + 4000;
    const { result } = renderHook(() =>
      useServerCountdown({ releasedAt: serverNow, serverNow, timeLimitSec: 10 }),
    );
    // The offset is applied after the initial effect and picked up on the next tick.
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.started).toBe(true);
    expect(result.current.remainingMs).toBeCloseTo(9900, 0);
  });

  it('never drops below zero and stops at zero progress', () => {
    const { result } = renderHook(() =>
      useServerCountdown({ releasedAt: NOW, serverNow: NOW, timeLimitSec: 5 }),
    );
    act(() => {
      vi.advanceTimersByTime(9000);
    });
    expect(result.current).toMatchObject({
      remainingMs: 0,
      remainingSec: 0,
      progress: 0,
      started: true,
    });
  });

  it('freezes the last visible value while paused', () => {
    const base = { releasedAt: NOW, serverNow: NOW, timeLimitSec: 10 };
    const { result, rerender } = renderHook(
      ({ paused }) => useServerCountdown({ ...base, paused }),
      { initialProps: { paused: false } },
    );

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const beforePause = result.current.remainingMs;
    expect(beforePause).toBeLessThan(10000);

    rerender({ paused: true });
    expect(result.current.paused).toBe(true);
    const frozenRemaining = result.current.remainingMs;

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(result.current.paused).toBe(true);
    expect(result.current.remainingMs).toBe(frozenRemaining);

    // Resume with a fresh server timestamp: the countdown continues from the new offset.
    rerender({ paused: false });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current.paused).toBe(false);
    expect(result.current.remainingMs).toBeLessThan(frozenRemaining);
  });

  it('does not start an interval while inactive, then ticks once active', () => {
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
    const { result, rerender } = renderHook(
      ({ active }) =>
        useServerCountdown({ releasedAt: NOW, serverNow: NOW, timeLimitSec: 10, active }),
      { initialProps: { active: false } },
    );
    expect(setIntervalSpy).not.toHaveBeenCalled();
    expect(result.current.paused).toBe(false);

    rerender({ active: true });
    expect(setIntervalSpy).toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(result.current.started).toBe(true);
    expect(result.current.remainingMs).toBeCloseTo(9000, 0);
  });

  it('handles a zero or missing time limit safely', () => {
    const { result } = renderHook(() =>
      useServerCountdown({ releasedAt: NOW, serverNow: NOW, timeLimitSec: 0 }),
    );
    expect(result.current.progress).toBe(0);
    expect(result.current.remainingMs).toBe(0);
    expect(result.current.remainingSec).toBe(0);
  });

  it('clamps remaining time to the limit when releasedAt is in the past', () => {
    const { result } = renderHook(() =>
      useServerCountdown({ releasedAt: NOW - 60000, serverNow: NOW, timeLimitSec: 10 }),
    );
    expect(result.current.remainingMs).toBe(0);
    expect(result.current.progress).toBe(0);
  });
});
