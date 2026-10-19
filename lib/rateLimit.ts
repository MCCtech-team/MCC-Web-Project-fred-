import { createHash } from "crypto";

/**
 * A sliding-window limiter for the public routes and the login.
 *
 * Deliberately in-process rather than a shared store. On Vercel each server
 * instance keeps its own counter, so a determined attacker spread across
 * instances gets a higher effective ceiling than the number below; per-account
 * login lockout (below) covers the case that matters most, because it does not
 * depend on the caller's address at all. If distributed abuse appears, replace
 * `windows` with Postgres or an edge KV store -- the call sites do not change.
 *
 * IPs and tokens are hashed before they are used as keys, so an address or a
 * kiosk token never sits in memory in the clear.
 */

type Window = { hits: number[] };

const windows = new Map<string, Window>();
const MAX_KEYS = 5000;

/** Requests allowed per window, by route family. */
export const limits = {
  login: { max: 10, windowMs: 15 * 60 * 1000 },
  publicWrite: { max: 20, windowMs: 10 * 60 * 1000 },
  lookup: { max: 120, windowMs: 5 * 60 * 1000 },
  kioskSearch: { max: 60, windowMs: 5 * 60 * 1000 },
  upload: { max: 30, windowMs: 10 * 60 * 1000 }
} as const;

function hashed(value: string) {
  return createHash("sha256").update(value).digest("base64url").slice(0, 16);
}

function keyFor(route: string, key: string) {
  return `${route}:${hashed(key)}`;
}

/**
 * The caller's address, as far as the platform in front of us reports it.
 *
 * The old code took the *first* `X-Forwarded-For` entry, which is whatever the
 * client typed -- rotate the header and every request gets a fresh window. On
 * Vercel `x-real-ip` is set by the platform and `x-vercel-forwarded-for`, when
 * present, is likewise platform-generated. If only `x-forwarded-for` exists,
 * the last entry is the one appended by the nearest proxy, not the client.
 */
export function clientIp(request: Request) {
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();

  const vercel = request.headers.get("x-vercel-forwarded-for");
  if (vercel) {
    const parts = vercel.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((part) => part.trim()).filter(Boolean);
    if (parts.length) return parts[parts.length - 1];
  }

  return "unknown";
}

function evictIfNeeded(now: number) {
  if (windows.size <= MAX_KEYS) return;
  // Drop expired windows first; if that is not enough, drop oldest entries.
  // Clearing the whole map (the previous behaviour) let an attacker reset every
  // other counter by bursting 5,001 distinct keys.
  for (const [key, entry] of windows) {
    if (!entry.hits.length || now - entry.hits[entry.hits.length - 1] > 60 * 60 * 1000) {
      windows.delete(key);
    }
  }
  while (windows.size > MAX_KEYS) {
    const oldest = windows.keys().next();
    if (oldest.done) break;
    windows.delete(oldest.value);
  }
}

function hit(route: string, key: string, limit: { max: number; windowMs: number }) {
  const now = Date.now();
  const bucket = keyFor(route, key);

  evictIfNeeded(now);

  const entry = windows.get(bucket) || { hits: [] };
  entry.hits = entry.hits.filter((at) => now - at < limit.windowMs);

  if (entry.hits.length >= limit.max) {
    windows.set(bucket, entry);
    const retryAfter = Math.ceil((limit.windowMs - (now - entry.hits[0])) / 1000);
    return { allowed: false as const, retryAfter };
  }

  entry.hits.push(now);
  windows.set(bucket, entry);
  return { allowed: true as const, retryAfter: 0 };
}

export function checkRateLimit(request: Request, route: string, limit: { max: number; windowMs: number }) {
  return hit(route, clientIp(request), limit);
}

/** Rate limit by an opaque key (a kiosk token, an account email hash). */
export function checkRateLimitKey(route: string, key: string, limit: { max: number; windowMs: number }) {
  return hit(route, key, limit);
}

/**
 * Per-account login lockout, independent of IP.
 *
 * Rotating `X-Forwarded-For` defeated the address limiter completely. This
 * counter follows the email being attacked, so the ceiling survives an attacker
 * with an unlimited supply of addresses. Keyed on a hash -- no email in memory.
 */
type AccountState = { failures: number[]; lockedUntil: number };
const accounts = new Map<string, AccountState>();
const ACCOUNT_MAX_FAILURES = 5;
const ACCOUNT_WINDOW_MS = 15 * 60 * 1000;
const ACCOUNT_LOCK_MS = 15 * 60 * 1000;

function accountKey(email: string) {
  return hashed(email.trim().toLowerCase());
}

export function accountLockRemaining(email: string) {
  const state = accounts.get(accountKey(email));
  if (!state) return 0;
  const remaining = state.lockedUntil - Date.now();
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0;
}

export function recordLoginFailure(email: string) {
  const key = accountKey(email);
  const now = Date.now();
  const state = accounts.get(key) || { failures: [], lockedUntil: 0 };
  state.failures = state.failures.filter((at) => now - at < ACCOUNT_WINDOW_MS);
  state.failures.push(now);
  if (state.failures.length >= ACCOUNT_MAX_FAILURES) {
    state.lockedUntil = now + ACCOUNT_LOCK_MS;
    state.failures = [];
  }
  if (accounts.size > MAX_KEYS) {
    for (const [entryKey, entry] of accounts) {
      // Drop anything that is neither locked nor holding a recent failure.
      // The old condition only removed entries whose failure list happened to
      // be empty, so expired failure arrays kept thousands of keys alive.
      const recent = entry.failures.some((at) => now - at < ACCOUNT_WINDOW_MS);
      if (entry.lockedUntil < now && !recent) accounts.delete(entryKey);
    }
  }
  accounts.set(key, state);
}

export function clearLoginFailures(email: string) {
  accounts.delete(accountKey(email));
}

/** True when a honeypot field a real person never sees came back filled in. */
export function looksAutomated(body: Record<string, unknown>) {
  const value = body.website ?? body.company ?? body._hp;
  return typeof value === "string" && value.trim() !== "";
}
