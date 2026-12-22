import { Card, Kpi, TaskLink } from "@/components/ui";
import { CONFIG, canonicalTeam, sameTeam } from "@/lib/config";
import { fmtDate } from "@/lib/dates";
import { WORK_ITEMS_HINT, has, wdSince, workItems } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string; person?: string; client?: string; project?: string }>;
}) {
  const sp = await searchParams;
  const { m } = await snapshot();
  let open = workItems(m);
  if (sp.team) open = open.filter((t) => sameTeam(t.team, canonicalTeam(sp.team)));
  if (sp.person) open = open.filter((t) => t.assignees.some((a) => String(a.id) === sp.person || a.name === sp.person));
  if (sp.client) open = open.filter((t) => (t.client || "").toLowerCase() === sp.client!.toLowerCase());
  if (sp.project) open = open.filter((t) => t.projectKey === sp.project);

  const blocked = open
    .filter((t) => t.blocked || has(t, "blocked"))
    .map((t) => ({ t, age: wdSince(m, t.updated) }))
    .sort((a, b) => b.age - a.age || (b.age > CONFIG.blockedRedDays ? 1 : 0));
  const ready = open
    .filter((t) => t.readyQa || has(t, "ready for qa"))
    .map((t) => ({ t, age: wdSince(m, t.updated) }))
    .sort((a, b) => b.age - a.age);
  const overdue = open.filter((t) => t.due && t.due < m.today).sort((a, b) => (a.due! < b.due! ? -1 : 1));
  const byStatus = new Map<string, number>();
  for (const t of open) byStatus.set(t.status || "(none)", (byStatus.get(t.status || "(none)") ?? 0) + 1);

  const priority = [
    ...blocked.filter((x) => x.age > CONFIG.blockedRedDays),
    ...ready.filter((x) => x.age > CONFIG.readyQaWarnDays),
    ...blocked.filter((x) => x.age <= CONFIG.blockedRedDays),
    ...ready.filter((x) => x.age <= CONFIG.readyQaWarnDays),
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Task progress</h1>
          <p className="muted">What is moving, blocked or waiting for QA. Leads and QA, daily.</p>
        </div>
        <a className="pb-btn" href="/api/export/tasks">Download CSV</a>
      </div>

      <form className="card pb-prefs" method="GET">
        <div className="field-row" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
          <div>
            <label htmlFor="team">Team</label>
            <select id="team" name="team" defaultValue={canonicalTeam(sp.team) || ""}>
              <option value="">All</option>
              {CONFIG.teams.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="person">Person</label>
            <select id="person" name="person" defaultValue={sp.person || ""}>
              <option value="">All</option>
              {m.people.map((p) => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="client">Client</label>
            <select id="client" name="client" defaultValue={sp.client || ""}>
              <option value="">All</option>
              {[...new Set(m.projects.map((p) => p.client))].sort().map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>
        <button type="submit" className="pb-btn" style={{ marginTop: 10 }}>Apply</button>
      </form>

      <div className="grid kpis">
        <Kpi label="Open work items" value={open.length} title={WORK_ITEMS_HINT} sub={WORK_ITEMS_HINT} />
        <Kpi label="Blocked" value={blocked.length} sub={`>${CONFIG.blockedRedDays} wd: ${blocked.filter((x) => x.age > CONFIG.blockedRedDays).length}`} />
        <Kpi label="Ready for QA" value={ready.length} sub={`>${CONFIG.readyQaWarnDays} wd: ${ready.filter((x) => x.age > CONFIG.readyQaWarnDays).length}`} />
        <Kpi label="Overdue" value={overdue.length} />
      </div>

      <div className="grid cols-2">
        <Card title="By status">
          <ul>
            {[...byStatus.entries()].sort((a, b) => b[1] - a[1]).map(([s, n]) => (
              <li key={s}>{s}: <strong>{n}</strong></li>
            ))}
          </ul>
        </Card>
        <Card title="Priority queue" aside="Blocked >3 wd and Ready for QA >2 wd first">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Task</th><th>Status</th><th className="num">Age</th></tr></thead>
              <tbody>
                {priority.slice(0, 20).map(({ t, age }) => (
                  <tr key={t.id}>
                    <td><TaskLink url={t.url} name={t.name} /><div className="small">{t.assignees.map((a) => a.name).join(", ") || "Unassigned"}</div></td>
                    <td>{t.status}</td>
                    <td className={`num ${age > 2 ? "flag" : ""}`}>{age}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <section className="block">
        <Card title="Blocked" aside="Reason and owner">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Task</th><th>Reason</th><th>Owner</th><th className="num">Days blocked</th><th>Due</th></tr></thead>
              <tbody>
                {blocked.map(({ t, age }) => (
                  <tr key={t.id}>
                    <td><TaskLink url={t.url} name={t.name} /></td>
                    <td>{t.blockedReason || <span className="flag">Missing</span>}</td>
                    <td>{t.assignees.map((a) => a.name).join(", ") || "–"}</td>
                    <td className={`num ${age > CONFIG.blockedRedDays ? "flag" : ""}`}>{age}</td>
                    <td>{fmtDate(t.due)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!blocked.length ? <p className="ok" style={{ padding: 8 }}>Nothing blocked.</p> : null}
          </div>
        </Card>
      </section>
    </>
  );
}
