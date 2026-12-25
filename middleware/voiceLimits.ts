/** Limits for `/realtime`: express middleware (and its rate limiter) does not see WebSocket upgrades. */

const WINDOW_MS = 60 * 1000;

/** Fixed-window counter of new connections per key. */
export function createConnectionRateLimiter(maxPerMinute: number, now: () => number = Date.now) {
  const windows = new Map<string, { start: number; count: number }>();

  return function allow(key: string): boolean {
    const t = now();
    const current = windows.get(key);
    if (current && t - current.start < WINDOW_MS) {
      current.count++;
      return current.count <= maxPerMinute;
    }

    if (windows.size > 1000) {
      for (const [k, w] of windows) if (t - w.start >= WINDOW_MS) windows.delete(k);
    }
    windows.set(key, { start: t, count: 1 });
    return true;
  };
}

/**
 * Caps open sessions per user. The oldest one is closed instead of refusing the new one:
 * a phone that lost its network leaves a dead session behind and must still be able to reconnect.
 */
export function createSessionRegistry<T>(maxPerUser: number, close: (session: T) => void) {
  const sessions = new Map<string, Set<T>>();

  return {
    add(user: string, session: T): void {
      const open = sessions.get(user) ?? new Set<T>();
      sessions.set(user, open);
      open.add(session);
      while (open.size > maxPerUser) {
        const oldest = open.values().next().value as T;
        open.delete(oldest);
        close(oldest);
      }
    },
    remove(user: string, session: T): void {
      const open = sessions.get(user);
      open?.delete(session);
      if (open?.size === 0) sessions.delete(user);
    },
  };
}
