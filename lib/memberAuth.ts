import { NextResponse } from "next/server";
import { currentAdmin } from "./auth";
import { hasPermission, type PermissionKey } from "./permissions";
import type { AdminUser } from "./types";

/**
 * Authorization ladder shared by the members admin routes, mirroring
 * app/api/admin/[collection]/route.ts: 401 no session -> 403 forced password
 * change -> 403 missing permission.
 *
 * Reads gate on `view_members`; every mutation gates on `manage_members`.
 */
export async function requireMemberAccess(
  permission: PermissionKey,
  subject = "manage members"
): Promise<{ admin: AdminUser; error?: undefined } | { admin?: undefined; error: NextResponse }> {
  const admin = await currentAdmin();
  if (!admin) {
    return { error: NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 }) };
  }
  if (admin.mustChangePassword) {
    return { error: NextResponse.json({ ok: false, error: "Change your password first." }, { status: 403 }) };
  }
  if (!hasPermission(admin.role, permission)) {
    return { error: NextResponse.json({ ok: false, error: `You do not have permission to ${subject}.` }, { status: 403 }) };
  }
  return { admin };
}
