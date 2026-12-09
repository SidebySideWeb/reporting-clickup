import Link from "next/link";
import { HealthBadge, Kpi, Progress, RangeNav, TaskLink } from "@/components/ui";
import { CONFIG } from "@/lib/config";
import { fmtDate, fmtH, weekStart } from "@/lib/dates";
import { snapshot } from "@/lib/snapshot";

const ORDER = { Red: 0, Amber: 1, Green: 2 } as const;
const KIND = { project: "Project", support: "Support", presales: "Presales", internal: "Internal" } as const;

export default async function Projects({
  searchParams,
}: {
  searchParams: Promise<{ show?: string; health?: string; missingStatus?: string; client?: string; pm?: string; type?: string }>;
}) {
  const { show = "active", health, missingStatus, client, pm, type } = await searchParams;
  const { m } = await snapshot();
  const healthSet = health
    ? new Set(health.split(",").map((h) => h.trim().toLowerCase()).filter(Boolean))
    : null;
  const ws = weekStart(m.today);

  let list = m.projects
    .filter((p) => p.tasks.length > 0 && (show === "all" || p.active))
    .filter((p) => !healthSet || healthSet.has(p.health.toLowerCase()))
    .filter((p) => missingStatus !== "1" || !p.overview || p.overview.updated < ws)
    .filter((p) => !client || p.client.toLowerCase() === client.toLowerCase())
    .filter((p) => !pm || (p.pm || "").toLowerCase().includes(pm.toLowerCase()))
    .filter((p) => !type || p.kind === type)
    .sort((a, b) => ORDER[a.health] - ORDER[b.health] || (b.slipWd ?? -1) - (a.slipWd ?? -1) || a.client.localeCompare(b.client));

  const clients = [...new Set(m.projects.map((p) => p.client))].sort();
  const pms = [...new Set(m.projects.map((p) => p.pm).filter(Boolean) as string[])].sort();
  const sum = (f: (p: (typeof list)[number]) => number) => list.reduce((s, p) => s + f(p), 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Project register</h1>
          <p className="muted">Which projects exist and how healthy are they? Head PM, weekly (SOP Project register).</p>
          {health || missingStatus === "1" || client || pm || type ? (
            <p className="small">
              Filters applied. <Link href="/projects">Clear</Link>
            </p>
          ) : null}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <RangeNav base="/projects" param="show" current={show} options={[{ id: "active", label: "Active" }, { id: "all", label: "Including finished" }]} />
          <a className="pb-btn" href="/api/export/projects">Download CSV</a>
        </div>
      </div>

      <form className="card pb-prefs" method="GET">
        <input type="hidden" name="show" value={show} />
        <div className="field-row" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))" }}>
          <div>
            <label htmlFor="client">Client</label>
            <select id="client" name="client" defaultValue={client || ""}>
              <option value="">All</option>
              {clients.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="pm">PM</label>
            <select id="pm" name="pm" defaultValue={pm || ""}>
              <option value="">All</option>
              {pms.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="type">Type</label>
            <select id="type" name="type" defaultValue={type || ""}>
              <option value="">All</option>
              {Object.keys(KIND).map((k) => <option key={k} value={k}>{KIND[k as keyof typeof KIND]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="health">Health</label>
            <select id="health" name="health" defaultValue={health || ""}>
              <option value="">All</option>
              <option value="Red">Red</option>
              <option value="Amber">Amber</option>
              <option value="Green">Green</option>
              <option value="Red,Amber">Amber and Red</option>
            </select>
          </div>
        </div>
        <button type="submit" className="pb-btn" style={{ marginTop: 10 }}>Apply</button>
      </form>

      <div className="grid kpis">
        <Kpi label="Projects shown" value={list.length} />
        <Kpi label="Hours tracked (all time)" value={`${fmtH(sum((p) => p.spentH))}h`} sub={`€${Math.round(sum((p) => p.spentH) * CONFIG.rate).toLocaleString("en-GB")} at €${CONFIG.rate}/h`} />
        <Kpi label="Budget alerts" value={list.filter((p) => p.budgetAlert).length} />
        <Kpi label="Amber or Red" value={list.filter((p) => p.health !== "Green").length} />
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Client</th>
              <th>Project</th>
              <th>Type</th>
              <th>PM</th>
              <th>Start</th>
              <th>Client delivery</th>
              <th>Forecast end</th>
              <th className="num">Slip (wd)</th>
              <th className="num">Estimate</th>
              <th style={{ minWidth: 120 }}>Progress</th>
              <th>Health</th>
              <th>Next delivery</th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.key}>
                <td>{p.client}</td>
                <td>
                  <strong>
                    <Link href={`/projects/${encodeURIComponent(p.key)}`}>{p.name}</Link>
                  </strong>
                  {p.overview ? (
                    <div className="small">
                      <TaskLink url={p.overview.url} name="Overview in ClickUp" />
                    </div>
                  ) : null}
                </td>
                <td>{KIND[p.kind]}</td>
                <td>{p.pm || "–"}</td>
                <td>{fmtDate(p.baselineStart)}</td>
                <td>{fmtDate(p.clientDelivery ?? p.baseline)}</td>
                <td>{fmtDate(p.forecast)}</td>
                <td className={`num ${(p.slipWd ?? 0) > 0 ? "flag" : ""}`}>{p.slipWd ?? "–"}</td>
                <td className="num">{fmtH(p.estH)}h</td>
                <td><Progress value={p.progress} /></td>
                <td><HealthBadge health={p.health} source={p.healthSource} computed={p.computedHealth} /></td>
                <td>
                  {p.nextMilestone ? (
                    <>
                      {(p.nextMilestone.fields["deliverable"] as string) || p.nextMilestone.name.replace(/^\[?Milestone\]?\s*/i, "")}
                      <div className="small">{fmtDate(p.nextMilestone.clientDelivery || p.nextMilestone.due)}</div>
                    </>
                  ) : (
                    "–"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.length === 0 ? <p className="muted" style={{ padding: 12 }}>No projects for these filters.</p> : null}
      </div>
      <details className="card block">
        <summary>How to read this</summary>
        <p className="muted">
          Forecast end is the latest due date of open work, or the Overview baseline end if later. Slip is working days between the final client delivery date and forecast.
          Health: Amber up to 5 working days of slip; Red over 5 or Blocked over 3 working days; Budget Red above 100% of offer hours.
        </p>
      </details>
    </>
  );
}
