import { Card, Kpi, Progress } from "@/components/ui";
import { CONFIG } from "@/lib/config";
import { WORK_ITEMS_HINT, qualityChecks, workItems, type CheckOwner } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";

const OWNERS: CheckOwner[] = ["PM", "Lead", "Team"];

export default async function Quality({ searchParams }: { searchParams: Promise<{ check?: string }> }) {
  const { check } = await searchParams;
  const { m, ex } = await snapshot();
  const all = qualityChecks(m, ex);
  const alias: Record<string, string> = { unqualified: "unq", unq: "unq", est: "est", due: "due", who: "who", team: "team", client: "client" };
  const focus = check ? alias[check] || check : null;
  const checks = focus ? all.filter((c) => c.id === focus) : all;
  const bad = all.filter((c) => c.count > 0);
  const openN = workItems(m).length;
  const core = all.filter((c) => ["est", "due", "who", "team", "client"].includes(c.id));
  const issues = core.reduce((s, c) => s + c.count, 0);
  const total = openN * core.length;
  const score = total ? Math.round((1 - issues / total) * 100) : 100;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Data quality</h1>
          <p className="muted">Can we trust the reports? Fix these first (report X12). Every other number depends on them.</p>
          {focus ? <p className="small">Filtered to one check. <a href="/quality">Show all</a></p> : null}
        </div>
      </div>
      <div className="grid kpis">
        <Kpi label="Task data completeness" value={`${score}%`} sub="estimate, due date, assignee, TEAM, Client" title={WORK_ITEMS_HINT} />
        <Kpi label="Open work items" value={openN} title={WORK_ITEMS_HINT} sub={WORK_ITEMS_HINT} />
        <Kpi label="Checks with gaps" value={`${bad.length} of ${all.length}`} />
        <Kpi label="Time entries analysed" value={ex.length.toLocaleString("en-GB")} sub={`last ${CONFIG.timeWindowDays} days`} />
      </div>
      {OWNERS.map((owner) => {
        const group = checks.filter((c) => c.owner === owner);
        if (!group.length) return null;
        return (
          <section className="block" key={owner}>
            <Card title={`Who fixes it: ${owner}`}>
              {group.map((c) => {
                const share = c.count / c.total;
                return (
                  <div className="check" key={c.id} id={c.id}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                      <strong>{c.label}</strong>
                      <span>
                        <span className="small">{c.owner} · </span>
                        <span className={c.count ? "flag" : "ok"}>{c.count ? `${c.count} of ${c.total}` : "✓ No gaps"}</span>
                      </span>
                    </div>
                    <div className="small">{c.why}</div>
                    {c.count > 0 ? (
                      <>
                        <div style={{ maxWidth: 320, marginTop: 6 }}>
                          <Progress value={share} tone={share > 0.3 ? "crit" : "warn"} />
                        </div>
                        <ul>
                          {c.samples.map((s, i) => (
                            <li key={i}>
                              {s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.name}</a> : s.name}
                              {s.detail ? <span className="small"> · {s.detail}</span> : null}
                            </li>
                          ))}
                          {c.count > c.samples.length ? <li className="small">…and {c.count - c.samples.length} more</li> : null}
                        </ul>
                      </>
                    ) : null}
                  </div>
                );
              })}
            </Card>
          </section>
        );
      })}
      {focus && !checks.length ? <p className="muted">No check matched that filter.</p> : null}
    </>
  );
}
