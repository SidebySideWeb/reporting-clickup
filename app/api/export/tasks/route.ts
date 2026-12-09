import { csvResponse } from "@/lib/csv";
import { fmtDate } from "@/lib/dates";
import { has, wdSince } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";

export const runtime = "nodejs";

export async function GET() {
  const { m } = await snapshot();
  const open = m.leaf.filter((t) => !t.done && !has(t, "unqualified"));
  return csvResponse("tasks.csv", [
    ["Task", "Status", "Team", "Assignees", "Blocked reason", "Age wd", "Due", "Client", "ClickUp"],
    ...open.map((t) => [
      t.name,
      t.status,
      t.team,
      t.assignees.map((a) => a.name).join("; "),
      t.blockedReason,
      wdSince(m, t.updated),
      fmtDate(t.due),
      t.client,
      t.url,
    ]),
  ]);
}
