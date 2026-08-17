import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminUser, currentAdmin, listAdminUsers, updateAdminUser } from "@/lib/auth";
import { canManageRole } from "@/lib/permissions";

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
  email: z.string().email(),
  password: z.string().min(8).max(128),
  displayName: z.string().min(2).max(100),
  role: AdminRoleSchema
});

const UpdateAdminSchema = z.object({
  id: z.string().min(1),
  displayName: z.string().min(2).max(100).optional(),
  role: AdminRoleSchema.optional(),
  active: z.boolean().optional()
});

export async function GET() {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password first." }, { status: 403 });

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

  const body = CreateAdminSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Invalid admin user details." }, { status: 400 });

  try {
    const created = await createAdminUser(body.data);
    return NextResponse.json({ admin: created });
  } catch {
    return NextResponse.json({ error: "Unable to create admin user. Check Supabase configuration and duplicate emails." }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password first." }, { status: 403 });

  const body = UpdateAdminSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Invalid admin update." }, { status: 400 });
  const isSelfDisplayNameEdit = body.data.id === admin.id && body.data.displayName && body.data.role === undefined && body.data.active === undefined;
  if (!canManageRole(admin.role) && !isSelfDisplayNameEdit) {
    return NextResponse.json({ error: "Admin user management access required." }, { status: 403 });
  }

  if (body.data.id === admin.id && body.data.active === false) {
    return NextResponse.json({ error: "You cannot deactivate your own account." }, { status: 400 });
  }

  try {
    const updated = await updateAdminUser(body.data.id, {
      displayName: body.data.displayName,
      role: body.data.role,
      active: body.data.active
    });
    return NextResponse.json({ admin: updated });
  } catch {
    return NextResponse.json({ error: "Unable to update admin user." }, { status: 400 });
  }
}
