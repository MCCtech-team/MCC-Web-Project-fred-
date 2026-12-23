import { describe, expect, it } from "vitest";
import { consentAllowsTracking, parseConsent } from "@/lib/consent";
import { appendThirdPartyScripts, type ThirdPartyScript } from "@/lib/consentScripts";

/**
 * What these guard:
 * - a stored choice is only trusted when it is the current shape, so a legacy
 *   or hand-edited value counts as no choice rather than as consent;
 * - the absent case is "no", not "yes";
 * - a script is appended once, and only from the list the gate is given.
 */

const valid = { tracking: "granted", decidedAt: "2026-10-25T08:00:00.000Z" };

describe("parseConsent", () => {
  it("accepts the current shape", () => {
    expect(parseConsent(JSON.stringify(valid))).toEqual(valid);
  });

  it("treats anything else as no choice", () => {
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent("")).toBeNull();
    expect(parseConsent("granted")).toBeNull(); // the old bare value
    expect(parseConsent("{")).toBeNull();
    expect(parseConsent(JSON.stringify({ tracking: "yes", decidedAt: valid.decidedAt }))).toBeNull();
    expect(parseConsent(JSON.stringify({ tracking: "granted" }))).toBeNull();
    expect(parseConsent(JSON.stringify({ tracking: "granted", decidedAt: "not a date" }))).toBeNull();
  });
});

describe("consentAllowsTracking", () => {
  it("is false until an explicit grant", () => {
    expect(consentAllowsTracking(null)).toBe(false);
    expect(consentAllowsTracking({ tracking: "denied", decidedAt: valid.decidedAt })).toBe(false);
    expect(consentAllowsTracking({ tracking: "granted", decidedAt: valid.decidedAt })).toBe(true);
  });
});

function fakeDocument() {
  const appended: Array<{ id: string; src: string; async: boolean }> = [];
  const doc = {
    getElementById: (id: string) => appended.find((element) => element.id === id) ?? null,
    createElement: () => ({}) as HTMLScriptElement,
    head: {
      appendChild: (element: { id: string; src: string; async: boolean }) => {
        appended.push(element);
        return element;
      }
    }
  };
  return { doc: doc as unknown as Document, appended };
}

describe("appendThirdPartyScripts", () => {
  it("does nothing for an empty list, which is the current state", () => {
    const { doc, appended } = fakeDocument();
    appendThirdPartyScripts([], doc);
    expect(appended).toHaveLength(0);
  });

  it("appends each script once, under a namespaced id", () => {
    const { doc, appended } = fakeDocument();
    const scripts: ThirdPartyScript[] = [
      { id: "analytics", src: "https://example.com/analytics.js" },
      { id: "pixel", src: "https://example.com/pixel.js", async: false }
    ];

    appendThirdPartyScripts(scripts, doc);
    appendThirdPartyScripts(scripts, doc);

    expect(appended).toEqual([
      { id: "consent-script-analytics", src: "https://example.com/analytics.js", async: true },
      { id: "consent-script-pixel", src: "https://example.com/pixel.js", async: false }
    ]);
  });
});
