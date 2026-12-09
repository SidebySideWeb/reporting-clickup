import { csvResponse } from "@/lib/csv";
import { fmtDate, fmtH } from "@/lib/dates";
import { snapshot } from "@/lib/snapshot";

export const runtime = "nodejs";

export async function GET() {
  const { m } = await snapshot();
  const ORDER = { Red: 0, Amber: 1, Green: 2 } as const;
  const list = m.projects
    .filter((p) => p.active || p.tasks.length)
    .sort((a, b) => ORDER[a.health] - ORDER[b.health] || (b.slipWd ?? 0) - (a.slipWd ?? 0));
  const rows = [
    ["Client", "Project", "Type", "PM", "Start", "Client delivery", "Forecast end", "Slip (wd)", "Estimate h", "Progress %", "Health", "Next delivery", "Next date"],
    ...list.map((p) => [
      p.client,
      p.name,
      p.kind,
      p.pm,
      fmtDate(p.baselineStart),
      fmtDate(p.clientDelivery ?? p.baseline),
      fmtDate(p.forecast),
      p.slipWd ?? 0,
      fmtH(p.estH),
      Math.round(p.progress * 100),
      p.health,
      p.nextMilestone?.name ?? "",
      fmtDate(p.nextMilestone?.clientDelivery || p.nextMilestone?.due || null),
    ]),
  ];
  return csvResponse("project-register.csv", rows);
}
