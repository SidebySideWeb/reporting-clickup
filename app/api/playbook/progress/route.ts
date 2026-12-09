import { kvEnabled, kvGet, kvKeys, kvSet } from "@/lib/kv";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  if (!kvEnabled()) return NextResponse.json({ ok: true, stored: false });
  const body = (await req.json().catch(() => null)) as { person?: string; period?: string; steps?: Record<string, boolean> } | null;
  if (!body?.person || !body.period || !body.steps) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const person = String(body.person).slice(0, 80);
  const period = String(body.period).slice(0, 40);
  await kvSet(`playbook:${person}:${period}`, body.steps);
  return NextResponse.json({ ok: true, stored: true });
}

export async function GET(req: NextRequest) {
  if (!kvEnabled()) return NextResponse.json({ enabled: false, rows: [] });
  const week = req.nextUrl.searchParams.get("week");
  if (!week) return NextResponse.json({ error: "week required" }, { status: 400 });
  const keys = await kvKeys("playbook:");
  const rows: { person: string; period: string; steps: Record<string, boolean> }[] = [];
  for (const key of keys) {
    if (!key.includes(`:${week}`) && !key.endsWith(`:${week}`)) {
      // also accept keys where period is the week start embedded
      if (!key.includes(week)) continue;
    }
    const parts = key.split(":");
    // playbook:<person>:<period>
    if (parts.length < 3) continue;
    const person = parts[1];
    const period = parts.slice(2).join(":");
    if (!period.includes(week) && period !== `w:${week}` && period !== week) continue;
    const steps = (await kvGet<Record<string, boolean>>(key)) || {};
    rows.push({ person, period, steps });
  }
  return NextResponse.json({ enabled: true, rows });
}
