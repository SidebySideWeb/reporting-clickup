import Link from "next/link";
import PrintButton from "@/components/PrintButton";
import { Card, HealthBadge, Kpi, Progress, TaskLink } from "@/components/ui";
import { fmtDate, fmtH, monthStart } from "@/lib/dates";
import { rangeDates } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";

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
  const projects = m.projects.filter((p) => p.client === client && p.kind !== "internal");
  const active = projects.filter((p) => p.active);
  const range = month === "this" ? rangeDates("this-month", m.today) : rangeDates("last-month", m.today);
  const supportH = ex
    .filter((e) => e.client === client && e.category === "Support" && e.date >= range.from && e.date <= range.to)
    .reduce((s, e) => s + e.hours, 0);
  const supportTasks = m.leaf.filter((t) => t.client === client && /support/i.test(t.listName) && !t.done);
  const risks = projects.flatMap((p) => p.risks.map((t) => ({ t, project: p.name })));
  const milestones = projects.flatMap((p) =>
    p.milestones.map((t) => ({ t, project: p.name, done: t.done, date: t.clientDelivery || t.due })),
  );

  return (
    <>
      <div className="page-head print-hide">
        <div>
          <p className="small"><Link href="/clients">← Clients</Link></p>
          <h1>{client}</h1>
          <p className="muted">
            Client report · {fmtDate(range.from)} – {fmtDate(range.to)} (month of {monthStart(range.to).slice(0, 7)})
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="pb-btn" href={`/clients/${encodeURIComponent(client)}?month=this`}>This month</Link>
          <Link className="pb-btn" href={`/clients/${encodeURIComponent(client)}?month=last`}>Last month</Link>
          <PrintButton />
        </div>
      </div>

      <div className="print-sheet">
        <div className="print-only brand-print">ANDKO · Client report · {client}</div>
        <div className="grid kpis">
          <Kpi label="Active projects" value={active.length} />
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
                    <td><Link href={`/projects/${encodeURIComponent(p.key)}`}>{p.name}</Link></td>
                    <td><HealthBadge health={p.health} /></td>
                    <td><Progress value={p.progress} /></td>
                    <td>{p.nextMilestone ? fmtDate(p.nextMilestone.clientDelivery || p.nextMilestone.due) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <section className="block">
          <Card title="Milestones">
            <ul>
              {milestones
                .filter((x) => x.date)
                .sort((a, b) => (a.date! < b.date! ? -1 : 1))
                .map(({ t, project, done, date }) => (
                  <li key={t.id}>
                    {done ? <span className="ok">Done</span> : <span>Coming</span>} · {fmtDate(date)} · {project} · <TaskLink url={t.url} name={t.name} />
                  </li>
                ))}
            </ul>
          </Card>
        </section>

        <section className="block">
          <Card title="Support tasks and hours">
            <p>Hours this period: <strong>{fmtH(supportH)}h</strong></p>
            <ul>
              {supportTasks.slice(0, 20).map((t) => (
                <li key={t.id}><TaskLink url={t.url} name={t.name} /></li>
              ))}
              {!supportTasks.length ? <li className="muted">No open support tasks.</li> : null}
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
