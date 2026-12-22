import { Card, HealthBadge, Kpi, TaskLink } from "@/components/ui";
import { fmtDate } from "@/lib/dates";
import { has, projectKeyOf, risksSummary, wdSince, workItems } from "@/lib/metrics";
import { pick } from "@/lib/clickup";
import { CONFIG } from "@/lib/config";
import { snapshot } from "@/lib/snapshot";
import Link from "next/link";

function Empty({ text }: { text: string }) {
  return <p className="ok">{text}</p>;
}

export default async function Risks({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; view?: string; olderThan?: string }>;
}) {
  const { status, view, olderThan } = await searchParams;
  const { m, ex } = await snapshot();
  const r = risksSummary(m, ex);
  const ageMin = olderThan ? Number(olderThan) || 0 : 0;
  const showAll = !status && !view;
  const showBlocked = showAll || status === "blocked";
  const showReady = showAll || status === "ready-for-qa";
  const showRisks = showAll || view === "risks";
  const showMilestones = showAll || view === "milestones";

  const blocked = r.blocked.filter((x) => x.age >= ageMin);
  const readyList =
    status === "ready-for-qa"
      ? workItems(m)
          .filter((t) => has(t, "ready for qa"))
          .map((t) => ({ t, project: m.projectByKey.get(projectKeyOf(t))?.name ?? "", age: wdSince(m, t.updated) }))
          .filter((x) => x.age >= ageMin)
          .sort((a, b) => b.age - a.age)
      : r.readyQa.filter((x) => x.age >= ageMin);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Risks</h1>
          <p className="muted">
            What threatens delivery (L4). Milestones moved to the{" "}
            <Link href="/milestones">Milestone report</Link>.
          </p>
          {status || view || olderThan ? (
            <p className="small">
              Filters: {[status && `status ${status}`, view && `view ${view}`, olderThan && `older than ${olderThan} working days`]
                .filter(Boolean)
                .join(" · ")}
              . <Link href="/risks">Clear</Link>
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid kpis">
        <Kpi label="Projects at risk" value={r.atRisk.length} sub="Amber, Red, budget alert or over offer" />
        <Kpi label="Blocked tasks" value={blocked.length} />
        <Kpi label="Overdue tasks" value={r.overdue.length} />
        <Kpi
          label="Milestones, next 30 days"
          value={r.milestones.length}
          sub={r.milestones.some((x) => x.late) ? `${r.milestones.filter((x) => x.late).length} on projects forecast late` : undefined}
        />
      </div>

      {showMilestones ? (
        <Card title="Milestones and delivery dates, next 30 days" aside="Sorted by date">
          {r.milestones.length === 0 ? (
            <Empty text="No open milestones in the next 30 days." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th className="num">Days to go</th>
                    <th>Milestone</th>
                    <th>Project</th>
                    <th>Client</th>
                    <th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {r.milestones.map(({ t, project, client, days, late, date }) => (
                    <tr key={t.id}>
                      <td>{fmtDate(date)}</td>
                      <td className={`num ${days < 0 ? "flag" : ""}`}>{days}</td>
                      <td>
                        <TaskLink url={t.url} name={t.name.replace(/^Milestone\s*[·:-]\s*/i, "")} />
                      </td>
                      <td>{project}</td>
                      <td className="muted">{client}</td>
                      <td>
                        {days < 0 ? <span className="flag">Overdue</span> : late ? <span className="flag">Project forecast is late</span> : ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : null}

      {showAll ? (
        <section className="block">
          <Card title="Projects at risk">
            {r.atRisk.length === 0 ? (
              <Empty text="No project is Amber or Red." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Project</th>
                      <th>Health</th>
                      <th>Cause</th>
                      <th>Next milestone</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.atRisk.map((p) => (
                      <tr key={p.key}>
                        <td>
                          <strong>{p.name}</strong>
                          <div className="small">{p.client}</div>
                        </td>
                        <td>
                          <HealthBadge health={p.health} source={p.healthSource} computed={p.computedHealth} />
                        </td>
                        <td>{p.why.length ? p.why.join(" · ") : p.overOffer ? "Hours above offer" : "Set by PM in ClickUp"}</td>
                        <td>{p.nextMilestone ? fmtDate(p.nextMilestone.due) : "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      ) : null}

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        {showBlocked ? (
          <Card title="Blocked tasks" aside="Red after 3 working days">
            {blocked.length === 0 ? (
              <Empty text="Nothing is blocked." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Project</th>
                      <th className="num">Age (working days)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blocked.map(({ t, project, age }) => (
                      <tr key={t.id}>
                        <td>
                          <TaskLink url={t.url} name={t.name} />
                          <div className="small">{t.assignees.map((a) => a.name).join(", ") || "Unassigned"}</div>
                        </td>
                        <td>{project}</td>
                        <td className={`num ${age > 3 ? "flag" : ""}`}>{age}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : null}

        {showAll ? (
          <Card title="Overdue tasks">
            {r.overdue.length === 0 ? (
              <Empty text="No overdue tasks." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Project</th>
                      <th className="num">Days late</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.overdue.slice(0, 15).map(({ t, project, late }) => (
                      <tr key={t.id}>
                        <td>
                          <TaskLink url={t.url} name={t.name} />
                          <div className="small">{t.assignees.map((a) => a.name).join(", ") || "Unassigned"}</div>
                        </td>
                        <td>{project}</td>
                        <td className="num flag">{late}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : null}

        {showReady ? (
          <Card title="Ready for QA" aside={ageMin ? `Waiting ≥ ${ageMin} working days` : undefined}>
            {readyList.length === 0 ? (
              <Empty text="QA is keeping up." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Project</th>
                      <th className="num">Waiting (working days)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readyList.map(({ t, project, age }) => (
                      <tr key={t.id}>
                        <td>
                          <TaskLink url={t.url} name={t.name} />
                        </td>
                        <td>{project}</td>
                        <td className={`num ${age > 2 ? "flag" : ""}`}>{age}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : null}
      </div>

      {showRisks ? (
        <section className="block">
          <Card title="Risk register">
            {r.risks.length === 0 ? (
              <Empty text="No open Risk tasks." />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th>Project</th>
                      <th>Risk level</th>
                      <th>Owner</th>
                      <th>Due</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.risks.map(({ t, project }) => (
                      <tr key={t.id}>
                        <td>
                          <TaskLink url={t.url} name={t.name.replace(/^\[?Risk\]?\s*[·:-]?\s*/i, "")} />
                        </td>
                        <td>{project}</td>
                        <td>{String(pick(t.fields, CONFIG.fields.riskLevel) ?? "–")}</td>
                        <td>{t.assignees.map((a) => a.name).join(", ") || "–"}</td>
                        <td>{fmtDate(t.due)}</td>
                        <td>{t.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      ) : null}
    </>
  );
}
