import { addDays, diffDays, weekStart } from "@/lib/dates";
import type { ProjectPhase, ProjectReport } from "@/lib/metrics";

export default function TimelineChart({
  report,
  today,
}: {
  report: ProjectReport;
  today: string;
}) {
  const { phases, project, nextMilestones, lateMilestones } = report;
  const milestones = [...lateMilestones, ...nextMilestones, ...project.milestones.filter((m) => m.done)].filter(
    (m, i, a) => a.findIndex((x) => x.id === m.id) === i,
  );
  const dates = [
    ...phases.flatMap((p) => [p.start, p.due, p.task.start, p.task.due]),
    ...milestones.map((m) => m.clientDelivery || m.due),
    project.baselineStart,
    project.baseline,
    project.forecast,
    today,
  ].filter(Boolean) as string[];
  if (!dates.length) return <p className="muted">No dates to plot.</p>;
  const min = weekStart(dates.sort()[0]);
  const maxRaw = dates.sort().at(-1)!;
  const max = addDays(weekStart(maxRaw), 7);
  const span = Math.max(diffDays(min, max), 1);
  const rowH = 28;
  const labelW = 160;
  const width = 720;
  const plotW = width - labelW - 16;
  const rows: { label: string; baseline?: [string, string]; forecast?: [string, string]; diamond?: string }[] = [];
  for (const ph of phases) {
    const bStart = ph.start || project.baselineStart;
    const bEnd = ph.due || project.baseline;
    rows.push({
      label: ph.name,
      baseline: bStart && bEnd ? [bStart, bEnd] : undefined,
      forecast: ph.start && ph.due ? [ph.start, ph.due] : undefined,
    });
  }
  for (const m of milestones) {
    const d = m.clientDelivery || m.due;
    if (d) rows.push({ label: m.name.replace(/^\[?Milestone\]?\s*/i, "").slice(0, 28), diamond: d });
  }
  const height = 40 + rows.length * rowH;
  const x = (d: string) => labelW + (diffDays(min, d) / span) * plotW;
  const bar = (a: string, b: string, y: number, color: string, h = 8) => {
    const x1 = x(a);
    const x2 = x(b);
    return <rect x={Math.min(x1, x2)} y={y} width={Math.max(2, Math.abs(x2 - x1))} height={h} fill={color} rx={2} />;
  };

  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Project timeline">
      <rect x={0} y={0} width={width} height={height} fill="var(--surface)" />
      {Array.from({ length: Math.ceil(span / 7) + 1 }, (_, i) => {
        const d = addDays(min, i * 7);
        const xx = x(d);
        return (
          <g key={d}>
            <line x1={xx} y1={24} x2={xx} y2={height} stroke="var(--line)" strokeWidth={1} />
            <text x={xx + 2} y={16} fontSize={10} fill="var(--text-3)">
              {d.slice(5)}
            </text>
          </g>
        );
      })}
      <line x1={x(today)} y1={24} x2={x(today)} y2={height} stroke="var(--s2)" strokeWidth={2} />
      {rows.map((r, i) => {
        const y = 32 + i * rowH;
        return (
          <g key={i}>
            <text x={4} y={y + 12} fontSize={11} fill="var(--text)">
              {r.label}
            </text>
            {r.baseline ? bar(r.baseline[0], r.baseline[1], y + 2, "var(--axis)", 6) : null}
            {r.forecast ? bar(r.forecast[0], r.forecast[1], y + 10, "var(--s1)", 8) : null}
            {r.diamond ? (
              <polygon
                points={`${x(r.diamond)},${y + 4} ${x(r.diamond) + 7},${y + 11} ${x(r.diamond)},${y + 18} ${x(r.diamond) - 7},${y + 11}`}
                fill="var(--s2)"
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}

export type { ProjectPhase };
