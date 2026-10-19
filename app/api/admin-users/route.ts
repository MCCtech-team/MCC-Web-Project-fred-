import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminUser, currentAdmin, getAdminUserById, listAdminUsers, updateAdminUser } from "@/lib/auth";
import { canAssignRole, canManageRole, canModifyAdmin } from "@/lib/permissions";
import { readJsonBody } from "@/lib/http";
import { passwordProblem } from "@/lib/passwords";
import { auditAdmin } from "@/lib/audit";

const AdminRoleSchema = z.enum([
  "admin",
  "super_admin",
  "pastor",
  "technical_admin",
  "secretariat",
  "follow_up_unit",
  "department_leader",
  "growth_group_leader",
  "finance_admin",
  "media_admin",
  "general_admin"
]);

const CreateAdminSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(12).max(128),
  displayName: z.string().trim().min(2).max(100),
  role: AdminRoleSchema
});

const UpdateAdminSchema = z.object({
  id: z.string().uuid(),
  displayName: z.string().trim().min(2).max(100).optional(),
  role: AdminRoleSchema.optional(),
  active: z.boolean().optional()
});

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password first." }, { status: 403 });
  // The list exposes every admin's email and role. That is administrator data,
  // not staff data, so it requires the administrator permission.
  if (!canManageRole(admin.role)) return NextResponse.json({ error: "Admin user management access required." }, { status: 403 });

  try {
    const admins = await listAdminUsers();
    return NextResponse.json({ admins });
  } catch {
    return NextResponse.json({ error: "Admin user storage is not configured." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password first." }, { status: 403 });
  if (!canManageRole(admin.role)) return NextResponse.json({ error: "Admin user management access required." }, { status: 403 });

  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = CreateAdminSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ error: "Invalid admin user details. Use a password of at least 12 characters." }, { status: 400 });

  // Nobody may create an account more senior than themselves.
  if (!canAssignRole(admin.role, body.data.role)) {
    return NextResponse.json({ error: "You cannot assign a role at or above your own level." }, { status: 403 });
  }

  const problem = await passwordProblem(body.data.password);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });

  try {
    const created = await createAdminUser(body.data);
    await auditAdmin(admin, "admin.created", "admin_user", created.id, { role: created.role });
    return NextResponse.json({ admin: created });
  } catch {
    return NextResponse.json({ error: "Unable to create admin user. Check Supabase configuration and duplicate emails." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password first." }, { status: 403 });

  const parsed = await readJsonBody(request, 16 * 1024);
  if (!parsed.ok) return parsed.response;

  const body = UpdateAdminSchema.safeParse(parsed.data);
  if (!body.success) return NextResponse.json({ error: "Invalid admin update." }, { status: 400 });

  const isSelf = body.data.id === admin.id;
  const selfDisplayNameEdit = isSelf && body.data.displayName !== undefined && body.data.role === undefined && body.data.active === undefined;
  if (!canManageRole(admin.role) && !selfDisplayNameEdit) {
    return NextResponse.json({ error: "Admin user management access required." }, { status: 403 });
  }

  // Role escalation is refused outright, including on your own account.
  if (isSelf && (body.data.role !== undefined || body.data.active === false)) {
    return NextResponse.json({ error: "You cannot change your own role or deactivate your own account." }, { status: 400 });
  }

  const target = await getAdminUserById(body.data.id);
  if (!target) return NextResponse.json({ error: "Admin user not found." }, { status: 404 });

  if (!selfDisplayNameEdit) {
    if (!canModifyAdmin(admin.role, target.role)) {
      return NextResponse.json({ error: "You cannot modify an account at or above your own level." }, { status: 403 });
    }
    if (body.data.role !== undefined && !canAssignRole(admin.role, body.data.role)) {
      return NextResponse.json({ error: "You cannot assign a role at or above your own level." }, { status: 403 });
    }
  }

  try {
    const updated = await updateAdminUser(body.data.id, {
      displayName: body.data.displayName,
      role: body.data.role,
      active: body.data.active
    });
    await auditAdmin(admin, "admin.updated", "admin_user", updated.id, {
      role: updated.role,
      active: updated.active
    });
    return NextResponse.json({ admin: updated });
  } catch {
    return NextResponse.json({ error: "Unable to update admin user." }, { status: 400 });
  }
}
