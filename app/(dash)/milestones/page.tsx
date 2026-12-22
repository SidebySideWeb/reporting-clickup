import Link from "next/link";
import { Card, Kpi, RangeNav, TaskLink } from "@/components/ui";
import { CONFIG, canonicalTeam, sameTeam } from "@/lib/config";
import { fmtDate } from "@/lib/dates";
import { defaultMilestoneFilter, milestoneRows } from "@/lib/milestones";
import { snapshot } from "@/lib/snapshot";

export default async function MilestonesPage({
  searchParams,
}: {
  searchParams: Promise<{ team?: string; view?: string }>;
}) {
  const { team: rawTeam = "all", view = "default" } = await searchParams;
  const team = rawTeam === "all" ? "all" : canonicalTeam(rawTeam) || rawTeam;
  const { m } = await snapshot();
  const all = milestoneRows(m);
  let rows = view === "all" ? all : defaultMilestoneFilter(all, m.today);
  if (team !== "all") rows = rows.filter((r) => r.teams.some((x) => sameTeam(x, team)) || sameTeam(r.t.team, team));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Milestone report</h1>
          <p className="muted">Client deliveries due, late or done, and what feeds them. Leads read this before Monday planning.</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <RangeNav
            base="/milestones"
            param="view"
            current={view}
            options={[
              { id: "default", label: "Next 30 + late" },
              { id: "all", label: "All" },
            ]}
          />
          <a className="pb-btn" href="/api/export/milestones">Download CSV</a>
        </div>
      </div>

      <nav className="seg" aria-label="Team">
        <Link href={`/milestones?view=${view}&team=all`} aria-current={team === "all" ? "true" : undefined}>All teams</Link>
        {CONFIG.teams.map((t) => (
          <Link key={t} href={`/milestones?view=${view}&team=${t}`} aria-current={team === t ? "true" : undefined}>
            {t}
          </Link>
        ))}
      </nav>
      <p className="small" style={{ margin: "8px 0 14px" }}>Before Monday planning: pick your team above.</p>

      <div className="grid kpis">
        <Kpi label="Shown" value={rows.length} />
        <Kpi label="Late" value={rows.filter((r) => r.status === "Late").length} />
        <Kpi label="Due" value={rows.filter((r) => r.status === "Due").length} />
      </div>

      <Card>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Deliverable</th>
                <th>Client delivery</th>
                <th>Forecast</th>
                <th className="num">Slip (wd)</th>
                <th>Status</th>
                <th>Teams</th>
                <th>Project</th>
                <th>Feeding tasks</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.t.id}>
                  <td><TaskLink url={r.t.url} name={r.deliverable} /></td>
                  <td>{fmtDate(r.clientDelivery)}</td>
                  <td>{fmtDate(r.forecast)}</td>
                  <td className={`num ${r.slipWd > 0 ? "flag" : ""}`}>{r.slipWd}</td>
                  <td>
                    <span className={r.status === "Late" ? "flag" : r.status === "Done" ? "ok" : ""}>{r.status}</span>
                  </td>
                  <td>{r.teams.join(", ") || "–"}</td>
                  <td>{r.project.name}<div className="small">{r.project.client}</div></td>
                  <td className="small">
                    {r.feeding.slice(0, 4).map((f) => (
                      <div key={f.id}><TaskLink url={f.url} name={f.name} /></div>
                    ))}
                    {r.feeding.length > 4 ? `+${r.feeding.length - 4} more` : null}
                    {!r.feeding.length ? "–" : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length ? <p className="muted" style={{ padding: 12 }}>No milestones in this view.</p> : null}
        </div>
      </Card>
    </>
  );
}
