import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aiTokenBudget, recordAiTokenUsage } from "@/lib/aiQuota";

const originalAdminLimit = process.env.AI_DAILY_TOKENS_PER_ADMIN;
const originalGlobalLimit = process.env.AI_DAILY_TOKENS_GLOBAL;

beforeEach(() => {
  process.env.AI_DAILY_TOKENS_PER_ADMIN = "1000";
  process.env.AI_DAILY_TOKENS_GLOBAL = "5000";
  // The global counter is module state shared by every test in this file; each
  // per-admin case is given its own id, and the global case records an amount
  // large enough to exceed the ceiling whatever earlier cases spent.
});

afterEach(() => {
  if (originalAdminLimit === undefined) delete process.env.AI_DAILY_TOKENS_PER_ADMIN;
  else process.env.AI_DAILY_TOKENS_PER_ADMIN = originalAdminLimit;
  if (originalGlobalLimit === undefined) delete process.env.AI_DAILY_TOKENS_GLOBAL;
  else process.env.AI_DAILY_TOKENS_GLOBAL = originalGlobalLimit;
});

describe("AI token budget", () => {
  it("allows a call before the account has spent anything", () => {
    const budget = aiTokenBudget("test-admin-fresh");
    expect(budget.allowed).toBe(true);
  });

  it("refuses the next call once the per-admin token ceiling is reached", () => {
    recordAiTokenUsage("test-admin-ceiling", { inputTokens: 900, outputTokens: 150 });
    const budget = aiTokenBudget("test-admin-ceiling");
    expect(budget.allowed).toBe(false);
  });

  it("counts input and output tokens together", () => {
    recordAiTokenUsage("test-admin-sum", { inputTokens: 600, outputTokens: 300 });
    expect(aiTokenBudget("test-admin-sum").allowed).toBe(true);
    recordAiTokenUsage("test-admin-sum", { inputTokens: 100, outputTokens: 0 });
    expect(aiTokenBudget("test-admin-sum").allowed).toBe(false);
  });

  it("cannot be refilled with negative usage", () => {
    recordAiTokenUsage("test-admin-negative", { inputTokens: 1000, outputTokens: 0 });
    recordAiTokenUsage("test-admin-negative", { inputTokens: -1000, outputTokens: -1000 });
    expect(aiTokenBudget("test-admin-negative").allowed).toBe(false);
  });

  it("enforces the global ceiling across separate admin accounts", () => {
    recordAiTokenUsage("test-admin-global-a", { inputTokens: 10_000, outputTokens: 0 });
    expect(aiTokenBudget("test-admin-global-b").allowed).toBe(false);
  });
});
