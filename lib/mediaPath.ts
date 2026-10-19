/**
 * Recover the storage object path from a stored media URL.
 *
 * The live `media_assets` table does not have a `storage_path` column, so
 * `rowToMediaAsset` falls back to `file_url`. That URL is either this app's
 * private-delivery route (`/api/media/file?path=mosaic-live/...`) or a
 * Supabase public-object URL. Both encode the path; without decoding it,
 * the file route compares a URL to a bare path and never matches, which makes
 * private delivery return 404.
 *
 * Returns `isPublic: null` when the URL did not say which bucket it belongs to,
 * so callers can choose the safe (private) bucket rather than guessing.
 */
export function storagePathFromUrl(raw: string): { path: string; isPublic: boolean | null } {
  const value = String(raw || "");
  if (!value) return { path: "", isPublic: null };

  // A bare storage path, as older rows and the JSON store keep it.
  if (value.startsWith("mosaic-live/")) return { path: value, isPublic: null };

  let url: URL;
  try {
    url = new URL(value, "http://local.invalid");
  } catch {
    return { path: "", isPublic: null };
  }

  const fromQuery = url.searchParams.get("path");
  if (fromQuery) return { path: fromQuery, isPublic: false };

  const publicMarker = "/storage/v1/object/public/";
  const at = url.pathname.indexOf(publicMarker);
  if (at >= 0) {
    const segments = url.pathname.slice(at + publicMarker.length).split("/");
    segments.shift(); // the bucket name
    const encoded = segments.join("/");
    try {
      return { path: decodeURIComponent(encoded), isPublic: true };
    } catch {
      // A malformed percent-escape must not turn a lookup into a 500.
      return { path: "", isPublic: null };
    }
  }

  return { path: "", isPublic: null };
}
