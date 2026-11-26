import { describe, expect, it } from "vitest";
import { mergeSearchRows } from "@/lib/checkinSearch";

const row = (id: string, full_name: string) => ({ id, full_name, phone: "" });

describe("mergeSearchRows", () => {
  it("keeps the ranked order and appends a pending profile the ranked pass missed", () => {
    const ranked = [row("a", "Amara Johnson")];
    const pending = [row("b", "Bola Mensah")];
    expect(mergeSearchRows(ranked, pending, 8).map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  it("does not duplicate somebody the ranked pass already returned", () => {
    const ranked = [row("a", "Amara Johnson")];
    const pending = [row("a", "Amara Johnson"), row("b", "Bola Mensah")];
    expect(mergeSearchRows(ranked, pending, 8).map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  it("never returns more rows than the kiosk asked for", () => {
    const ranked = [row("a", "A"), row("b", "B")];
    const pending = [row("c", "C"), row("d", "D")];
    expect(mergeSearchRows(ranked, pending, 3)).toHaveLength(3);
  });

  it("returns the ranked rows unchanged when there are no pending matches", () => {
    const ranked = [row("a", "A")];
    expect(mergeSearchRows(ranked, [], 8)).toEqual(ranked);
  });

  it("still returns pending profiles when the ranked pass returned nothing", () => {
    expect(mergeSearchRows([], [row("c", "Chinedu")], 8).map((entry) => entry.id)).toEqual(["c"]);
  });
});
