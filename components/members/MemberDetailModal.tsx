"use client";

import { type FormEvent, type ReactNode } from "react";
import { Save, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { StatusBadge } from "../StatusBadge";
import type { Member, MemberLookups } from "@/lib/types";

type ActionPhase = "idle" | "saving" | "saved" | "failed" | "deleting" | "deleted";

const membershipStatuses: Member["membershipStatus"][] = [
  "pending_review",
  "active",
  "inconsistent",
  "relocated",
  "graduated",
  "inactive",
  "transferred",
  "archived"
];

function actionLabel(phase: ActionPhase, fallback: string) {
  if (phase === "saving") return "Saving...";
  if (phase === "saved") return "Saved";
  if (phase === "deleting") return "Deleting...";
  if (phase === "deleted") return "Deleted";
  if (phase === "failed") return "Try again";
  return fallback;
}

function Row({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

function Field({ label, name, defaultValue, type = "text", readOnly }: { label: string; name: string; defaultValue?: string; type?: string; readOnly?: boolean }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold text-ink/75">{label}</span>
      {readOnly ? (
        <span className="min-h-11 rounded-2xl bg-cloud px-4 py-3 text-ink">{defaultValue || "—"}</span>
      ) : (
        <input
          name={name}
          type={type}
          defaultValue={defaultValue}
          className="focus-ring min-h-11 rounded-2xl border border-moss/15 px-4 py-3 text-ink"
        />
      )}
    </label>
  );
}

function SelectField({
  label,
  name,
  defaultValue,
  options,
  readOnly,
  display
}: {
  label: string;
  name: string;
  defaultValue?: string;
  options: Array<{ value: string; label: string }>;
  readOnly?: boolean;
  display?: string;
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold text-ink/75">{label}</span>
      {readOnly ? (
        <span className="min-h-11 rounded-2xl bg-cloud px-4 py-3 text-ink">{display || defaultValue || "—"}</span>
      ) : (
        <select
          name={name}
          defaultValue={defaultValue}
          className="focus-ring min-h-11 rounded-2xl border border-moss/15 bg-white px-4 py-3 text-ink"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </label>
  );
}

function TextArea({ label, name, defaultValue, readOnly }: { label: string; name: string; defaultValue?: string; readOnly?: boolean }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-semibold text-ink/75">{label}</span>
      {readOnly ? (
        <span className="min-h-24 whitespace-pre-wrap rounded-2xl bg-cloud px-4 py-3 text-ink">{defaultValue || "—"}</span>
      ) : (
        <textarea
          name={name}
          defaultValue={defaultValue}
          className="focus-ring min-h-24 rounded-2xl border border-moss/15 px-4 py-3 text-ink"
        />
      )}
    </label>
  );
}

export function MemberDetailModal({
  member,
  canManage,
  lookups,
  savePhase,
  deletePhase,
  onClose,
  onSave,
  onTrash
}: {
  member: Member;
  canManage: boolean;
  lookups: MemberLookups;
  savePhase: ActionPhase;
  deletePhase: ActionPhase;
  onClose: () => void;
  onSave: (patch: Record<string, unknown>) => void;
  onTrash: () => void;
}) {
  const readOnly = !canManage;
  const busy = savePhase === "saving" || deletePhase === "deleting";

  const departmentName = lookups.departments.find((row) => row.id === member.departmentId)?.name;
  const growthGroupName = lookups.growthGroups.find((row) => row.id === member.growthGroupId)?.name;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => String(form.get(key) ?? "").trim();

    // Keys must match MemberPatchSchema exactly — it is .strict(), so an extra
    // field is a 400 rather than a silent drop.
    onSave({
      fullName: text("fullName"),
      phone: text("phone"),
      email: text("email"),
      gender: text("gender"),
      address: text("address"),
      location: text("location"),
      departmentId: text("departmentId"),
      growthGroupId: text("growthGroupId"),
      dateJoined: text("dateJoined"),
      membershipStatus: text("membershipStatus"),
      baptismStatus: text("baptismStatus"),
      leadershipRole: text("leadershipRole"),
      serviceUnit: text("serviceUnit"),
      emergencyContact: text("emergencyContact"),
      notes: String(form.get("notes") ?? ""),
      isPublic: text("isPublic") === "true"
    });
  }

  return (
    <Modal
      title={member.fullName || "Member"}
      description={
        readOnly
          ? "Read-only: your role can view members but not change them."
          : "Members register themselves, so this record can be edited but not recreated."
      }
      onClose={onClose}
      footer={
        canManage ? (
          <>
            <button
              type="submit"
              form="member-detail-form"
              disabled={busy}
              className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3 font-semibold text-white transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70 sm:w-auto"
            >
              <Save size={17} aria-hidden="true" /> {actionLabel(savePhase, "Save changes")}
            </button>
            <button
              type="button"
              onClick={onTrash}
              disabled={busy}
              className="focus-ring inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-clay/25 px-5 py-3 font-semibold text-clay transition-[opacity,transform] duration-200 active:scale-[0.96] disabled:opacity-70 sm:w-auto"
            >
              <Trash2 size={15} aria-hidden="true" /> {actionLabel(deletePhase, "Move to Trash")}
            </button>
          </>
        ) : null
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-cloud px-4 py-3">
        <StatusBadge status={member.membershipStatus} />
        <span className="font-sans-ui text-xs font-semibold tabular-nums text-ink/55">ID {member.id}</span>
        {member.updatedAt && (
          <span className="text-xs font-semibold text-ink/55">Updated {new Date(member.updatedAt).toLocaleString()}</span>
        )}
      </div>

      <form id="member-detail-form" onSubmit={submit} className="grid gap-4">
        <Row>
          <Field label="Full name" name="fullName" defaultValue={member.fullName} readOnly={readOnly} />
          <SelectField
            label="Membership status"
            name="membershipStatus"
            defaultValue={member.membershipStatus}
            readOnly={readOnly}
            options={membershipStatuses.map((status) => ({ value: status, label: status.replace(/_/g, " ") }))}
          />
        </Row>
        <Row>
          <Field label="Phone" name="phone" defaultValue={member.phone} readOnly={readOnly} />
          <Field label="Email" name="email" type="email" defaultValue={member.email} readOnly={readOnly} />
        </Row>
        <Row>
          <Field label="Gender" name="gender" defaultValue={member.gender} readOnly={readOnly} />
          <Field label="Date joined" name="dateJoined" type="date" defaultValue={member.dateJoined} readOnly={readOnly} />
        </Row>
        <Row>
          <SelectField
            label="Department"
            name="departmentId"
            defaultValue={member.departmentId}
            readOnly={readOnly}
            display={departmentName}
            options={[{ value: "", label: "Not assigned" }, ...lookups.departments.map((row) => ({ value: row.id, label: row.name || row.id }))]}
          />
          <SelectField
            label="Growth group"
            name="growthGroupId"
            defaultValue={member.growthGroupId}
            readOnly={readOnly}
            display={growthGroupName}
            options={[{ value: "", label: "Not assigned" }, ...lookups.growthGroups.map((row) => ({ value: row.id, label: row.name || row.id }))]}
          />
        </Row>
        <Row>
          <Field label="Location" name="location" defaultValue={member.location} readOnly={readOnly} />
          <Field label="Address" name="address" defaultValue={member.address} readOnly={readOnly} />
        </Row>
        <Row>
          <Field label="Baptism status" name="baptismStatus" defaultValue={member.baptismStatus} readOnly={readOnly} />
          <Field label="Leadership role" name="leadershipRole" defaultValue={member.leadershipRole} readOnly={readOnly} />
        </Row>
        <Row>
          <Field label="Service unit" name="serviceUnit" defaultValue={member.serviceUnit} readOnly={readOnly} />
          <Field label="Emergency contact" name="emergencyContact" defaultValue={member.emergencyContact} readOnly={readOnly} />
        </Row>
        <SelectField
          label="Public profile"
          name="isPublic"
          defaultValue={member.isPublic ? "true" : "false"}
          readOnly={readOnly}
          display={member.isPublic ? "Yes" : "No"}
          options={[
            { value: "false", label: "No" },
            { value: "true", label: "Yes" }
          ]}
        />
        <TextArea label="Notes" name="notes" defaultValue={member.notes} readOnly={readOnly} />
      </form>
    </Modal>
  );
}
