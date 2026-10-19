import { describe, expect, it } from "vitest";
import { maskName, maskPhoneTail } from "@/lib/mask";

describe("maskName", () => {
  it("keeps the first four characters of each part", () => {
    expect(maskName("Frederick Johnson")).toBe("Fred***** John***");
  });

  it("masks each part independently, so the shape of the name survives", () => {
    expect(maskName("Mary Grace Chen")).toBe("Mar* Grac* Che*");
  });

  it("always hides at least one character, including short names", () => {
    // The previous rule showed any part of four characters or fewer in full,
    // which left common two- and three-character Chinese names unmasked on a
    // public kiosk. At least one character is now always hidden.
    expect(maskName("Li Wei")).toBe("L* We*");
    expect(maskName("Ming")).toBe("Min*");
    expect(maskName("王伟")).toBe("王*");
    expect(maskName("李")).toBe("*");
  });

  it("collapses irregular whitespace rather than emitting empty parts", () => {
    expect(maskName("  Frederick   Johnson  ")).toBe("Fred***** John***");
  });

  it("returns an empty string for empty input", () => {
    expect(maskName("")).toBe("");
    expect(maskName("   ")).toBe("");
  });

  /**
   * The assertion that matters most.
   *
   * A masking helper that quietly passes text straight through is worse than no
   * masking at all: every caller believes it is protected and none of them is.
   */
  it("never returns any part unchanged", () => {
    const names = ["Frederick", "Johnson", "Oluwaseun", "Christopher", "Anastasia", "Zhang Wei Ming", "Li", "王伟"];
    for (const name of names) {
      const masked = maskName(name);
      const parts = name.split(/\s+/);
      const maskedParts = masked.split(/\s+/);
      parts.forEach((part, index) => {
        expect(maskedParts[index]).not.toBe(part);
        expect(maskedParts[index]).toContain("*");
      });
    }
  });

  it("hides exactly as many characters as it removes", () => {
    const masked = maskName("Christopher");
    expect(masked).toHaveLength("Christopher".length);
    expect(masked.startsWith("Chri")).toBe(true);
  });
});

describe("maskPhoneTail", () => {
  it("returns the last four digits", () => {
    expect(maskPhoneTail("+86 138 0000 1234")).toBe("1234");
  });

  it("gives the same answer regardless of how the number was typed", () => {
    // The same person's row must not look different because somebody entered
    // their number with spaces and somebody else without.
    expect(maskPhoneTail("+86 138 0000 1234")).toBe(maskPhoneTail("8613800001234"));
    expect(maskPhoneTail("(0431) 8888-7777")).toBe(maskPhoneTail("043188887777"));
  });

  it("returns nothing when there are fewer than four digits", () => {
    expect(maskPhoneTail("123")).toBe("");
    expect(maskPhoneTail("n/a")).toBe("");
    expect(maskPhoneTail("")).toBe("");
  });

  it("never returns the whole number", () => {
    const numbers = ["13800001234", "+8613800001234", "0431888877"];
    for (const number of numbers) {
      expect(maskPhoneTail(number)).toHaveLength(4);
      expect(maskPhoneTail(number)).not.toBe(number);
    }
  });
});
