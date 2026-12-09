import { csvResponse } from "@/lib/csv";
import { fmtDate } from "@/lib/dates";
import { defaultMilestoneFilter, milestoneRows } from "@/lib/milestones";
import { snapshot } from "@/lib/snapshot";

export const runtime = "nodejs";

export async function GET() {
  const { m } = await snapshot();
  const rows = defaultMilestoneFilter(milestoneRows(m), m.today);
  return csvResponse("milestones.csv", [
    ["Deliverable", "Client delivery", "Forecast", "Slip wd", "Status", "Teams", "Project", "Client", "Feeding"],
    ...rows.map((r) => [
      r.deliverable,
      fmtDate(r.clientDelivery),
      fmtDate(r.forecast),
      r.slipWd,
      r.status,
      r.teams.join("; "),
      r.project.name,
      r.project.client,
      r.feeding.map((f) => f.name).join("; "),
    ]),
  ]);
}
