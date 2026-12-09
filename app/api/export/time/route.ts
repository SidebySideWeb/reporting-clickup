import { csvResponse } from "@/lib/csv";
import { fmtDate, fmtH } from "@/lib/dates";
import { RANGES, rangeDates, type RangeId } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";
import { NextRequest } from "next/server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const range = req.nextUrl.searchParams.get("range") || "this-week";
  const id = (RANGES.some((r) => r.id === range) ? range : "this-week") as RangeId;
  const { m, ex } = await snapshot();
  const { from, to } = rangeDates(id, m.today);
  const rows = ex.filter((e) => e.date >= from && e.date <= to);
  return csvResponse(`time-${id}.csv`, [
    ["Date", "Person", "Task", "Project", "Client", "Category", "Hours", "Billable"],
    ...rows.map((e) => [fmtDate(e.date), e.userName, e.taskName, e.project, e.client, e.category, fmtH(e.hours), e.billable ? "yes" : "no"]),
  ]);
}
