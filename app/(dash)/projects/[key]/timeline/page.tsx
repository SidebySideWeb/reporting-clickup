import Link from "next/link";
import { notFound } from "next/navigation";
import TimelineChart from "@/components/TimelineChart";
import { Card } from "@/components/ui";
import { projectReport } from "@/lib/metrics";
import { snapshot } from "@/lib/snapshot";

export default async function TimelinePage({ params }: { params: Promise<{ key: string }> }) {
  const { key: raw } = await params;
  const key = decodeURIComponent(raw);
  const { m } = await snapshot();
  const report = projectReport(m, key);
  if (!report) notFound();
  const p = report.project;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="small">
            <Link href={`/projects/${encodeURIComponent(p.key)}`}>← Project status</Link>
          </p>
          <h1>Timeline · {p.name}</h1>
          <p className="muted">Phases, deliverables and baseline against forecast. Diamonds are Client delivery dates.</p>
        </div>
      </div>
      <Card>
        <TimelineChart report={report} today={m.today} />
        <div className="legend" style={{ marginTop: 12 }}>
          <span><i style={{ background: "var(--axis)" }} />Baseline</span>
          <span><i style={{ background: "var(--s1)" }} />Forecast</span>
          <span><i style={{ background: "var(--s2)" }} />Milestone / today</span>
        </div>
      </Card>
      <details className="card block">
        <summary>How to read this</summary>
        <p className="muted">Grey bars are baseline dates on the phase. Blue bars are current start–due. Orange diamonds are milestone Client delivery dates. The vertical orange line is today.</p>
      </details>
    </>
  );
}
