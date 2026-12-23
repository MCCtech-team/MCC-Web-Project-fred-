import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Tripwires for the two silent-data-loss patterns this project has already
 * paid for. They read the source rather than exercising it, because both bugs
 * live in the control flow of a route or store function and a unit test with a
 * mocked database would happily reproduce the bug rather than catch it.
 */

const root = process.cwd();

const publicWriteRoutes = [
  "app/api/public/membership/route.ts",
  "app/api/public/first-timer/route.ts",
  "app/api/contact/route.ts",
  "app/api/public/forms/[qrToken]/route.ts",
  "app/api/public/attendance/route.ts",
  "app/api/public/departments/interest/route.ts"
];

describe.each(publicWriteRoutes)("%s", (relativePath) => {
  const source = fs.readFileSync(path.join(root, relativePath), "utf8");

  it("treats the anti-bot field as a flag, not a gate", () => {
    expect(source).toMatch(/const flagged = looksAutomated\(/);
    expect(source).not.toMatch(/if\s*\(\s*looksAutomated\(/);
  });
});

describe("membership storage", () => {
  const store = fs.readFileSync(path.join(root, "lib/store.ts"), "utf8");

  it("never collapses a duplicate submission into an early return", () => {
    expect(store).not.toMatch(/return\s*\{\s*member:\s*duplicate,\s*duplicate:\s*true\s*\}/);
  });

  it("marks a repeat submission on the new row instead", () => {
    expect(store).toContain("duplicateNote(duplicate.id");
    expect(store).toContain("possibleDuplicate: Boolean(duplicate)");
  });
});
