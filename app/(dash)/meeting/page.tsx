import { Card, HealthBadge, HeatCell, Kpi, RangeNav, TaskLink } from "@/components/ui";
import { CONFIG } from "@/lib/config";
import { addDays, fmtDate, fmtH, weekStart } from "@/lib/dates";
import { computePlanning, risksSummary, wdSince } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";
import Link from "next/link";

export default async function Meeting({ searchParams }: { searchParams: Promise<{ team?: string }> }) {
  const { team: raw = "Development" } = await searchParams;
  const team = CONFIG.teams.includes(raw as (typeof CONFIG.teams)[number]) ? raw : "Development";
  const { m, ex } = await snapshot();
  const planning = computePlanning(m, 4);
  const risks = risksSummary(m, ex);
  const people = planning.rows.filter((r) => r.team === team);
  const teamRow = planning.teamRows.find((t) => t.team === team);
  const blocked = risks.blocked.filter((x) => x.t.team === team || !x.t.team);
  const ready = risks.readyQa.filter((x) => x.t.team === team || !x.t.team);
  const milestones = risks.milestones.filter((x) => {
    const t = x.t;
    return !t.team || t.team === team;
  });
  const weeks = planning.weeks;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Planning meeting</h1>
          <p className="muted">
            Monday session for {team}. Development 10:00–10:45, Design 11:00–11:45. Chair: Head PM.
          </p>
        </div>
        <RangeNav
          base="/meeting"
          param="team"
          current={team}
          options={CONFIG.teams.map((t) => ({ id: t, label: t }))}
        />
      </div>

      <p className="small">
        Run with timers:{" "}
        <Link href={team === "Design" ? "/playbook/meeting/monday-design" : "/playbook/meeting/monday-dev"}>
          Open meeting mode
        </Link>
      </p>

      <div className="grid kpis">
        <Kpi label="People" value={people.length} />
        <Kpi
          label="Team load next 2 weeks"
          value={
            teamRow
              ? `${fmtH(teamRow.cells[0].load + teamRow.cells[1].load)}h`
              : "–"
          }
          sub="against 80% capacity"
        />
        <Kpi label="Blocked" value={blocked.length} />
        <Kpi label="Milestones next 30 days" value={milestones.length} />
      </div>

      <section className="block" id="time">
        <Card title="Last week · tracked against plan">
          <p className="muted">Use Time tracking for estimate accuracy. This block lists people over plan next week.</p>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Person</th>
                  {weeks.map((w) => (
                    <th key={w} className="num">
                      {fmtDate(w)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map((r) => (
                  <tr key={r.key}>
                    <td>{r.name}</td>
                    {r.cells.map((c, i) => (
                      <HeatCell key={i} load={c.load} plan={c.plan} cap={c.cap} />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="block" id="risks">
        <Card title="Risks and Blocked">
          {!blocked.length && !ready.length ? (
            <p className="ok">No blocked or ageing Ready for QA items for this team.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Task</th>
                    <th>Status</th>
                    <th className="num">Age (wd)</th>
                    <th>Project</th>
                  </tr>
                </thead>
                <tbody>
                  {blocked.map(({ t, project, age }) => (
                    <tr key={t.id}>
                      <td>
                        <TaskLink url={t.url} name={t.name} />
                      </td>
                      <td>
                        <span className="flag">Blocked</span>
                      </td>
                      <td className="num">{age}</td>
                      <td>{project}</td>
                    </tr>
                  ))}
                  {ready.map(({ t, project, age }) => (
                    <tr key={t.id}>
                      <td>
                        <TaskLink url={t.url} name={t.name} />
                      </td>
                      <td>Ready for QA</td>
                      <td className={`num ${age > 2 ? "flag" : ""}`}>{age}</td>
                      <td>{project}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>

      <section className="block" id="dates">
        <Card title="Client delivery dates · next 45 days">
          {milestones.length === 0 ? (
            <p className="ok">No open milestones in range.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Milestone</th>
                    <th>Project</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {milestones
                    .filter((x) => x.days <= 45)
                    .map(({ t, project, days, late }) => (
                      <tr key={t.id}>
                        <td>{fmtDate(t.due)}</td>
                        <td>
                          <TaskLink url={t.url} name={t.name} />
                        </td>
                        <td>{project}</td>
                        <td>
                          {days < 0 ? (
                            <span className="flag">Overdue</span>
                          ) : late ? (
                            <span className="flag">Project forecast late</span>
                          ) : (
                            `${days} days`
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </section>

      <section className="block" id="load">
        <Card title="Load per person · next 4 weeks">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Person</th>
                  {weeks.map((w) => (
                    <th key={w} className="num">
                      w/c {fmtDate(w)}
                    </th>
                  ))}
                  <th className="num">Unscheduled</th>
                </tr>
              </thead>
              <tbody>
                {people.map((r) => (
                  <tr key={r.key}>
                    <td>{r.name}</td>
                    {r.cells.map((c, i) => (
                      <HeatCell key={i} load={c.load} plan={c.plan} cap={c.cap} />
                    ))}
                    <td className={`num ${r.unscheduled > 0 ? "flag" : ""}`}>{fmtH(r.unscheduled)}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="block" id="tasks">
        <Card title="Open items to plan">
          <ul>
            <li>
              Unassigned hours this week:{" "}
              <strong>{fmtH(planning.rows.find((r) => r.key === "unassigned")?.cells[0]?.load ?? 0)}h</strong>
            </li>
            <li>
              Week start {fmtDate(weekStart(m.today))} · plan at {Math.round(CONFIG.planningFactor * 100)}% of capacity
            </li>
            <li>
              Projects Amber/Red:{" "}
              {m.projects
                .filter((p) => p.active && p.health !== "Green")
                .map((p) => (
                  <span key={p.key} style={{ marginRight: 8 }}>
                    <HealthBadge health={p.health} /> {p.name}
                  </span>
                ))}
              {!m.projects.some((p) => p.active && p.health !== "Green") ? <span className="ok">None</span> : null}
            </li>
            <li className="small">Blocked age sample: {blocked[0] ? `${blocked[0].t.name} · ${wdSince(m, blocked[0].t.updated)} wd` : "—"}</li>
            <li className="small">Horizon through {fmtDate(addDays(weeks[0], 27))}</li>
          </ul>
        </Card>
      </section>
    </>
  );
}
