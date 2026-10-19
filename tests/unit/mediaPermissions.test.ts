import { describe, expect, it } from "vitest";
import { canUploadMediaLinkedTo, canViewMediaLinkedTo } from "@/lib/permissions";

describe("canViewMediaLinkedTo", () => {
  it("fails closed when the deployment has no linkage metadata", () => {
    // An empty link is unknown, not "the unattached public library". Only a
    // role that may manage public content can see an unlabelled asset.
    expect(canViewMediaLinkedTo("department_leader", "")).toBe(false);
    expect(canViewMediaLinkedTo("growth_group_leader", "")).toBe(false);
    expect(canViewMediaLinkedTo("admin", "")).toBe(false);
    expect(canViewMediaLinkedTo("media_admin", "")).toBe(true);
    expect(canViewMediaLinkedTo("super_admin", "")).toBe(true);
  });

  it("still grants an explicit module link to the role that may view it", () => {
    expect(canViewMediaLinkedTo("department_leader", "department-reports")).toBe(true);
    expect(canViewMediaLinkedTo("media_admin", "members")).toBe(false);
  });
});

describe("canUploadMediaLinkedTo", () => {
  it("uses the module's WRITE permission, not the public-site one", () => {
    // A department leader submits reports but does not manage public content.
    expect(canUploadMediaLinkedTo("department_leader", "department-reports")).toBe(true);
    expect(canUploadMediaLinkedTo("department_leader", "members")).toBe(false);
    // The secretariat runs minutes.
    expect(canUploadMediaLinkedTo("secretariat", "meeting-minutes")).toBe(true);
    expect(canUploadMediaLinkedTo("secretariat", "department-reports")).toBe(false);
    // Growth-group leaders own their group's records.
    expect(canUploadMediaLinkedTo("growth_group_leader", "growth-groups")).toBe(true);
  });

  it("keeps unattached and unknown uploads with the media library owner", () => {
    expect(canUploadMediaLinkedTo("department_leader", "")).toBe(false);
    expect(canUploadMediaLinkedTo("media_admin", "")).toBe(true);
    expect(canUploadMediaLinkedTo("media_admin", "some-new-module")).toBe(true);
  });
});
