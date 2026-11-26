import { describe, expect, it } from "vitest";
import { looksAutomated } from "@/lib/http";

describe("looksAutomated", () => {
  it("is false when nothing was filled", () => {
    expect(looksAutomated({})).toBe(false);
    expect(looksAutomated({ mosaic_check: "" })).toBe(false);
    expect(looksAutomated({ mosaic_check: "   " })).toBe(false);
  });

  it("flags a filled trap field", () => {
    expect(looksAutomated({ mosaic_check: "anything" })).toBe(true);
  });

  it("still recognises the legacy field name for a cached page", () => {
    expect(looksAutomated({ website: "https://example.test" })).toBe(true);
  });

  it("does not treat a non-string value as filling the trap", () => {
    expect(looksAutomated({ mosaic_check: 0 })).toBe(false);
    expect(looksAutomated({ mosaic_check: null })).toBe(false);
  });
});
