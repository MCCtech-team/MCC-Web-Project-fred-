import type { Database } from "./types";

/**
 * The single record a save produced, in client shape.
 *
 * This lives in its own module rather than in lib/store.ts because both the
 * server (which builds it) and the client panels (which apply it) need it, and
 * lib/store.ts imports the Supabase service client and node:crypto -- importing
 * it from a "use client" component would pull all of that into the browser
 * bundle.
 */
export type SavedItem = {
  collection: string;
  action: "create" | "update" | "delete";
  id: string;
  /** Absent for deletes. For settings, the merged settings object. */
  item?: Record<string, unknown>;
};

/**
 * Apply a saved record to a database snapshot.
 *
 * Replaces the previous approach where /api/records returned an entire fresh
 * database on every write and the client called setDb() with it wholesale.
 */
export function applySavedItem(db: Database, saved: SavedItem): Database {
  if (saved.collection === "settings") {
    return { ...db, settings: { ...db.settings, ...(saved.item || {}) } };
  }

  const value = db[saved.collection as keyof Database];
  if (!Array.isArray(value)) return db;

  const list = [...value] as Array<Record<string, unknown>>;

  if (saved.action === "delete") {
    return { ...db, [saved.collection]: list.filter((item) => item.id !== saved.id) } as Database;
  }

  if (!saved.item) return db;

  const index = list.findIndex((item) => item.id === saved.id);
  if (index >= 0) list[index] = saved.item;
  else list.unshift(saved.item);

  return { ...db, [saved.collection]: list } as Database;
}
