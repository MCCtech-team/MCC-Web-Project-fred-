import { NextResponse } from "next/server";
import { currentAdmin } from "./auth";
import { hasPermission, type PermissionKey } from "./permissions";
import type { AdminUser } from "./types";

/**
 * One authorization ladder for every admin route:
 *   401 no session -> 403 forced password change -> 403 missing permission.
 *
 * Several routes called `currentAdmin()` and stopped there, so an account that
 * still had `must_change_password` set could read data and run AI jobs. Others
 * forgot the permission check entirely. Route handlers now use this instead of
 * re-implementing two of the three steps.
 */
type AdminGate = { admin: AdminUser; error?: undefined } | { admin?: undefined; error: NextResponse };

export async function requireAdminAccess(permission?: PermissionKey, subject = "this area"): Promise<AdminGate> {
  const admin = await currentAdmin();
  if (!admin) {
    return { error: NextResponse.json({ ok: false, error: "Admin login required." }, { status: 401 }) };
  }
  if (admin.mustChangePassword) {
    return { error: NextResponse.json({ ok: false, error: "Change your password first." }, { status: 403 }) };
  }
  if (permission && !hasPermission(admin.role, permission)) {
    return { error: NextResponse.json({ ok: false, error: `You do not have permission to ${subject}.` }, { status: 403 }) };
  }
  return { admin };
}
