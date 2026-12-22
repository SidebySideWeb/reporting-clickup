import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { HealthBadge, Kpi, Progress, TaskLink } from "@/components/ui";
import { fmtDate, fmtH } from "@/lib/dates";
import { projectReport } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";
import { changeSince, readLastWeekSnapshot } from "@/lib/weeklySnapshot";

function RagChip({ label, value }: { label: string; value: string | null }) {
  const v = value || "–";
  const cls = v === "Red" ? "badge-Red" : v === "Amber" ? "badge-Amber" : v === "Green" ? "badge-Green" : "badge-neutral";
  return (
    <span className={`badge ${cls}`}>
      {label}: {v}
    </span>
  );
}

export default async function ProjectStatus({ params }: { params: Promise<{ key: string }> }) {
  const { key: raw } = await params;
  const key = decodeURIComponent(raw);
  const { m } = await snapshot();
  const report = projectReport(m, key);
  if (!report) notFound();
  const { project: p, phases, estH, spentH, remainingH, changeRequests, nextMilestones, lateMilestones } = report;
  const prev = await readLastWeekSnapshot();
  const prevRow = prev?.projects.find((x) => x.key === p.key);
  const delta = changeSince(prevRow, p);

  return (
    <>
      <div className="page-head print-hide">
        <div>
          <p className="small">
            <Link href="/projects">← Project register</Link>
            {" · "}
            <Link href={`/projects/${encodeURIComponent(p.key)}/timeline`}>Timeline</Link>
          </p>
          <h1>{p.name}</h1>
          <p className="muted">
            {p.client} · {p.pm || "No PM"} · Project status (weekly)
          </p>
        </div>
        <PrintButton />
      </div>

      <div className="print-sheet">
        <div className="print-only brand-print">ANDKO · Project status · {p.name}</div>

        {!p.overview ? (
          <p className="banner" role="status">
            No Overview task for this project. PM, RAGs, baseline and offer hours cannot be shown. Create one in ClickUp.
          </p>
        ) : null}

        <div className="grid kpis">
          <Kpi label="Progress" value={`${Math.round(p.progress * 100)}%`} />
          <Kpi label="Estimate" value={`${fmtH(estH)}h`} sub="total on work items" />
          <Kpi label="Tracked" value={`${fmtH(spentH)}h`} sub="all-time hours" />
          <Kpi label="Remaining" value={`${fmtH(remainingH)}h`} sub="estimate minus tracked, never below 0 per task" />
          <Kpi label="Health" value={<HealthBadge health={p.health} source={p.healthSource} computed={p.computedHealth} />} />
          <Kpi label="Slip" value={p.slipWd === null ? "–" : `${p.slipWd} wd`} />
        </div>

        {p.overview ? (
          <div className="card">
            <div className="card-head">
              <h2>Health and RAGs</h2>
              <TaskLink url={p.overview.url} name="Overview" />
            </div>
            <div className="chips" style={{ gap: 8 }}>
              <RagChip label="Scope" value={p.rags.scope} />
              <RagChip label="Schedule" value={p.rags.schedule} />
              <RagChip label="Budget" value={p.rags.budget} />
              <RagChip label="Quality" value={p.rags.quality} />
              <RagChip label="Risk" value={p.rags.risk} />
            </div>
            <p className="small" style={{ marginTop: 8 }}>
              Change since last week: {delta ?? "No snapshot yet"}
            </p>
            {p.statusSummary ? (
              <p style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{p.statusSummary}</p>
            ) : (
              <p className="muted">No STATUS UPDATE comment on the Overview task yet.</p>
            )}
          </div>
        ) : (
          <p className="small">Change since last week: {delta ?? "No snapshot yet"}</p>
        )}

        <section className="block">
          <div className="card">
            <h2>Progress by phase</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Phase</th>
                    <th style={{ minWidth: 120 }}>Progress</th>
                    <th className="num">Estimate</th>
                    <th className="num">Tracked</th>
                    <th className="num">Variance</th>
                    <th>Due</th>
                  </tr>
                </thead>
                <tbody>
                  {phases.map((ph) => (
                    <tr key={ph.task.id + ph.name}>
                      <td>{ph.name}</td>
                      <td>
                        <Progress value={ph.progress} />
                      </td>
                      <td className="num">{fmtH(ph.estH)}h</td>
                      <td className="num">{fmtH(ph.spentH)}h</td>
                      <td className={`num ${ph.estH > 0 && ph.spentH / ph.estH > 1 ? "flag" : ""}`}>
                        {ph.estH > 0 ? `${Math.round((ph.spentH / ph.estH) * 100)}%` : "–"}
                        {ph.estH > 0 && ph.spentH / ph.estH > 1 ? " · over" : ""}
                      </td>
                      <td>{fmtDate(ph.due)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <div className="grid cols-2" style={{ marginTop: 18 }}>
          <div className="card">
            <h2>Milestones</h2>
            {!nextMilestones.length && !lateMilestones.length ? (
              <p className="ok">No open milestones.</p>
            ) : (
              <ul>
                {lateMilestones.map((t) => (
                  <li key={t.id}>
                    <span className="flag">Late</span> <TaskLink url={t.url} name={t.name} /> · {fmtDate(t.clientDelivery || t.due)}
                  </li>
                ))}
                {nextMilestones.map((t) => (
                  <li key={t.id}>
                    Next <TaskLink url={t.url} name={t.name} /> · {fmtDate(t.clientDelivery || t.due)}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card">
            <h2>Blockers</h2>
            {!p.blocked.length ? (
              <p className="ok">Nothing blocked.</p>
            ) : (
              <ul>
                {p.blocked.map((t) => (
                  <li key={t.id}>
                    <TaskLink url={t.url} name={t.name} />
                    <div className="small">
                      {t.blockedReason || "No Blocked reason"} · {t.assignees.map((a) => a.name).join(", ") || "Unassigned"}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card">
            <h2>Risks</h2>
            {!p.risks.length ? (
              <p className="ok">No open risks.</p>
            ) : (
              <ul>
                {p.risks.map((t) => (
                  <li key={t.id}>
                    <TaskLink url={t.url} name={t.name} />
                    <div className="small">{String(t.fields["severity"] ?? t.fields["🔥 risk level"] ?? "–")}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card">
            <h2>Open change requests</h2>
            {!changeRequests.length ? (
              <p className="ok">None.</p>
            ) : (
              <ul>
                {changeRequests.map((t) => (
                  <li key={t.id}>
                    <TaskLink url={t.url} name={t.name} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <details className="card block print-hide">
        <summary>How to read this</summary>
        <p className="muted">
          Progress uses Done tasks only (Ready for QA is still open). RAGs come from the Overview task. The two-line summary is parsed from the latest comment that starts with STATUS UPDATE.
        </p>
      </details>
    </>
  );
}
