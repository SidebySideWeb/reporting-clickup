import Link from "next/link";
import { Card } from "@/components/ui";

type S = "live" | "partial" | "next";
const SOP9: { name: string; answers: string; audience: string; owner: string; where: string }[] = [
  { name: "Project register", answers: "Which projects exist and how healthy are they?", audience: "PMs, leadership", owner: "Head PM, weekly", where: "/projects" },
  { name: "Project status", answers: "Where does this project stand?", audience: "PM, leadership, client on request", owner: "PM, weekly", where: "/projects" },
  { name: "Timeline", answers: "What is planned, and when?", audience: "PM, client", owner: "PM, kept current", where: "/projects" },
  { name: "Milestone report", answers: "Which client deliveries are due, late or done?", audience: "Team Leads, PMs, client", owner: "PM, weekly", where: "/milestones" },
  { name: "Client report", answers: "What did we deliver, and what is coming?", audience: "Client", owner: "PM, monthly", where: "/clients" },
  { name: "Task progress", answers: "What is moving, blocked or waiting for QA?", audience: "Team, QA, Leads", owner: "Leads and QA, daily", where: "/tasks" },
  { name: "Capacity", answers: "Do we have the hours?", audience: "Head PM, leadership", owner: "Head PM, weekly", where: "/planning" },
  { name: "Data quality", answers: "Can we trust the numbers?", audience: "Head PM", owner: "Head PM, weekly", where: "/quality" },
  { name: "Time report", answers: "How much time did we spend, on what, and by whom?", audience: "Head PM, PMs, Leads, leadership", owner: "Head PM weekly / PMs monthly", where: "/time" },
];

const R: { id: string; name: string; audience: string; freq: string; status: S; where?: string; note?: string }[] = [
  { id: "PM1", name: "Project progress", audience: "PM, Leads", freq: "Weekly", status: "live", where: "/projects" },
  { id: "PM2", name: "Assignees, workload and time consistency", audience: "PM", freq: "Weekly, Monday", status: "live", where: "/time" },
  { id: "PM3", name: "Scope and budget", audience: "PM, Head PM", freq: "Weekly", status: "live", where: "/projects" },
  { id: "PM4", name: "Monthly client report, projects", audience: "Client", freq: "Monthly", status: "live", where: "/clients" },
  { id: "PM5", name: "Monthly client report, support", audience: "Client", freq: "Monthly", status: "live", where: "/clients" },
  { id: "PM6", name: "Capacity management", audience: "PM", freq: "Weekly, Monday", status: "live", where: "/planning" },
  { id: "PM7", name: "Resource management", audience: "PM", freq: "Weekly", status: "live", where: "/planning" },
  { id: "L1", name: "Team workload", audience: "Leads", freq: "Weekly, Monday", status: "live", where: "/planning" },
  { id: "L2", name: "Team member time tracking", audience: "Leads", freq: "Weekly, Friday", status: "live", where: "/timesheets" },
  { id: "L3", name: "Milestones and delivery dates", audience: "Leads", freq: "Weekly", status: "live", where: "/milestones" },
  { id: "L4", name: "Projects and tasks at risk", audience: "Leads", freq: "Weekly", status: "live", where: "/risks" },
  { id: "O1", name: "Live portfolio and time report", audience: "Owner", freq: "On demand", status: "live", where: "/time" },
  { id: "O2", name: "Capacity for new projects", audience: "Owner", freq: "On demand", status: "live", where: "/planner" },
  { id: "O3", name: "Owner's weekly portfolio view", audience: "Owner", freq: "Weekly", status: "partial", where: "/", note: "Overview shows health and capacity; it is not a signed weekly pack." },
  { id: "X1", name: "Estimate accuracy", audience: "PMs, Leads, owner", freq: "Monthly", status: "partial", where: "/time?view=estimate", note: "Shows tracked hours and coverage; closed-task estimate vs actual is not a dedicated report yet." },
  { id: "X8", name: "Rent Resources", audience: "PMs, owner", freq: "Weekly", status: "live", where: "/planning" },
  { id: "X12", name: "Data quality", audience: "Head PM", freq: "Weekly", status: "live", where: "/quality" },
];
const LABEL: Record<S, string> = { live: "Live", partial: "Partly live", next: "Next" };

export default function Reports() {
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Report catalogue</h1>
          <p className="muted">SOP v4 tracking reports and the wider specification catalogue.</p>
        </div>
      </div>

      <Card title="SOP v4 · nine tracking reports">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Report</th>
                <th>Answers</th>
                <th>Audience</th>
                <th>Owner and cadence</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {SOP9.map((r) => (
                <tr key={r.name}>
                  <td><Link href={r.where}>{r.name}</Link></td>
                  <td className="muted">{r.answers}</td>
                  <td className="muted">{r.audience}</td>
                  <td className="muted">{r.owner}</td>
                  <td><span className="badge badge-Green">Live</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small" style={{ marginTop: 8 }}>
          Also: <Link href="/timesheets">Timesheets</Link> for the Friday and Monday completeness checks.
        </p>
      </Card>

      <section className="block">
        <Card title="Specification catalogue">
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Report</th><th>Audience</th><th>Frequency</th><th>Status</th><th>Notes</th></tr></thead>
              <tbody>
                {R.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.id}</strong></td>
                    <td>{r.where ? <Link href={r.where}>{r.name}</Link> : r.name}</td>
                    <td className="muted">{r.audience}</td>
                    <td className="muted">{r.freq}</td>
                    <td><span className={`badge ${r.status === "live" ? "badge-Green" : r.status === "partial" ? "badge-Amber" : "badge-neutral"}`}>{LABEL[r.status]}</span></td>
                    <td className="muted">{r.note ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </section>
    </>
  );
}
