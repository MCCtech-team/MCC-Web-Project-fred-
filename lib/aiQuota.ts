/**
 * Per-admin and global AI request budget.
 *
 * AI routes were authenticated but unmetered: one compromised admin account, or
 * a loop in the dashboard, could spend the church's provider credit without
 * limit. This is an in-process counter -- the same honest limitation as the
 * rate limiter -- but it turns an unbounded spend into a bounded one per
 * instance. A shared store can replace the Map without changing callers.
 *
 * Provider-side budget alerts remain an owner task (N-08).
 */

type Bucket = { day: string; count: number };

const perAdmin = new Map<string, Bucket>();
let global: Bucket = { day: "", count: 0 };
const MAX_KEYS = 2000;

function today() {
  return new Date().toISOString().slice(0, 10);
}

function current(bucket: Bucket | undefined, day: string): Bucket {
  return bucket && bucket.day === day ? bucket : { day, count: 0 };
}

function limit(name: string, fallback: number) {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

/**
 * Token budget.
 *
 * Requests are not the billed unit: one 200,000-character transcript costs
 * hundreds of times a short draft. The old quota counted requests, so 50
 * requests could still mean a very large provider bill. These counters record
 * what the providers report as input + output tokens. The check runs before a
 * call, so the first call of a day may overshoot the ceiling by at most one
 * response's `max_tokens`; every later call is refused.
 *
 * Like the request quota this is per-instance state. It bounds a single
 * instance; a shared store is still required for a hard multi-instance cap.
 */
type TokenBucket = { day: string; input: number; output: number };

const tokensPerAdmin = new Map<string, TokenBucket>();
let tokenGlobal: TokenBucket = { day: "", input: 0, output: 0 };

function currentTokens(bucket: TokenBucket | undefined, day: string): TokenBucket {
  return bucket && bucket.day === day ? bucket : { day, input: 0, output: 0 };
}

function used(bucket: TokenBucket) {
  return bucket.input + bucket.output;
}

export function aiTokenBudget(adminId: string): { allowed: true; remaining: number } | { allowed: false; reason: string } {
  const day = today();
  const adminLimit = limit("AI_DAILY_TOKENS_PER_ADMIN", 50_000);
  const globalLimit = limit("AI_DAILY_TOKENS_GLOBAL", 500_000);

  if (tokensPerAdmin.size > MAX_KEYS) {
    for (const [key, bucket] of tokensPerAdmin) {
      if (bucket.day !== day) tokensPerAdmin.delete(key);
    }
  }

  const adminUsed = used(currentTokens(tokensPerAdmin.get(adminId), day));
  if (adminUsed >= adminLimit) {
    return { allowed: false, reason: "Daily AI token budget reached for this account. Manual drafting still works." };
  }

  const globalUsed = used(currentTokens(tokenGlobal, day));
  if (globalUsed >= globalLimit) {
    return { allowed: false, reason: "The church's daily AI token budget has been reached. Manual drafting still works." };
  }

  return { allowed: true, remaining: Math.max(0, adminLimit - adminUsed) };
}

export function recordAiTokenUsage(adminId: string, usage: { inputTokens: number; outputTokens: number }) {
  const day = today();
  const input = Math.max(0, Math.floor(usage.inputTokens || 0));
  const output = Math.max(0, Math.floor(usage.outputTokens || 0));
  const adminBucket = currentTokens(tokensPerAdmin.get(adminId), day);
  adminBucket.input += input;
  adminBucket.output += output;
  tokensPerAdmin.set(adminId, adminBucket);
  const globalBucket = currentTokens(tokenGlobal, day);
  globalBucket.input += input;
  globalBucket.output += output;
  tokenGlobal = globalBucket;
}

export function consumeAiQuota(adminId: string): { allowed: true } | { allowed: false; reason: string } {
  const day = today();
  const adminLimit = limit("AI_DAILY_REQUESTS_PER_ADMIN", 50);
  const globalLimit = limit("AI_DAILY_REQUESTS_GLOBAL", 500);

  if (perAdmin.size > MAX_KEYS) {
    for (const [key, bucket] of perAdmin) {
      if (bucket.day !== day) perAdmin.delete(key);
    }
  }

  const adminBucket = current(perAdmin.get(adminId), day);
  if (adminBucket.count >= adminLimit) {
    return { allowed: false, reason: "Daily AI limit reached for this account. Try again tomorrow or use manual drafting." };
  }

  const globalBucket = current(global, day);
  if (globalBucket.count >= globalLimit) {
    return { allowed: false, reason: "The church's daily AI limit has been reached. Manual drafting still works." };
  }

  adminBucket.count += 1;
  globalBucket.count += 1;
  perAdmin.set(adminId, adminBucket);
  global = globalBucket;
  return { allowed: true };
}
