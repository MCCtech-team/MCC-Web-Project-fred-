import { NextResponse } from "next/server";
import { z } from "zod";
import { adminDraft } from "@/lib/ai";
import { currentAdmin } from "@/lib/auth";
import { readDb } from "@/lib/store";

const DraftSchema = z.object({
  prompt: z.string().min(3).max(1500)
});

export async function POST(request: Request) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  if (admin.mustChangePassword) return NextResponse.json({ error: "Change your password before using the dashboard." }, { status: 403 });

  const body = DraftSchema.safeParse(await request.json());
  if (!body.success) return NextResponse.json({ error: "Add a clear drafting request." }, { status: 400 });

  const db = await readDb();
  const draft = await adminDraft(db, body.data.prompt);
  return NextResponse.json({ draft });
}
