import { describe, expect, it } from "vitest";
import { storagePathFromUrl } from "@/lib/mediaPath";

const workspacePath = "mosaic-live/44444444-4444-4444-8444-444444444444/photo.png";

describe("storagePathFromUrl", () => {
  it("returns a bare storage path unchanged", () => {
    expect(storagePathFromUrl(workspacePath)).toEqual({ path: workspacePath, isPublic: null });
  });

  it("decodes the path query of the private delivery route", () => {
    const url = `/api/media/file?path=${encodeURIComponent(workspacePath)}`;
    expect(storagePathFromUrl(url)).toEqual({ path: workspacePath, isPublic: false });
  });

  it("decodes a Supabase public-object URL and names the bucket", () => {
    const url = `https://example.supabase.co/storage/v1/object/public/mosaic-uploads/${workspacePath}`;
    expect(storagePathFromUrl(url)).toEqual({ path: workspacePath, isPublic: true });
  });

  it("returns nothing for an unrelated URL rather than guessing", () => {
    expect(storagePathFromUrl("https://example.com/logo.png")).toEqual({ path: "", isPublic: null });
  });

  it("handles empty input", () => {
    expect(storagePathFromUrl("")).toEqual({ path: "", isPublic: null });
  });
});
