import Link from "next/link";
import { Card, Kpi } from "@/components/ui";
import { CONFIG } from "@/lib/config";
import { addDays, fmtDate, fmtH, isWorkday, weekStart } from "@/lib/dates";
import { snapshot } from "@/lib/snapshot";

export default async function TimesheetsPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string; person?: string }>;
}) {
  const { week: weekParam, person } = await searchParams;
  const { m, ex } = await snapshot();
  const week = weekParam && /^\d{4}-\d{2}-\d{2}$/.test(weekParam) ? weekStart(weekParam) : weekStart(m.today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i)).filter((d) => isWorkday(d, m.holidays));
  const people = person ? m.people.filter((p) => String(p.id) === person) : m.people;

  const grid = people.map((p) => {
    const cells = days.map((d) => {
      const hours = ex.filter((e) => e.userId === p.id && e.date === d).reduce((s, e) => s + e.hours, 0);
      return { d, hours };
    });
    const tracked = cells.reduce((s, c) => s + c.hours, 0);
    const contracted = (p.contractedHours / 5) * days.length;
    const coverage = contracted > 0 ? tracked / contracted : null;
    return { p, cells, tracked, contracted, coverage };
  });

  const under = grid.filter((g) => g.coverage !== null && g.coverage < CONFIG.coverageMin);
  const drill = person ? ex.filter((e) => String(e.userId) === person && e.date >= week && e.date <= addDays(week, 6)) : [];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Timesheets</h1>
          <p className="muted">
            Week of {fmtDate(week)}. Under {Math.round(CONFIG.coverageMin * 100)}% of contracted hours is flagged for the Friday and Monday checks.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="pb-btn" href={`/timesheets?week=${addDays(week, -7)}`}>Previous</Link>
          <Link className="pb-btn" href={`/timesheets?week=${addDays(week, 7)}`}>Next</Link>
          <a className="pb-btn" href={`/api/export/timesheets?week=${week}`}>Download CSV</a>
        </div>
      </div>

      <div className="grid kpis">
        <Kpi label="People under 90%" value={under.length} />
        <Kpi label="Working days" value={days.length} />
      </div>

      <Card title="Person × day">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Person</th>
                {days.map((d) => <th key={d} className="num">{fmtDate(d)}</th>)}
                <th className="num">Total</th>
                <th className="num">Contracted</th>
                <th className="num">Coverage</th>
              </tr>
            </thead>
            <tbody>
              {grid.map(({ p, cells, tracked, contracted, coverage }) => (
                <tr key={p.id}>
                  <td>
                    <Link href={`/timesheets?week=${week}&person=${p.id}`}>{p.name}</Link>
                    <div className="small">{p.team}</div>
                  </td>
                  {cells.map((c) => (
                    <td key={c.d} className="num">{c.hours ? `${fmtH(c.hours)}h` : "–"}</td>
                  ))}
                  <td className="num">{fmtH(tracked)}h</td>
                  <td className="num">
                    {fmtH(contracted)}h
                    {days.length !== 5 ? <div className="small">{fmtH(contracted)}h ({days.length} working days)</div> : null}
                  </td>
                  <td className={`num ${coverage !== null && coverage < CONFIG.coverageMin ? "flag" : ""}`}>
                    {coverage === null ? "–" : `${Math.round(coverage * 100)}%`}
                    {coverage !== null && coverage < CONFIG.coverageMin ? " · under" : coverage !== null ? " · ok" : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <section className="block">
        <Card title="Missing time" aside="Coverage under 90%">
          {!under.length ? <p className="ok">Everyone is at or above 90%.</p> : (
            <ul>
              {under.map(({ p, coverage, tracked, contracted }) => (
                <li key={p.id}>
                  <Link href={`/timesheets?week=${week}&person=${p.id}`}>{p.name}</Link>
                  {" — "}
                  {fmtH(tracked)}h of {fmtH(contracted)}h ({Math.round((coverage || 0) * 100)}%)
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      {person ? (
        <section className="block">
          <Card title={`Entries · ${grid[0]?.p.name || person}`}>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Task</th><th>Project</th><th>Client</th><th>Category</th><th className="num">Hours</th></tr></thead>
                <tbody>
                  {drill.sort((a, b) => a.date.localeCompare(b.date)).map((e) => (
                    <tr key={e.id}>
                      <td>{fmtDate(e.date)}</td>
                      <td>{e.taskName}</td>
                      <td>{e.project}</td>
                      <td>{e.client}</td>
                      <td>{e.category}</td>
                      <td className="num">{fmtH(e.hours)}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="small"><Link href={`/timesheets?week=${week}`}>Clear person</Link></p>
          </Card>
        </section>
      ) : null}
    </>
  );
}
