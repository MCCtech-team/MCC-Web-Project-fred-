import { NextResponse } from "next/server";
import { requireMemberAccess } from "@/lib/memberAuth";
import { isMemberPeriod, readMemberMetrics } from "@/lib/members";
import { sanitizeSupabaseError } from "@/lib/supabase";

/** Aggregated membership statistics for the metrics board. */
export async function GET(request: Request) {
  const gate = await requireMemberAccess("view_members");
  if (gate.error) return gate.error;

  const { searchParams } = new URL(request.url);
  const requested = searchParams.get("period") || "monthly";
  if (!isMemberPeriod(requested)) {
    return NextResponse.json({ ok: false, error: "period must be daily, weekly, monthly or yearly." }, { status: 400 });
  }

  try {
    const metrics = await readMemberMetrics(requested);
    return NextResponse.json({ ok: true, metrics });
  } catch (error) {
    return NextResponse.json({ ok: false, error: `Failed to load metrics: ${sanitizeSupabaseError(error)}` }, { status: 500 });
  }
}
