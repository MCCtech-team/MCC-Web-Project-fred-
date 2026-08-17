import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/AdminPanel";
import { currentAdmin } from "@/lib/auth";
import { readAdminDashboardCounts, readDb } from "@/lib/store";

export default async function AdminPage() {
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/login");
  if (admin.mustChangePassword) redirect("/admin/change-password");
  const [db, counts] = await Promise.all([readDb(), readAdminDashboardCounts()]);
  return <AdminPanel initialDb={db} initialCounts={counts} adminName={admin.displayName} adminRole={admin.role} />;
}
