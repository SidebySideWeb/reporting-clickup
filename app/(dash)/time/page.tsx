import { TrendChart } from "@/components/charts";
import { Card, HBars, Kpi, RangeNav } from "@/components/ui";
import { CONFIG } from "@/lib/config";
import { fmtDate, fmtH } from "@/lib/dates";
import { RANGES, rangeDates, timeSummary, weeklyTrend, type RangeId } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";

const pct = (v: number | null) => (v === null ? "–" : `${Math.round(v * 100)}%`);

export default async function Time({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; view?: string; category?: string; by?: string }>;
}) {
  const { range = "this-week", view, category, by } = await searchParams;
  const id = (RANGES.some((r) => r.id === range) ? range : "this-week") as RangeId;
  const { m, ex } = await snapshot();
  const { from, to } = rangeDates(id, m.today);
  const filtered =
    category === "support"
      ? ex.filter((e) => {
          const p = m.projectByKey.get(e.projectKey);
          return p?.kind === "support" || /support/i.test(e.project);
        })
      : ex;
  const t = timeSummary(m, filtered, from, to);
  const trend = weeklyTrend(filtered, m.today);
  const projCols = t.byProject.slice(0, 6);
  const people = t.people
    .filter((p) => p.tracked > 0 || p.expected > 0)
    .filter((p) => (view === "completeness" ? p.coverage !== null && p.coverage < 0.9 : true))
    .sort((a, b) => (a.coverage ?? 9) - (b.coverage ?? 9));
  const bp = t.total ? t.billable / t.total : 0;
  const showClients = by === "client" || view !== "completeness";
  const showCompleteness = !view || view === "completeness" || view === "estimate";

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Time tracking</h1>
          <p className="muted">
            {fmtDate(from)} – {fmtDate(to)} · tracked time per client, project and person (reports O1, PM2, L2).
          </p>
          {view || category || by ? (
            <p className="small">
              Filters: {[view && `view ${view}`, category && `category ${category}`, by && `by ${by}`].filter(Boolean).join(" · ")}.{" "}
              <a href={`/time?range=${id}`}>Clear</a>
            </p>
          ) : null}
        </div>
        <RangeNav base="/time" param="range" current={id} options={RANGES} />
      </div>

      <div className="grid kpis">
        <Kpi label="Hours tracked" value={`${fmtH(t.total)}h`} sub={view === "completeness" ? undefined : `Cost at rate: toggle below`} />
        <Kpi label="Billable share" value={pct(bp)} sub={`${fmtH(t.billable)}h billable`} />
        <Kpi label="Clients with time" value={t.byClient.length} />
        <Kpi label="People below 90% coverage" value={people.filter((p) => p.coverage !== null && p.coverage < 0.9).length} sub="of expected hours so far" />
      </div>

      {(() => {
        const byCat = new Map<string, number>();
        for (const e of filtered.filter((x) => x.date >= from && x.date <= to)) byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.hours);
        const estimatingByClient = new Map<string, number>();
        for (const e of filtered.filter((x) => x.date >= from && x.date <= to && x.category === "Estimating")) {
          estimatingByClient.set(e.client, (estimatingByClient.get(e.client) ?? 0) + e.hours);
        }
        return (
          <div className="grid cols-2" style={{ marginBottom: 16 }}>
            <Card title="Hours by time category" aside="From timeCategory(): Support/Presales lists, Estimating tag or intake space, Project management name, Rent Resources project type, Internal space, else Delivery">
              <HBars rows={[...byCat.entries()].sort((a, b) => b[1] - a[1]).map(([name, a]) => ({ name, a }))} />
            </Card>
            <Card title="Estimating hours by client">
              {estimatingByClient.size ? (
                <HBars rows={[...estimatingByClient.entries()].map(([name, a]) => ({ name, a }))} />
              ) : (
                <p className="muted">No estimating time in this range.</p>
              )}
            </Card>
          </div>
        );
      })()}

      <p className="small print-hide" style={{ marginBottom: 12 }}>
        <a className="pb-btn" href={`/api/export/time?range=${id}`}>Download CSV</a>
        {" "}
        Show cost on internal views only — client pages never include rates. At €{CONFIG.rate}/h this period ≈ €{Math.round(t.total * CONFIG.rate).toLocaleString("en-GB")}.
      </p>

      {showClients ? (
        <div className="grid cols-2">
          <Card title="Weekly trend, last 9 weeks" aside="Always the last 9 weeks, not the selected range">
            <TrendChart data={trend} />
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table>
                <thead><tr><th>Week</th><th className="num">Hours</th><th className="num">Billable</th></tr></thead>
                <tbody>
                  {trend.map((w) => (
                    <tr key={w.week}>
                      <td>{fmtDate(w.week)}</td>
                      <td className="num">{fmtH(w.hours)}h</td>
                      <td className="num">{fmtH(w.billable)}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Card title="Hours by client">
            {t.byClient.length ? (
              <>
                <HBars rows={t.byClient.slice(0, 10).map((c) => ({ name: c.name, a: c.billable, b: c.hours - c.billable }))} />
                <div className="legend">
                  <span><i style={{ background: "var(--s1)" }} />Billable</span>
                  <span><i style={{ background: "var(--s2)" }} />Non-billable</span>
                </div>
              </>
            ) : (
              <p className="muted">No time tracked in this period.</p>
            )}
          </Card>
        </div>
      ) : null}

      {showCompleteness ? (
      <section className="block">
        <Card
          title={view === "estimate" ? "Tracked hours (estimate accuracy view)" : "Time consistency and utilisation by person"}
          aside="Coverage = tracked ÷ expected on working days passed"
        >
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Person</th><th className="num">Tracked</th><th className="num">Capacity</th><th className="num">Utilisation</th>
                  <th className="num">Billable util.</th><th className="num">Coverage</th><th className="num">Days no time</th>
                  <th className="num">Days &lt;4h</th><th className="num">Days &gt;10h</th><th className="num">On Done tasks</th>
                </tr>
              </thead>
              <tbody>
                {people.map((p) => (
                  <tr key={p.person.id}>
                    <td>
                      {p.person.name}
                      <div className="small">{p.person.team}</div>
                      {p.bulk ? <div className="small flag">hours logged in bulk</div> : null}
                    </td>
                    <td className="num">{fmtH(p.tracked)}h</td>
                    <td className="num">{fmtH(p.capRange)}h</td>
                    <td className={`num ${p.utilisation !== null && p.utilisation > 1 ? "flag" : ""}`}>{pct(p.utilisation)}</td>
                    <td className="num">{pct(p.billableUtil)}</td>
                    <td className={`num ${p.coverage !== null && p.coverage < 0.9 ? "flag" : ""}`}>{pct(p.coverage)}</td>
                    <td className={`num ${p.noTimeDays >= 2 ? "flag" : ""}`}>{p.noTimeDays || "–"}</td>
                    <td className="num">{p.lowDays || "–"}</td>
                    <td className={`num ${p.highDays ? "flag" : ""}`}>{p.highDays || "–"}</td>
                    <td className="num">{p.onDone || "–"}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="num">{fmtH(people.reduce((s, p) => s + p.tracked, 0))}h</td>
                  <td className="num">{fmtH(people.reduce((s, p) => s + p.capRange, 0))}h</td>
                  <td colSpan={7} />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="small" style={{ marginTop: 8 }}>
            Flags (red): coverage under 90%, two or more working days without time, utilisation above 100%, days above 10 hours. The Monday check from SOP v4 uses coverage for the previous week.
            {view === "estimate" ? " Use finished tasks in ClickUp to compare estimate vs tracked; this view highlights coverage gaps that skew accuracy." : ""}
          </p>
        </Card>
      </section>
      ) : null}

      {view !== "completeness" ? (
        <>
          <section className="block">
            <Card title="Hours by project" aside={`${t.byProject.length} projects`}>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Project</th><th>Client</th><th className="num">Hours</th><th className="num">Billable</th><th className="num">Non-billable</th><th className="num">Cost at rate</th></tr></thead>
                  <tbody>
                    {t.byProject.slice(0, 20).map((p) => (
                      <tr key={p.name + p.client}>
                        <td>{p.name}</td>
                        <td className="muted">{p.client}</td>
                        <td className="num">{fmtH(p.hours)}h</td>
                        <td className="num">{fmtH(p.billable)}h</td>
                        <td className="num">{fmtH(p.hours - p.billable)}h</td>
                        <td className="num">€{Math.round(p.hours * CONFIG.rate).toLocaleString("en-GB")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </section>

          <section className="block">
            <Card title="Who worked on what" aside="Hours per person and project (top 6 projects)">
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Person</th>
                      {projCols.map((p) => <th key={p.name + p.client} className="num" title={p.client}>{p.name}</th>)}
                      <th className="num">Other</th>
                    </tr>
                  </thead>
                  <tbody>
                    {t.byPerson.map((pp) => {
                      const row = t.matrix.get([...t.matrix.keys()].find((k) => m.personById.get(Number(k))?.name === pp.name) ?? "") ?? new Map<string, number>();
                      const shown = projCols.reduce((s, c) => s + (row.get(c.name) ?? 0), 0);
                      return (
                        <tr key={pp.name}>
                          <td>{pp.name}</td>
                          {projCols.map((c) => <td key={c.name + c.client} className="num">{row.get(c.name) ? `${fmtH(row.get(c.name)!)}h` : "–"}</td>)}
                          <td className="num">{pp.hours - shown > 0.05 ? `${fmtH(pp.hours - shown)}h` : "–"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          </section>
        </>
      ) : null}
    </>
  );
}
