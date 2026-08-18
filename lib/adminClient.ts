/**
 * Shared client-side plumbing for the admin panels.
 *
 * Before this, the same three things were declared independently in several
 * places: `ActionPhase` in four files (AdminPanel, ChurchOperationsPanel,
 * MembersPanel, MembersTrash), `formValues` verbatim in two, and a `saveRecord`
 * that POSTs to /api/records in two more -- with the third panel family
 * (MembersPanel) hand-rolling four bespoke fetchers against its own endpoints.
 *
 * Keeping them in one module means a fix to the save path lands everywhere at
 * once. That matters for Phase 5, where the save response stops being the
 * entire database.
 */

/** Per-row action feedback. Drives the button label and the transient notice. */
export type ActionPhase = "idle" | "saving" | "saved" | "failed" | "deleting" | "deleted";

export type ActionKind = "save" | "delete" | "create" | "upload";

export type RecordAction = "create" | "update" | "delete";

/** Stable key for the per-row phase map, e.g. "save:events:abc123". */
export function actionKey(kind: ActionKind, collection: string, id?: string) {
  return `${kind}:${collection}:${id || "new"}`;
}

/** Button label for a phase. */
export function actionLabel(phase: ActionPhase, idle = "Save") {
  if (phase === "saving") return "Saving...";
  if (phase === "saved") return "Saved";
  if (phase === "deleting") return "Deleting...";
  if (phase === "deleted") return "Deleted";
  if (phase === "failed") return "Failed - retry";
  return idle;
}

/**
 * Scrape an uncontrolled form into a plain object.
 *
 * The admin forms are deliberately uncontrolled -- there is no react-hook-form
 * here and no per-field state -- so this is how a submit handler reads them.
 */
export function formValues(form: HTMLFormElement): Record<string, string> {
  const data = new FormData(form);
  const values: Record<string, string> = {};
  data.forEach((value, key) => {
    values[key] = String(value);
  });
  return values;
}

export type SaveOutcome = {
  ok: boolean;
  /** Present on success when the server returned the saved row. */
  record?: Record<string, unknown>;
  /** Present while /api/records still returns a whole-database snapshot. */
  db?: unknown;
  error?: string;
};

/**
 * POST a single record change to /api/records.
 *
 * Returns an outcome rather than mutating caller state, so each panel decides
 * how to reconcile. The messages here are the ones the admin has always shown.
 */
export async function postRecord(
  collection: string,
  id: string | undefined,
  record: Record<string, unknown>,
  action: RecordAction
): Promise<SaveOutcome> {
  try {
    const response = await fetch("/api/records", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collection, action, id, record })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        ok: false,
        error:
          data.error ||
          (action === "delete"
            ? "Failed to delete: unable to persist changes."
            : "Failed to save: unable to persist changes.")
      };
    }
    return { ok: true, record: data.record, db: data.db };
  } catch {
    return {
      ok: false,
      error:
        action === "delete"
          ? "Failed to delete: network connection issue."
          : "Failed to save: network connection issue."
    };
  }
}

/** Success notice for an action. */
export function successNotice(action: RecordAction) {
  return action === "delete" ? "Deleted successfully." : "Saved successfully.";
}
