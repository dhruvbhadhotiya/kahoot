import { useEffect, useRef, useState } from 'react';

/**
 * Server-authoritative countdown. `serverNow` establishes the client/server
 * clock offset; the interval only animates the display.
 *
 * On pause the last visible value is frozen. The server emits `question:time`
 * after resume so the offset and remaining time jump back in sync.
 */
export function useServerCountdown({
  releasedAt,
  serverNow,
  timeLimitSec,
  active = true,
  paused = false,
}) {
  const offsetRef = useRef(0);
  const lastRef = useRef({ remainingMs: 0, progress: 0 });
  const [tick, setTick] = useState(0);
  const [frozen, setFrozen] = useState(null);

  useEffect(() => {
    if (Number.isFinite(serverNow)) {
      offsetRef.current = serverNow - Date.now();
    }
  }, [serverNow, releasedAt]);

  useEffect(() => {
    if (!active) return undefined;
    if (paused) {
      setFrozen(lastRef.current);
      return undefined;
    }
    setFrozen(null);
    const interval = setInterval(() => setTick((value) => value + 1), 100);
    return () => clearInterval(interval);
  }, [active, paused]);

  void tick;

  const limitMs = Math.max(0, (Number(timeLimitSec) || 0) * 1000);
  const nowServer = Date.now() + offsetRef.current;
  const start = Number(releasedAt) || nowServer;
  const end = start + limitMs;
  const remainingMs = Math.max(
    0,
    Math.min(limitMs, end - Math.max(nowServer, start)),
  );
  const progress = limitMs > 0 ? Math.max(0, Math.min(1, remainingMs / limitMs)) : 0;

  if (paused && frozen) {
    return {
      remainingMs: frozen.remainingMs,
      progress: frozen.progress,
      remainingSec: Math.ceil(frozen.remainingMs / 1000),
      started: nowServer >= start,
      paused: true,
    };
  }

  lastRef.current = { remainingMs, progress };

  return {
    remainingMs,
    progress,
    remainingSec: Math.ceil(remainingMs / 1000),
    started: nowServer >= start,
    paused: false,
  };
}
