import { createHash } from "crypto";

/**
 * A sliding-window limiter for the public routes and the login.
 *
 * There was none at all: /api/auth/login accepted unlimited bcrypt-cost-12
 * guesses, and every public form -- membership, first-timer, contact, custom
 * forms, attendance check-in and the member-name lookup -- could be posted to
 * as fast as a script could manage.
 *
 * Deliberately in-process rather than a database table. On Vercel each server
 * instance keeps its own counter, so a determined attacker spread across
 * instances gets a higher effective ceiling than the number below. That is a
 * real limitation and the honest reason for it is time: a `rate_limits` table
 * is a migration, a write on every request, and a new failure mode on the
 * busiest path of the launch morning. This stops scripted abuse and password
 * guessing from one address, which is the actual risk here. If the church ever
 * sees distributed abuse, move it to Postgres or Vercel's edge config.
 *
 * IPs are hashed before they are used as keys, so an address never sits in
 * memory in the clear.
 */

type Window = { hits: number[]; };

const windows = new Map<string, Window>();
const MAX_KEYS = 5000;

/** Requests allowed per window, by route family. */
export const limits = {
  login: { max: 10, windowMs: 15 * 60 * 1000 },
  publicWrite: { max: 20, windowMs: 10 * 60 * 1000 },
  lookup: { max: 120, windowMs: 5 * 60 * 1000 }
} as const;

function keyFor(route: string, ip: string) {
  return `${route}:${createHash("sha256").update(ip).digest("base64url").slice(0, 16)}`;
}

/** The caller's address, as far as the proxy in front of us reports it. */
export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

export function checkRateLimit(request: Request, route: string, limit: { max: number; windowMs: number }) {
  const now = Date.now();
  const key = keyFor(route, clientIp(request));

  // Cheap eviction: the map is bounded, and an over-full map means a burst of
  // distinct addresses, where dropping the oldest state is harmless.
  if (windows.size > MAX_KEYS) windows.clear();

  const entry = windows.get(key) || { hits: [] };
  entry.hits = entry.hits.filter((at) => now - at < limit.windowMs);

  if (entry.hits.length >= limit.max) {
    windows.set(key, entry);
    const retryAfter = Math.ceil((limit.windowMs - (now - entry.hits[0])) / 1000);
    return { allowed: false as const, retryAfter };
  }

  entry.hits.push(now);
  windows.set(key, entry);
  return { allowed: true as const, retryAfter: 0 };
}

/** True when a honeypot field a real person never sees came back filled in. */
export function looksAutomated(body: Record<string, unknown>) {
  const value = body.website ?? body.company ?? body._hp;
  return typeof value === "string" && value.trim() !== "";
}
