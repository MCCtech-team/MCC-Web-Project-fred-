import { describe, expect, it } from "vitest";
import { compactPhone, duplicateNote, findDuplicateMember } from "@/lib/memberSubmission";
import type { Member } from "@/lib/types";

function member(partial: Partial<Member> & { id: string }): Member {
  return {
    fullName: "A Member",
    phone: "",
    email: "",
    gender: "",
    address: "",
    location: "",
    departmentId: "",
    growthGroupId: "",
    dateJoined: "",
    membershipStatus: "active",
    baptismStatus: "",
    leadershipRole: "",
    serviceUnit: "",
    emergencyContact: "",
    notes: "",
    isPublic: false,
    ...partial
  };
}

describe("findDuplicateMember", () => {
  const roster = [
    member({ id: "a", email: "Grace@Example.org", phone: "+231 88 894 2215" }),
    member({ id: "b", email: "sam@example.org", phone: "" })
  ];

  it("matches an email regardless of case and surrounding spaces", () => {
    expect(findDuplicateMember(roster, { email: "  grace@example.ORG " })?.id).toBe("a");
  });

  it("matches a phone number typed with different spacing", () => {
    expect(findDuplicateMember(roster, { phone: "+231888942215" })?.id).toBe("a");
  });

  it("matches when only the WhatsApp number was given", () => {
    expect(findDuplicateMember(roster, { whatsapp: "+231 888942215" })?.id).toBe("a");
  });

  it("does not match empty fields against members with no email or phone", () => {
    expect(findDuplicateMember(roster, { email: "", phone: "", whatsapp: "" })).toBeUndefined();
    expect(findDuplicateMember([member({ id: "c" })], { phone: "" })).toBeUndefined();
  });

  it("returns nothing for a genuinely new person", () => {
    expect(findDuplicateMember(roster, { email: "new@example.org", phone: "+10000000099" })).toBeUndefined();
  });
});

describe("duplicateNote", () => {
  it("names the existing member by id and the date, without copying personal details", () => {
    const note = duplicateNote("7f3c2b1a-0000-4000-8000-000000000000", "2026-11-27");
    expect(note).toContain("7f3c2b1a-0000-4000-8000-000000000000");
    expect(note).toContain("2026-11-27");
    expect(note).toContain("Possible duplicate");
  });
});

describe("compactPhone", () => {
  it("removes whitespace only", () => {
    expect(compactPhone(" +231 88-894-2215 ")).toBe("+23188-894-2215");
  });
});
