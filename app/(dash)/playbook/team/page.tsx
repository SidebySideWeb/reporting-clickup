import { Card } from "@/components/ui";
import { ROUTINES } from "@/config/playbook";
import { weekStart, today } from "@/lib/dates";
import { kvEnabled, kvGet, kvKeys } from "@/lib/kv";
import { COOKIE_ROLE } from "@/lib/playbook";
import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function PlaybookTeam() {
  if (!kvEnabled()) {
    return (
      <>
        <div className="page-head">
          <div>
            <h1>Team progress</h1>
            <p className="muted">Vercel KV is not configured, so team progress is hidden.</p>
          </div>
        </div>
        <Card>
          <p>
            Set <code>KV_REST_API_URL</code> and <code>KV_REST_API_TOKEN</code> to store playbook ticks for the Head PM view.{" "}
            <Link href="/playbook">Back to Playbook</Link>
          </p>
        </Card>
      </>
    );
  }

  const jar = await cookies();
  const role = jar.get(COOKIE_ROLE)?.value;
  if (role && role !== "head-pm") {
    // Preference cookie only — not a security boundary.
    redirect("/playbook");
  }

  const week = weekStart(today());
  const period = `w:${week}`;
  const keys = await kvKeys("playbook:");
  const rows: { person: string; done: number; total: number; byRoutine: { title: string; done: number; total: number }[] }[] = [];

  const weekSteps = ROUTINES.flatMap((r) =>
    ["daily", "monday", "wednesday", "thursday", "friday", "weekly"].includes(r.cadence)
      ? r.steps.map((s) => ({ id: s.id, routine: r.title, cadence: r.cadence }))
      : [],
  );

  for (const key of keys) {
    const parts = key.split(":");
    if (parts.length < 3) continue;
    const person = parts[1];
    const p = parts.slice(2).join(":");
    if (p !== period && !p.includes(week)) continue;
    const steps = (await kvGet<Record<string, boolean>>(key)) || {};
    const byRoutineMap = new Map<string, { done: number; total: number }>();
    let done = 0;
    for (const s of weekSteps) {
      const bucket = byRoutineMap.get(s.routine) ?? { done: 0, total: 0 };
      bucket.total += 1;
      if (steps[s.id]) {
        bucket.done += 1;
        done += 1;
      }
      byRoutineMap.set(s.routine, bucket);
    }
    rows.push({
      person,
      done,
      total: weekSteps.length,
      byRoutine: [...byRoutineMap.entries()].map(([title, v]) => ({ title, ...v })),
    });
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Team progress</h1>
          <p className="muted">
            This week ({week}). Head PM view from KV. Not a security boundary — role comes from a preference cookie.
          </p>
        </div>
        <Link href="/playbook">Back</Link>
      </div>
      {!rows.length ? (
        <Card>
          <p className="muted">No synced progress yet. People need to tick steps while KV is configured.</p>
        </Card>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Person</th>
                <th className="num">Done</th>
                <th>By routine</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.person}>
                  <td>{r.person}</td>
                  <td className="num">
                    {r.done}/{r.total}
                  </td>
                  <td className="small">
                    {r.byRoutine
                      .filter((x) => x.total)
                      .map((x) => `${x.title}: ${x.done}/${x.total}`)
                      .join(" · ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
