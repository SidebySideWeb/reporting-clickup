import { snapshot } from "@/lib/snapshot";
import { writeWeekSnapshot } from "@/lib/weeklySnapshot";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (secret && auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { m } = await snapshot();
  const result = await writeWeekSnapshot(m.projects);
  return NextResponse.json({ ok: true, ...result, projects: m.projects.length });
}

export async function POST(req: NextRequest) {
  return GET(req);
}
