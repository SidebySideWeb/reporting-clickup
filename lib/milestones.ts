import { addDays, workdaysBetween } from "./dates";
import type { Model, Project } from "./metrics";
import type { Task } from "./types";

export type MilestoneRow = {
  t: Task;
  project: Project;
  deliverable: string;
  clientDelivery: string | null;
  forecast: string | null;
  slipWd: number;
  status: "Due" | "Late" | "Done";
  teams: string[];
  feeding: Task[];
};

export function milestoneRows(m: Model): MilestoneRow[] {
  const byId = m.byId;
  const out: MilestoneRow[] = [];
  for (const project of m.projects) {
    for (const t of project.milestones) {
      const feeding = (
        t.dependencies.length
          ? t.dependencies.map((id) => byId.get(id)).filter(Boolean)
          : project.leaf.filter((x) => x.parent)
      ) as Task[];
      const feedDue = feeding.map((f) => f.due).filter(Boolean) as string[];
      const forecast = feedDue.length ? feedDue.sort().at(-1)! : t.due;
      const clientDelivery = t.clientDelivery || t.due;
      const slipWd =
        clientDelivery && forecast && forecast > clientDelivery
          ? workdaysBetween(addDays(clientDelivery, 1), forecast, m.holidays).length
          : 0;
      let status: MilestoneRow["status"] = "Due";
      if (t.done) status = "Done";
      else if (clientDelivery && clientDelivery < m.today) status = "Late";
      const teams = [...new Set(feeding.map((f) => f.team).filter(Boolean) as string[])];
      out.push({
        t,
        project,
        deliverable: String(t.fields["deliverable"] ?? t.name.replace(/^\[?Milestone\]?\s*/i, "")),
        clientDelivery,
        forecast,
        slipWd,
        status,
        teams,
        feeding,
      });
    }
  }
  return out.sort((a, b) => (a.clientDelivery || "").localeCompare(b.clientDelivery || ""));
}

/** Default: next 30 days plus all late (open). */
export function defaultMilestoneFilter(rows: MilestoneRow[], today: string) {
  const limit = addDays(today, 30);
  return rows.filter((r) => {
    if (r.status === "Late") return true;
    if (r.status === "Done") return false;
    if (!r.clientDelivery) return true;
    return r.clientDelivery <= limit;
  });
}
