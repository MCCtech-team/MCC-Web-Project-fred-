import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/AdminPanel";
import { currentAdmin } from "@/lib/auth";
import { readAdminDashboardCounts, readDb } from "@/lib/store";
import { redactCountsForRole, redactForRole } from "@/lib/redact";

export default async function AdminPage() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  if (admin.mustChangePassword) redirect("/admin/change-password");
  const [db, counts] = await Promise.all([readDb(), readAdminDashboardCounts()]);
  // The API redacted per role but this page handed the raw database straight
  // to a client component, so any role could read collections it could not
  // view by loading /admin. Same redaction applies on both paths now.
  return (
    <AdminPanel
      initialDb={redactForRole(db, admin.role)}
      initialCounts={redactCountsForRole(counts, admin.role)}
      adminName={admin.displayName}
      adminRole={admin.role}
    />
  );
}
