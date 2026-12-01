/**
 * In-memory sliding-window rate limiter untuk proteksi endpoint login dari brute-force.
 */

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_ATTEMPTS = 5;
const MAX_TRACKED_KEYS = 10_000;

const failureBuckets = new Map<string, number[]>();

function pruneTimestamps(timestamps: number[], nowMs: number): number[] {
  const cutoff = nowMs - LOGIN_WINDOW_MS;
  return timestamps.filter((ts) => ts > cutoff);
}

function evictOverflow(nowMs: number) {
  if (failureBuckets.size < MAX_TRACKED_KEYS) return;
  for (const [k, ts] of failureBuckets.entries()) {
    const active = pruneTimestamps(ts, nowMs);
    if (active.length === 0) {
      failureBuckets.delete(k);
    } else {
      failureBuckets.set(k, active);
    }
  }
  if (failureBuckets.size >= MAX_TRACKED_KEYS) {
    const firstKey = failureBuckets.keys().next().value;
    if (firstKey !== undefined) {
      failureBuckets.delete(firstKey);
    }
  }
}

export function checkLoginRateLimit(
  key: string,
  nowMs: number = Date.now(),
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const active = pruneTimestamps(failureBuckets.get(key) ?? [], nowMs);
  if (active.length === 0) {
    failureBuckets.delete(key);
    return { allowed: true, remaining: LOGIN_MAX_ATTEMPTS, retryAfterSec: 0 };
  }

  failureBuckets.set(key, active);
  if (active.length >= LOGIN_MAX_ATTEMPTS) {
    const oldest = active[0] ?? nowMs;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((oldest + LOGIN_WINDOW_MS - nowMs) / 1000),
    );
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  return {
    allowed: true,
    remaining: LOGIN_MAX_ATTEMPTS - active.length,
    retryAfterSec: 0,
  };
}

export function recordLoginFailure(
  key: string,
  nowMs: number = Date.now(),
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  evictOverflow(nowMs);
  const active = pruneTimestamps(failureBuckets.get(key) ?? [], nowMs);
  active.push(nowMs);
  failureBuckets.set(key, active);
  return checkLoginRateLimit(key, nowMs);
}

export function clearLoginRateLimit(key: string): void {
  failureBuckets.delete(key);
}

export function resetLoginRateLimiter(): void {
  failureBuckets.clear();
}
