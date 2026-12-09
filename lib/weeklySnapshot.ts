import type { Health, Project, Rag } from "./metrics";
import { kvEnabled, kvGet, kvSet } from "./kv";
import { weekStart, today } from "./dates";

export type ProjectSnap = {
  key: string;
  progress: number;
  health: Health;
  slipWd: number | null;
  openEstH: number;
  rags: { scope: Rag; schedule: Rag; budget: Rag; quality: Rag; risk: Rag };
};

export type WeekSnap = { week: string; at: number; projects: ProjectSnap[] };

export function compactProjects(projects: Project[]): ProjectSnap[] {
  return projects.map((p) => ({
    key: p.key,
    progress: p.progress,
    health: p.health,
    slipWd: p.slipWd,
    openEstH: p.openLeaf.reduce((s, t) => s + Math.max(0, t.estimateH - t.spentH), 0),
    rags: p.rags,
  }));
}

export async function readLastWeekSnapshot(): Promise<WeekSnap | null> {
  if (!kvEnabled()) return null;
  const thisWeek = weekStart(today());
  // store under playbook-like key weekly:YYYY-MM-DD
  const keys = [`weekly:${thisWeek}`, `snapshot:latest`];
  for (const k of keys) {
    const hit = await kvGet<WeekSnap>(k);
    if (hit) return hit;
  }
  return null;
}

export async function writeWeekSnapshot(projects: Project[]) {
  if (!kvEnabled()) return { stored: false };
  const week = weekStart(today());
  const payload: WeekSnap = { week, at: Date.now(), projects: compactProjects(projects) };
  await kvSet(`weekly:${week}`, payload);
  await kvSet("snapshot:latest", payload);
  return { stored: true, week };
}

export function changeSince(prev: ProjectSnap | undefined, curr: Project) {
  if (!prev) return null;
  const bits: string[] = [];
  const dp = Math.round((curr.progress - prev.progress) * 100);
  if (dp) bits.push(`progress ${dp > 0 ? "+" : ""}${dp} pts`);
  if (prev.health !== curr.health) bits.push(`health ${prev.health} → ${curr.health}`);
  if ((prev.slipWd ?? 0) !== (curr.slipWd ?? 0)) bits.push(`slip ${prev.slipWd ?? 0} → ${curr.slipWd ?? 0} wd`);
  const ragKeys = ["scope", "schedule", "budget", "quality", "risk"] as const;
  for (const k of ragKeys) {
    if (prev.rags[k] !== curr.rags[k]) bits.push(`${k} RAG ${prev.rags[k] ?? "–"} → ${curr.rags[k] ?? "–"}`);
  }
  return bits.length ? bits.join(" · ") : "No material change";
}
