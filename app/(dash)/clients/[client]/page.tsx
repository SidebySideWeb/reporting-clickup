import Link from "next/link";
import PrintButton from "@/components/PrintButton";
import { Card, HealthBadge, Kpi, Progress, TaskLink } from "@/components/ui";
import { addDays, fmtDate, fmtH } from "@/lib/dates";
import { rangeDates } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";
import type { Task } from "@/lib/types";

function periodLabel(from: string) {
  const [y, m] = from.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, 1)).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

function junkTask(t: Task) {
  const n = t.name.trim();
  if (n.length < 4) return true;
  if (!/[A-Za-zΑ-Ωα-ω]/.test(n)) return true;
  const first = /^(to do|unqualified|open|new)$/i.test(t.status.trim());
  if (t.spentH <= 0 && first) return true;
  return false;
}

export default async function ClientReport({
  params,
  searchParams,
}: {
  params: Promise<{ client: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { client: raw } = await params;
  const client = decodeURIComponent(raw);
  const { month } = await searchParams;
  const { m, ex } = await snapshot();
  const day = Number(m.today.slice(8, 10));
  const pick = month === "this" || month === "last" ? month : day <= 5 ? "last" : "this";
  const range = pick === "this" ? rangeDates("this-month", m.today) : rangeDates("last-month", m.today);
  const projects = m.projects.filter((p) => p.client === client && p.kind !== "internal");
  const active = projects.filter((p) => p.active);
  const period = ex.filter((e) => e.client === client && e.date >= range.from && e.date <= range.to);
  const supportEntries = period.filter((e) => e.category === "Support");
  const supportH = supportEntries.reduce((s, e) => s + e.hours, 0);
  const hoursByProject = new Map<string, number>();
  const hoursByTeam = new Map<string, number>();
  for (const e of period) {
    hoursByProject.set(e.project, (hoursByProject.get(e.project) ?? 0) + e.hours);
    const t = e.taskId ? m.byId.get(e.taskId) : undefined;
    const team = t?.team || m.personById.get(e.userId)?.team || "—";
    hoursByTeam.set(team, (hoursByTeam.get(team) ?? 0) + e.hours);
  }
  const supportTasks = m.leaf.filter(
    (t) => t.client === client && /support/i.test(t.listName) && !t.done && !junkTask(t),
  );
  const supportByTask = new Map<string, { name: string; url: string; hours: number }>();
  for (const e of supportEntries) {
    const row = supportByTask.get(e.taskId || e.taskName) ?? { name: e.taskName, url: "", hours: 0 };
    row.hours += e.hours;
    const t = e.taskId ? m.byId.get(e.taskId) : undefined;
    if (t) {
      row.url = t.url;
      row.name = t.name;
    }
    supportByTask.set(e.taskId || e.taskName, row);
  }
  const risks = projects.flatMap((p) => p.risks.map((t) => ({ t, project: p.name })));
  const doneDeliverables = projects.flatMap((p) =>
    p.milestones.filter((t) => t.done).map((t) => ({ t, project: p.name, date: t.clientDelivery || t.due })),
  );
  const next30 = addDays(m.today, 30);
  const coming = projects.flatMap((p) =>
    p.milestones
      .filter((t) => !t.done && (t.clientDelivery || t.due) && (t.clientDelivery || t.due)! >= m.today && (t.clientDelivery || t.due)! <= next30)
      .map((t) => ({ t, project: p.name, date: t.clientDelivery || t.due })),
  );

  return (
    <>
      <div className="page-head print-hide">
        <div>
          <p className="small"><Link href="/clients">← Clients</Link></p>
          <h1>{client}</h1>
          <p className="muted">
            Client report · {periodLabel(range.from)} · {fmtDate(range.from)} – {fmtDate(range.to)}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="pb-btn" href={`/clients/${encodeURIComponent(client)}?month=this`}>This month</Link>
          <Link className="pb-btn" href={`/clients/${encodeURIComponent(client)}?month=last`}>Last month</Link>
          <PrintButton />
        </div>
      </div>

      <div className="print-sheet">
        <div className="print-only brand-print">ANDKO · Client report · {client} · {periodLabel(range.from)}</div>
        <div className="grid kpis">
          <Kpi label="Active projects" value={active.length} />
          <Kpi label="Hours this period" value={`${fmtH(period.reduce((s, e) => s + e.hours, 0))}h`} />
          <Kpi label="Support hours this period" value={`${fmtH(supportH)}h`} />
          <Kpi label="Open risks" value={risks.length} />
        </div>

        <Card title="Active projects and progress">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Project</th><th>Health</th><th style={{ minWidth: 120 }}>Progress</th><th>Next delivery</th></tr></thead>
              <tbody>
                {active.map((p) => (
                  <tr key={p.key}>
                    <td>{p.name}</td>
                    <td><HealthBadge health={p.health} /></td>
                    <td><Progress value={p.progress} /></td>
                    <td>{p.nextMilestone ? fmtDate(p.nextMilestone.clientDelivery || p.nextMilestone.due) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="grid cols-2" style={{ marginTop: 18 }}>
          <Card title="Hours by project">
            <ul>
              {[...hoursByProject.entries()].sort((a, b) => b[1] - a[1]).map(([name, h]) => (
                <li key={name}>{name}: <strong>{fmtH(h)}h</strong></li>
              ))}
              {!hoursByProject.size ? <li className="muted">No hours in this period.</li> : null}
            </ul>
          </Card>
          <Card title="Hours by team">
            <ul>
              {[...hoursByTeam.entries()].sort((a, b) => b[1] - a[1]).map(([name, h]) => (
                <li key={name}>{name}: <strong>{fmtH(h)}h</strong></li>
              ))}
              {!hoursByTeam.size ? <li className="muted">No hours in this period.</li> : null}
            </ul>
          </Card>
        </div>

        <section className="block">
          <Card title="Completed deliverables">
            {!doneDeliverables.length ? <p className="muted">No completed milestones.</p> : (
              <ul>
                {doneDeliverables.map(({ t, project, date }) => (
                  <li key={t.id}><span className="ok">Done</span> · {fmtDate(date)} · {project} · <TaskLink url={t.url} name={t.name} /></li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        <section className="block">
          <Card title="Next 30 days">
            {!coming.length ? <p className="muted">No client deliveries in the next 30 days.</p> : (
              <ul>
                {coming.map(({ t, project, date }) => (
                  <li key={t.id}>{fmtDate(date)} · {project} · <TaskLink url={t.url} name={t.name} /></li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        <section className="block">
          <Card title="Support tasks and hours">
            <p>Hours this period: <strong>{fmtH(supportH)}h</strong></p>
            <ul>
              {[...supportByTask.values()].map((t) => (
                <li key={t.name + t.hours}><TaskLink url={t.url} name={t.name} /> · {fmtH(t.hours)}h</li>
              ))}
              {supportTasks.filter((t) => !supportByTask.has(t.id)).slice(0, 20).map((t) => (
                <li key={t.id}><TaskLink url={t.url} name={t.name} /></li>
              ))}
              {!supportByTask.size && !supportTasks.length ? <li className="muted">No support tasks in this period.</li> : null}
            </ul>
          </Card>
        </section>

        <section className="block">
          <Card title="Risks">
            {!risks.length ? <p className="ok">No open risks.</p> : (
              <ul>
                {risks.map(({ t, project }) => (
                  <li key={t.id}><TaskLink url={t.url} name={t.name} /> · {project}</li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </>
  );
}
