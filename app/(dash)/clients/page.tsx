import Link from "next/link";
import { Card, Kpi } from "@/components/ui";
import { snapshot } from "@/lib/snapshot";

export default async function ClientsIndex() {
  const { m } = await snapshot();
  const clients = [...new Set(m.projects.filter((p) => p.kind !== "internal").map((p) => p.client))].sort();

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Client reports</h1>
          <p className="muted">Pick a client for the monthly client report (no rates).</p>
        </div>
      </div>
      <div className="grid kpis">
        <Kpi label="Clients" value={clients.length} />
      </div>
      <Card>
        <ul>
          {clients.map((c) => (
            <li key={c}>
              <Link href={`/clients/${encodeURIComponent(c)}`}>{c}</Link>
              <span className="small"> · {m.projects.filter((p) => p.client === c && p.active).length} active</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
