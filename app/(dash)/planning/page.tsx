import { Fragment } from "react";
import { HeatCell, Kpi, RangeNav } from "@/components/ui";
import { CONFIG, canonicalTeam, sameTeam } from "@/lib/config";
import { addDays, fmtDate, fmtH, weekStart } from "@/lib/dates";
import { computePlanning, workItems } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";

export default async function Planning({ searchParams }: { searchParams: Promise<{ team?: string }> }) {
  const rawTeam = (await searchParams).team || "all";
  const team = rawTeam === "all" ? "all" : canonicalTeam(rawTeam) || rawTeam;
  const { m, ex } = await snapshot();
  const p = computePlanning(m, 8);
  const rows = p.rows.filter((r) => team === "all" || sameTeam(r.team, team));
  const teams = [...new Set(rows.map((r) => r.team))];
  const next4 = p.teamRows.filter((t) => team === "all" || sameTeam(t.team, team));
  const free4 = next4.reduce((s, t) => s + t.cells.slice(0, 4).reduce((a, c) => a + c.free, 0), 0);
  const overWeeks = next4.reduce((s, t) => s + t.cells.filter((c) => c.free < 0).length, 0);
  const unscheduled = rows.reduce((s, r) => s + r.unscheduled, 0);
  const overdueH = rows.reduce((s, r) => s + r.overdueH, 0);
  const wipFlag = rows.filter((r) => r.inProgress > 2).length;
  const unassignedOpen = workItems(m).filter((t) => t.estimateH > 0 && t.assignees.length === 0);
  const unassignedByTeam = CONFIG.teams.map((tm) => ({
    team: tm,
    hours: unassignedOpen.filter((t) => sameTeam(t.team, tm)).reduce((s, t) => s + Math.max(0, t.estimateH - t.spentH), 0),
    count: unassignedOpen.filter((t) => sameTeam(t.team, tm)).length,
  }));
  const ws = weekStart(m.today);
  const we = addDays(ws, 6);
  const rentRows = m.people
    .filter((person) => person.rentResources)
    .map((person) => {
      const weekH = ex
        .filter((e) => e.userId === person.id && e.date >= ws && e.date <= we && e.category === "Rent Resources")
        .reduce((s, e) => s + e.hours, 0);
      return { person, contracted: person.contractedHours, weekH };
    });

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Capacity & workload</h1>
          <p className="muted">Planned load against capacity, per person and week (reports PM6, PM7, L1). Used for the Monday 09:30 planning meeting.</p>
        </div>
        <RangeNav base="/planning" param="team" current={team} options={[{ id: "all", label: "All teams" }, ...CONFIG.teams.map((t) => ({ id: t, label: t }))]} />
      </div>

      <div className="grid kpis">
        <Kpi label="Free capacity, next 4 weeks" value={`${fmtH(free4)}h`} sub="at 80% after future planned load" />
        <Kpi label="Overdue hours" value={`${fmtH(overdueH)}h`} sub="past due, not in weekly load" />
        <Kpi label="Team-weeks over capacity" value={overWeeks} sub="in the next 4 weeks" />
        <Kpi label="Unscheduled work" value={`${fmtH(unscheduled)}h`} sub="estimated, but no due date" />
        <Kpi label="People above WIP limit" value={wipFlag} sub="more than 2 tasks In progress" />
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Person</th>
              {p.weeks.map((w, i) => (
                <th key={w} className="num">{i === 0 ? "This week" : fmtDate(w).slice(0, 5)}</th>
              ))}
              <th className="num">Overdue</th>
              <th className="num">No date</th>
              <th className="num">WIP</th>
            </tr>
          </thead>
          <tbody>
            {(team === "all" ? p.teamRows.map((t) => t.team) : teams).map((tm) => {
              const tr = p.teamRows.find((t) => sameTeam(t.team, tm));
              return (
                <Fragment key={tm}>
                  <tr className="group-row">
                    <td>{tm}</td>
                    {tr
                      ? tr.cells.map((c, i) => (
                          <td key={i} className="num">
                            {fmtH(c.load)}/{fmtH(c.plan)}h
                          </td>
                        ))
                      : p.weeks.map((w) => <td key={w} />)}
                    <td /><td /><td />
                  </tr>
                  {rows.filter((r) => sameTeam(r.team, tm)).map((r) => (
                    <tr key={r.key}>
                      <td>{r.name}</td>
                      {r.cells.map((c, i) => (
                        <HeatCell key={i} load={c.load} plan={c.plan} cap={c.cap} />
                      ))}
                      <td className={`num ${r.overdueH > 0 ? "flag" : ""}`}>{r.overdueH ? `${fmtH(r.overdueH)}h · ${r.overdueN}` : "–"}</td>
                      <td className="num">{r.unscheduled > 0 ? `${fmtH(r.unscheduled)}h` : "–"}</td>
                      <td className={`num ${r.inProgress > 2 ? "flag" : ""}`}>{r.inProgress || "–"}</td>
                    </tr>
                  ))}
                </Fragment>
              );
            })}
            {rows.filter((r) => r.team === "—").map((r) => (
              <tr key={r.key}>
                <td>{r.name}</td>
                {r.cells.map((c, i) => (
                  <HeatCell key={i} load={c.load} plan={c.plan} cap={c.cap} />
                ))}
                <td className={`num ${r.overdueH > 0 ? "flag" : ""}`}>{r.overdueH ? `${fmtH(r.overdueH)}h · ${r.overdueN}` : "–"}</td>
                <td className="num">{r.unscheduled > 0 ? `${fmtH(r.unscheduled)}h` : "–"}</td>
                <td />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="legend">
        <span><i style={{ background: "var(--tint-low)", border: "1px solid var(--line)" }} />Under 60% of plannable hours (free)</span>
        <span><i style={{ background: "var(--tint-good)", border: "1px solid var(--line)" }} />60–100% (ok)</span>
        <span><i style={{ background: "var(--tint-crit)", border: "1px solid var(--line)" }} />Over 100%</span>
      </div>
      <section className="block">
        <div className="card table-wrap">
          <h2>Unassigned hours (open estimate, no assignee)</h2>
          <table>
            <thead><tr><th>Team</th><th className="num">Tasks</th><th className="num">Remaining h</th></tr></thead>
            <tbody>
              {unassignedByTeam.map((r) => (
                <tr key={r.team}>
                  <td>{r.team}</td>
                  <td className="num">{r.count}</td>
                  <td className={`num ${r.hours > 0 ? "flag" : ""}`}>{fmtH(r.hours)}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block">
        <div className="card table-wrap">
          <h2>Rent Resources coverage</h2>
          {!rentRows.length ? (
            <p className="muted">No rented people in <code>config/capacity.json</code> (set <code>rentResources: true</code> and <code>contractedHours</code>).</p>
          ) : (
            <table>
              <thead><tr><th>Person</th><th className="num">Contracted / week</th><th className="num">Tracked on capacity task this week</th><th className="num">Coverage</th></tr></thead>
              <tbody>
                {rentRows.map(({ person, contracted, weekH }) => (
                  <tr key={person.id}>
                    <td>{person.name}</td>
                    <td className="num">{fmtH(contracted)}h</td>
                    <td className="num">{fmtH(weekH)}h</td>
                    <td className={`num ${contracted && weekH / contracted < CONFIG.coverageMin ? "flag" : ""}`}>
                      {contracted ? `${Math.round((weekH / contracted) * 100)}%` : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <p className="small" style={{ marginTop: 10 }}>
        Each cell shows planned load / plannable hours (80% of capacity). Planned load = remaining Time Estimate of open tasks due on or after today, spread evenly over working days between start (or today) and due. Overdue hours sit in their own column. Capacity comes from <code>config/capacity.json</code>.
      </p>
    </>
  );
}
