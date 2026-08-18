"use client";

import { createContext, useContext, type FormEvent, type ReactNode } from "react";
import type { AdminRole, Database } from "@/lib/types";
import type { ActionKind, ActionPhase } from "@/lib/adminClient";

/**
 * Shared surface every admin CRUD tab needs.
 *
 * The tab bodies used to be inline in AdminPanel.tsx precisely because they all
 * close over the same four things -- the database snapshot, the two save
 * functions, and the per-row action phase lookup. Passing those as a context
 * rather than as props to each extracted tab keeps the call sites unchanged
 * from what they were when inline, so the move is mechanical rather than a
 * rewrite of every form.
 */
export type AdminTabApi = {
  db: Database;
  adminRole: AdminRole;
  saveRecord: (
    collection: string,
    id: string | undefined,
    record: Record<string, unknown>,
    action?: "create" | "update" | "delete",
    keyOverride?: string
  ) => Promise<void>;
  saveForm: (
    event: FormEvent<HTMLFormElement>,
    collection: string,
    id?: string,
    transform?: (values: Record<string, string>) => Record<string, unknown>
  ) => void;
  getActionPhase: (kind: ActionKind, collection: string, id?: string) => ActionPhase;
  setNotice: (message: string) => void;
};

const AdminTabContext = createContext<AdminTabApi | null>(null);

export function AdminTabProvider({ value, children }: { value: AdminTabApi; children: ReactNode }) {
  return <AdminTabContext.Provider value={value}>{children}</AdminTabContext.Provider>;
}

export function useAdminTab(): AdminTabApi {
  const value = useContext(AdminTabContext);
  if (!value) throw new Error("useAdminTab must be used inside AdminTabProvider.");
  return value;
}
