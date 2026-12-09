import { csvResponse } from "@/lib/csv";
import { CONFIG } from "@/lib/config";
import { addDays, fmtDate, fmtH, isWorkday, weekStart } from "@/lib/dates";
import { snapshot } from "@/lib/snapshot";
import { NextRequest } from "next/server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const weekParam = req.nextUrl.searchParams.get("week");
  const { m, ex } = await snapshot();
  const week = weekParam && /^\d{4}-\d{2}-\d{2}$/.test(weekParam) ? weekStart(weekParam) : weekStart(m.today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter((d) => isWorkday(d, m.holidays));
  const header = ["Person", "Team", ...days.map(fmtDate), "Total", "Contracted", "Coverage %"];
  const rows = m.people.map((p) => {
    const cells = days.map((d) => ex.filter((e) => e.userId === p.id && e.date === d).reduce((s, e) => s + e.hours, 0));
    const tracked = cells.reduce((s, h) => s + h, 0);
    const contracted = (p.contractedHours / 5) * days.length;
    const coverage = contracted > 0 ? Math.round((tracked / contracted) * 100) : "";
    return [p.name, p.team, ...cells.map((h) => (h ? fmtH(h) : "")), fmtH(tracked), fmtH(contracted), coverage];
  });
  void CONFIG;
  return csvResponse(`timesheets-${week}.csv`, [header, ...rows]);
}
