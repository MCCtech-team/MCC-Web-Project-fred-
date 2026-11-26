/**
 * Pure helpers for the check-in name search.
 *
 * Kept out of lib/store.ts so they can be tested without dragging in the
 * Supabase client and the Next.js request graph.
 */

export type MemberSearchRow = { id: string; full_name: string; phone: string };

/**
 * Ranked results first, then anything a second pass returned that the first
 * did not, without duplicates, capped at the limit the kiosk asked for.
 *
 * The second pass exists because a profile submitted through the public
 * membership form starts as `pending_review`, and an approval queue must not
 * keep somebody out of the service register on the Sunday they arrive.
 */
export function mergeSearchRows(
  primary: MemberSearchRow[],
  extra: MemberSearchRow[],
  limit: number
): MemberSearchRow[] {
  const seen = new Set(primary.map((row) => row.id));
  const merged = [...primary];
  for (const row of extra) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    merged.push(row);
  }
  return merged.slice(0, limit);
}
