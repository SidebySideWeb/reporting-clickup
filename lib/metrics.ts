import capacityCfg from "../config/capacity.json";
import { pick } from "./clickup";
import { CONFIG, canonicalTeam, isExcludedList, sameTeam, taskKind, teamFromCapacity } from "./config";
import { addDays, diffDays, isWorkday, today as todayKey, weekStart, workdaysBetween } from "./dates";
import type { Entry, RawData, Task, TimeCategory } from "./types";

// ---------- Model ----------
export type Person = {
  id: number;
  name: string;
  email: string;
  team: string;
  weeklyHours: number;
  contractedHours: number;
  rentResources: boolean;
  leave: { from: string; to: string }[];
};
export type Health = "Green" | "Amber" | "Red";
export type Rag = "Green" | "Amber" | "Red" | null;
export type Project = {
  key: string;
  name: string;
  client: string;
  kind: "project" | "support" | "presales" | "internal";
  overview: Task | null;
  tasks: Task[]; // work tasks (no overview / milestone / risk)
  leaf: Task[];
  openLeaf: Task[];
  estH: number;
  doneEstH: number;
  progress: number; // 0..1
  spentH: number;
  offerH: number | null;
  realH: number | null;
  budgetH: number | null;
  budgetUsed: number | null; // 0..n
  baseline: string | null;
  baselineStart: string | null;
  clientDelivery: string | null;
  forecast: string | null;
  slipWd: number | null;
  blocked: Task[];
  overdue: Task[];
  readyQa: Task[];
  milestones: Task[];
  nextMilestone: Task | null;
  risks: Task[];
  health: Health;
  computedHealth: Health;
  healthSource: "ClickUp" | "Computed";
  why: string[];
  budgetAlert: boolean;
  overOffer: boolean;
  active: boolean;
  pm: string | null;
  rags: { scope: Rag; schedule: Rag; budget: Rag; quality: Rag; risk: Rag };
  statusSummary: string | null;
};
export type Model = {
  raw: RawData;
  today: string;
  holidays: Set<string>;
  people: Person[];
  personById: Map<number, Person>;
  byId: Map<string, Task>;
  leaf: Task[];
  projects: Project[];
  projectByKey: Map<string, Project>;
};

const kindOf = (t: Task) => {
  const k = taskKind(t);
  if (k !== "task") return k;
  if (t.tags.includes("milestone")) return "milestone";
  return "task";
};
export const isWork = (t: Task) => kindOf(t) === "task";
export const has = (t: Task, s: string) => t.status.toLowerCase().includes(s); // used by pages for status filters
export const WORK_ITEMS_HINT = "open work items, excluding phases, milestones, templates";

/** Open leaf work: not Phase / Project / Milestone, not templates. Includes Unqualified. */
export function workItems(m: Model): Task[] {
  return m.leaf.filter((t) => !t.done && isWork(t) && !isExcludedList(t));
}
const toNum = (v: unknown) => (v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v));

export function projectKeyOf(t: Task) {
  return t.spaceId === CONFIG.clientsSpaceId ? t.listId : t.folderId ?? t.listId;
}

export function buildModel(raw: RawData): Model {
  const t0 = todayKey();
  const holidays = new Set<string>(capacityCfg.holidays);
  const cfg = capacityCfg.people as Record<
    string,
    { weeklyHours?: number; contractedHours?: number; rentResources?: boolean; team?: string; role?: string; leave?: { from: string; to: string }[] }
  >;

  const teamVotes = new Map<number, Map<string, number>>();
  for (const t of raw.tasks) {
    const team = canonicalTeam(t.team);
    if (!team) continue;
    t.team = team;
    for (const a of t.assignees) {
      const m = teamVotes.get(a.id) ?? new Map();
      m.set(team, (m.get(team) ?? 0) + 1);
      teamVotes.set(a.id, m);
    }
  }
  const excluded = new Set(((capacityCfg as { excluded?: string[] }).excluded ?? []).map((x) => x.toLowerCase()));
  const activeIds = new Set<number>([...raw.entries.map((e) => e.userId), ...raw.tasks.filter((t) => !t.done).flatMap((t) => t.assignees.map((a) => a.id))]);
  const people: Person[] = raw.members
    .filter((m) => !excluded.has(m.email) && !excluded.has(m.name.toLowerCase()) && (activeIds.has(m.id) || cfg[m.email]))
    .map((m) => {
    const c = cfg[m.email] ?? cfg[m.name.toLowerCase()] ?? {};
    const votes = [...(teamVotes.get(m.id) ?? new Map<string, number>()).entries()].sort((a, b) => b[1] - a[1]);
    const weekly = c.weeklyHours ?? capacityCfg.defaultWeeklyHours;
    return {
      id: m.id,
      name: m.name,
      email: m.email,
      team: canonicalTeam(teamFromCapacity(c) ?? votes[0]?.[0]) ?? "Unassigned",
      weeklyHours: weekly,
      contractedHours: c.contractedHours ?? weekly,
      rentResources: Boolean(c.rentResources),
      leave: c.leave ?? [],
    };
  });
  const personById = new Map(people.map((p) => [p.id, p]));
  const byId = new Map(raw.tasks.map((t) => [t.id, t]));

  const groups = new Map<string, Task[]>();
  for (const t of raw.tasks) {
    if (isExcludedList(t)) continue;
    const k = projectKeyOf(t);
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(t);
  }
  const projects = [...groups.entries()].map(([key, all]) => buildProject(key, all, t0, holidays));
  const leaf = projects.flatMap((p) => p.leaf);
  return { raw, today: t0, holidays, people, personById, byId, leaf, projects, projectByKey: new Map(projects.map((p) => [p.key, p])) };
}

function buildProject(key: string, all: Task[], today: string, holidays: Set<string>): Project {
  const first = all[0];
  const clients = first.spaceId === CONFIG.clientsSpaceId;
  const overview = all.find((t) => kindOf(t) === "overview" && !t.parent) ?? null;
  const tasks = all.filter(isWork);
  const parents = new Set(tasks.map((t) => t.parent).filter(Boolean) as string[]);
  const leaf = tasks.filter((t) => !parents.has(t.id));
  const openLeaf = leaf.filter((t) => !t.done);
  const milestones = all.filter((t) => kindOf(t) === "milestone");
  const risks = all.filter((t) => kindOf(t) === "risk" && !t.done);

  const listName = first.listName;
  const kind: Project["kind"] =
    first.spaceId === CONFIG.internalSpaceId ? "internal" : /support/i.test(listName) ? "support" : /presales/i.test(listName) ? "presales" : "project";
  const name = clients ? (kind === "support" ? `${first.folderName ?? ""} · Support`.replace(/^ · /, "") : listName) : first.folderName ?? listName;
  const client =
    overview?.client ?? (clients ? first.folderName : null) ?? tasks.find((t) => t.client)?.client ?? first.folderName ?? "—";

  const estH = leaf.reduce((s, t) => s + t.estimateH, 0);
  const doneEstH = leaf.filter((t) => t.done).reduce((s, t) => s + t.estimateH, 0);
  const progress = estH > 0 ? doneEstH / estH : leaf.length ? leaf.filter((t) => t.done).length / leaf.length : 0;
  const spentH = tasks.reduce((s, t) => s + t.spentH, 0);

  const f = overview?.fields ?? {};
  const asDate = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
  const asRag = (v: unknown): Rag => {
    if (typeof v !== "string") return null;
    const m = v.match(/red|amber|green/i);
    return m ? ((m[0][0].toUpperCase() + m[0].slice(1).toLowerCase()) as Rag) : null;
  };
  const offerH = toNum(pick(f, CONFIG.fields.offerHours));
  const realH = toNum(pick(f, CONFIG.fields.realEstimate));
  const budgetH = toNum(pick(f, CONFIG.fields.budgetHours)) ?? realH ?? offerH ?? (estH > 0 ? estH : null);
  const budgetUsed = budgetH ? spentH / budgetH : null;

  const baselineStart = asDate(pick(f, CONFIG.fields.baselineStart)) ?? overview?.start ?? null;
  const baselineField = pick(f, CONFIG.fields.baselineEnd);
  const clientDelivery =
    asDate(pick(f, CONFIG.fields.clientDelivery)) ??
    asDate(baselineField) ??
    overview?.clientDelivery ??
    overview?.due ??
    null;
  const msDue = milestones.map((m) => m.clientDelivery || m.due).filter(Boolean) as string[];
  const baseline = asDate(baselineField) ?? clientDelivery ?? (msDue.length ? msDue.sort().at(-1)! : null);
  const openDue = [...openLeaf, ...milestones.filter((m) => !m.done)].map((t) => t.due).filter(Boolean) as string[];
  const forecastFromWork = openDue.length ? openDue.sort().at(-1)! : null;
  const forecast =
    forecastFromWork && baseline && forecastFromWork < baseline ? baseline : forecastFromWork ?? baseline;
  const slipAgainst = clientDelivery ?? baseline;
  const slipWd =
    kind === "project" && slipAgainst && forecast && forecast > slipAgainst
      ? workdaysBetween(addDays(slipAgainst, 1), forecast, holidays).length
      : kind === "project" && slipAgainst && forecast
        ? 0
        : null;

  const wdSince = (d: string) => (d >= today ? 0 : workdaysBetween(addDays(d, 1), today, holidays).length);
  const blocked = openLeaf.filter((t) => t.blocked || has(t, "blocked"));
  const overdue = openLeaf.filter((t) => t.due && t.due < today);
  const readyQa = openLeaf.filter((t) => t.readyQa || has(t, "ready for qa"));
  const nextMilestone =
    milestones
      .filter((m) => !m.done && (m.clientDelivery || m.due))
      .sort((a, b) => (a.clientDelivery || a.due)!.localeCompare((b.clientDelivery || b.due)!))[0] ?? null;

  const budgetAlert = budgetUsed !== null && budgetUsed >= CONFIG.budgetAlert && progress < CONFIG.budgetAlert && kind !== "support";
  const overOffer = offerH !== null && spentH > offerH;
  const longBlocked = blocked.some((t) => wdSince(t.updated) > CONFIG.blockedRedDays);
  const pm =
    (typeof pick(f, CONFIG.fields.pm) === "string" ? String(pick(f, CONFIG.fields.pm)) : null) ||
    overview?.assignees[0]?.name ||
    null;
  const rags = {
    scope: asRag(pick(f, CONFIG.fields.scopeRag)),
    schedule: asRag(pick(f, CONFIG.fields.scheduleRag)),
    budget: asRag(pick(f, CONFIG.fields.budgetRag)),
    quality: asRag(pick(f, CONFIG.fields.qualityRag)),
    risk: asRag(pick(f, CONFIG.fields.riskRag)),
  };
  let statusSummary: string | null = null;
  if (overview?.statusUpdate) {
    const lines = overview.statusUpdate.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const after = lines.slice(lines.findIndex((l) => /health:/i.test(l)) + 1).filter((l) => !/^status update/i.test(l));
    statusSummary = after.slice(0, 2).join("\n") || null;
  }

  // Health: PM-set value in ClickUp wins; otherwise computed with SOP v4 rules.
  const why: string[] = [];
  let health: Health = "Green";
  if ((slipWd ?? 0) > 0) why.push(`forecast ${slipWd} working days after baseline`);
  if (longBlocked) why.push("blocked more than 3 working days");
  else if (blocked.length) why.push(`${blocked.length} blocked`);
  if (budgetAlert) why.push("budget alert: 80% of hours used, under 80% done");
  if (overOffer && offerH !== null && spentH > offerH) why.push("hours above offer");
  if (overdue.length) why.push(`${overdue.length} overdue`);
  if ((slipWd ?? 0) > CONFIG.slipRedDays || longBlocked || (offerH !== null && spentH > offerH)) health = "Red";
  else if (why.length) health = "Amber";
  const computedHealth = health;
  let healthSource: Project["healthSource"] = "Computed";
  const set = pick(f, CONFIG.fields.health);
  if (typeof set === "string") {
    const m = set.match(/red|amber|green/i);
    if (m) {
      health = (m[0][0].toUpperCase() + m[0].slice(1).toLowerCase()) as Health;
      healthSource = "ClickUp";
    }
  }

  return {
    key, name, client, kind, overview, tasks, leaf, openLeaf, estH, doneEstH, progress, spentH, offerH, realH, budgetH, budgetUsed,
    baseline, baselineStart, clientDelivery, forecast, slipWd, blocked, overdue, readyQa, milestones, nextMilestone, risks,
    health, computedHealth, healthSource, why, budgetAlert, overOffer,
    active: openLeaf.length > 0 || readyQa.length > 0,
    pm, rags, statusSummary,
  };
}

// ---------- Capacity & planning ----------
export function personDayCap(p: Person) {
  return p.weeklyHours / 5;
}
export function onLeave(p: Person, k: string) {
  return p.leave.some((l) => k >= l.from && k <= l.to);
}
export function capacityBetween(m: Model, p: Person, from: string, to: string) {
  return workdaysBetween(from, to, m.holidays).filter((d) => !onLeave(p, d)).length * personDayCap(p);
}
const nextWorkday = (k: string, h: Set<string>) => {
  let d = k;
  while (!isWorkday(d, h)) d = addDays(d, 1);
  return d;
};

export type LoadCell = { cap: number; plan: number; load: number; free: number };
export type PlanningRow = {
  key: string;
  name: string;
  team: string;
  cells: LoadCell[];
  unscheduled: number;
  overdueH: number;
  overdueN: number;
  inProgress: number;
};

export function computePlanning(m: Model, nWeeks = 8) {
  const weeks = Array.from({ length: nWeeks }, (_, i) => addDays(weekStart(m.today), 7 * i));
  const load = new Map<string, number[]>();
  const unsched = new Map<string, number>();
  const overdueH = new Map<string, number>();
  const overdueN = new Map<string, number>();
  const bump = (key: string, wi: number, h: number) => {
    const a = load.get(key) ?? load.set(key, Array(nWeeks).fill(0)).get(key)!;
    a[wi] += h;
  };
  const open = workItems(m).filter((t) => !has(t, "unqualified"));
  for (const t of open) {
    const rem = Math.max(0, t.estimateH - t.spentH);
    if (rem <= 0) continue;
    const who = t.assignees.length ? t.assignees.map((a) => String(a.id)) : ["unassigned"];
    const share = rem / who.length;
    if (!t.due) {
      who.forEach((w) => unsched.set(w, (unsched.get(w) ?? 0) + share));
      continue;
    }
    // Overdue work stays out of this week's planned load.
    if (t.due < m.today) {
      who.forEach((w) => {
        overdueH.set(w, (overdueH.get(w) ?? 0) + share);
        overdueN.set(w, (overdueN.get(w) ?? 0) + 1);
      });
      continue;
    }
    const s = t.start && t.start > m.today ? t.start : m.today;
    const e = t.due < s ? s : t.due;
    let days = workdaysBetween(s, e, m.holidays);
    if (!days.length) days = [nextWorkday(e, m.holidays)];
    const per = share / days.length;
    for (const d of days) {
      const wi = Math.floor(diffDays(weeks[0], weekStart(d)) / 7);
      if (wi >= 0 && wi < nWeeks) who.forEach((w) => bump(w, wi, per));
    }
  }
  const wip = new Map<string, number>();
  for (const t of workItems(m)) if (has(t, "in progress")) t.assignees.forEach((a) => wip.set(String(a.id), (wip.get(String(a.id)) ?? 0) + 1));

  const rows: PlanningRow[] = m.people.map((p) => {
    const l = load.get(String(p.id)) ?? Array(nWeeks).fill(0);
    return {
      key: String(p.id),
      name: p.name,
      team: canonicalTeam(p.team) ?? p.team,
      unscheduled: unsched.get(String(p.id)) ?? 0,
      overdueH: overdueH.get(String(p.id)) ?? 0,
      overdueN: overdueN.get(String(p.id)) ?? 0,
      inProgress: wip.get(String(p.id)) ?? 0,
      cells: weeks.map((w, i) => {
        const cap = capacityBetween(m, p, w, addDays(w, 6));
        const plan = cap * CONFIG.planningFactor;
        return { cap, plan, load: l[i], free: plan - l[i] };
      }),
    };
  });
  const un = load.get("unassigned");
  if (un || unsched.get("unassigned")) {
    rows.push({
      key: "unassigned",
      name: "Unassigned work",
      team: "—",
      unscheduled: unsched.get("unassigned") ?? 0,
      overdueH: overdueH.get("unassigned") ?? 0,
      overdueN: overdueN.get("unassigned") ?? 0,
      inProgress: 0,
      cells: weeks.map((_, i) => ({ cap: 0, plan: 0, load: un?.[i] ?? 0, free: -(un?.[i] ?? 0) })),
    });
  }
  const teams = [...new Set([...CONFIG.teams, ...rows.filter((r) => r.team !== "—").map((r) => r.team)])];
  const teamRows = teams.map((team) => {
    const rs = rows.filter((r) => sameTeam(r.team, team));
    return {
      team,
      people: rs.length,
      overdueH: rs.reduce((s, r) => s + r.overdueH, 0),
      overdueN: rs.reduce((s, r) => s + r.overdueN, 0),
      cells: weeks.map((_, i) => {
        const cap = rs.reduce((s, r) => s + r.cells[i].cap, 0);
        const load = rs.reduce((s, r) => s + r.cells[i].load, 0);
        return { cap, plan: cap * CONFIG.planningFactor, load, free: cap * CONFIG.planningFactor - load };
      }),
    };
  });
  const overdueHours = rows.reduce((s, r) => s + r.overdueH, 0);
  return { weeks, rows, teamRows, overdueHours };
}

// ---------- Time categories (SOP v4) ----------
export function timeCategory(entry: Entry, task: Task | undefined): TimeCategory {
  const rules = CONFIG.timeCategory;
  const list = (entry.listName || task?.listName || "").trim();
  const space = entry.spaceId || task?.spaceId || "";
  const name = (task?.name || entry.taskName || "").trim();
  const tags = [...(entry.tags || []), ...(task?.tags || [])];
  const ptype = task?.projectType || "";

  if (tags.some((t) => rules.estimatingTag.test(t)) || space === CONFIG.intakeSpaceId) return "Estimating";
  if (rules.supportList.test(list)) return "Support";
  if (rules.presalesList.test(list)) return "Presales";
  if (rules.projectManagementName.test(name)) return "Project management";
  if (rules.rentResourcesType.test(ptype)) return "Rent Resources";
  if (space === CONFIG.internalSpaceId) return "Internal";
  if (task && space === CONFIG.clientsSpaceId) return "Delivery";
  if (task && space && space !== CONFIG.intakeSpaceId) return "Delivery";
  return "Unclassified";
}

// ---------- Time ----------
export type EntryX = Entry & { project: string; projectKey: string; client: string; done: boolean; category: TimeCategory };

export function enrichEntries(m: Model): EntryX[] {
  return m.raw.entries.map((e) => {
    const t = e.taskId ? m.byId.get(e.taskId) : undefined;
    const proj = t ? m.projectByKey.get(projectKeyOf(t)) : undefined;
    const fallbackName = [e.folderName, e.listName].filter(Boolean).join(" / ") || "Unknown";
    return {
      ...e,
      project: proj?.name ?? fallbackName,
      projectKey: proj?.key ?? `loc:${e.listId ?? "?"}`,
      client: t?.client ?? proj?.client ?? e.folderName ?? "—",
      done: Boolean(t?.done && e.date > t.updated),
      category: timeCategory(e, t),
    };
  });
}

export type RangeId = "this-week" | "last-week" | "this-month" | "last-month" | "last-30";
export const RANGES: { id: RangeId; label: string }[] = [
  { id: "this-week", label: "This week" },
  { id: "last-week", label: "Last week" },
  { id: "this-month", label: "This month" },
  { id: "last-month", label: "Last month" },
  { id: "last-30", label: "Last 30 days" },
];
export function rangeDates(id: RangeId, t: string): { from: string; to: string } {
  const ws = weekStart(t);
  switch (id) {
    case "last-week":
      return { from: addDays(ws, -7), to: addDays(ws, -1) };
    case "this-month":
      return { from: t.slice(0, 8) + "01", to: t };
    case "last-month": {
      const first = t.slice(0, 8) + "01";
      const last = addDays(first, -1);
      return { from: last.slice(0, 8) + "01", to: last };
    }
    case "last-30":
      return { from: addDays(t, -29), to: t };
    default:
      return { from: ws, to: addDays(ws, 6) };
  }
}

type Agg = { name: string; hours: number; billable: number };
const agg = (map: Map<string, Agg>, key: string, name: string, h: number, b: boolean) => {
  const a = map.get(key) ?? map.set(key, { name, hours: 0, billable: 0 }).get(key)!;
  a.hours += h;
  if (b) a.billable += h;
};
const sorted = (m: Map<string, Agg>) => [...m.values()].sort((a, b) => b.hours - a.hours);

/** Last 9 weeks of entries, independent of the selected report range. */
export function weeklyTrend(ex: EntryX[], today: string) {
  const w0 = addDays(weekStart(today), -56);
  return Array.from({ length: 9 }, (_, i) => {
    const ws = addDays(w0, 7 * i);
    const we = addDays(ws, 6);
    const rs = ex.filter((e) => e.date >= ws && e.date <= we);
    return { week: ws, hours: rs.reduce((s, e) => s + e.hours, 0), billable: rs.filter((e) => e.billable).reduce((s, e) => s + e.hours, 0) };
  });
}

export function timeSummary(m: Model, ex: EntryX[], from: string, to: string) {
  const inR = ex.filter((e) => e.date >= from && e.date <= to);
  const byClient = new Map<string, Agg>();
  const byProject = new Map<string, Agg & { client: string }>();
  const byPerson = new Map<string, Agg>();
  const matrix = new Map<string, Map<string, number>>();
  for (const e of inR) {
    agg(byClient, e.client, e.client, e.hours, e.billable);
    agg(byProject, e.projectKey, e.project, e.hours, e.billable);
    byProject.get(e.projectKey)!.client = e.client;
    agg(byPerson, String(e.userId), e.userName, e.hours, e.billable);
    const row = matrix.get(String(e.userId)) ?? matrix.set(String(e.userId), new Map()).get(String(e.userId))!;
    row.set(e.project, (row.get(e.project) ?? 0) + e.hours);
  }
  const total = inR.reduce((s, e) => s + e.hours, 0);
  const billable = inR.filter((e) => e.billable).reduce((s, e) => s + e.hours, 0);

  const elapsedTo = to < m.today ? to : m.today;
  const people = m.people.map((p) => {
    const mine = inR.filter((e) => e.userId === p.id);
    const tracked = mine.reduce((s, e) => s + e.hours, 0);
    const bill = mine.filter((e) => e.billable).reduce((s, e) => s + e.hours, 0);
    const capRange = capacityBetween(m, p, from, to);
    const expected = from <= elapsedTo ? capacityBetween(m, p, from, elapsedTo) : 0;
    const days = from <= elapsedTo ? workdaysBetween(from, elapsedTo, m.holidays).filter((d) => !onLeave(p, d)) : [];
    const perDay = new Map<string, number>();
    mine.forEach((e) => perDay.set(e.date, (perDay.get(e.date) ?? 0) + e.hours));
    const noTime = days.filter((d) => !perDay.get(d));
    const low = days.filter((d) => (perDay.get(d) ?? 0) > 0 && perDay.get(d)! < 4);
    const high = [...perDay.entries()].filter(([, h]) => h > 10);
    const maxDay = Math.max(0, ...perDay.values());
    const bulk = mine.some((e) => e.hours > 8) || (tracked > 0 && maxDay / tracked > 0.4);
    return {
      person: p,
      tracked,
      billable: bill,
      capRange,
      expected,
      coverage: expected > 0 ? tracked / expected : null,
      utilisation: capRange > 0 ? tracked / capRange : null,
      billableUtil: capRange > 0 ? bill / capRange : null,
      noTimeDays: noTime.length,
      lowDays: low.length,
      highDays: high.length,
      bulk,
      onDone: mine.filter((e) => e.done).length,
    };
  });

  const trend = weeklyTrend(ex, m.today);

  return {
    total,
    billable,
    byClient: sorted(byClient),
    byProject: sorted(byProject) as (Agg & { client: string })[],
    byPerson: sorted(byPerson),
    matrix,
    people,
    trend,
  };
}

// ---------- Risks & milestones ----------
export function wdSince(m: Model, d: string) {
  return d >= m.today ? 0 : workdaysBetween(addDays(d, 1), m.today, m.holidays).length;
}
export function risksSummary(m: Model, ex: EntryX[]) {
  const open = workItems(m).filter((t) => !has(t, "unqualified"));
  const last3 = new Set(workdaysBetween(addDays(m.today, -6), m.today, m.holidays).slice(-3));
  const recent = new Set(ex.filter((e) => last3.has(e.date) && e.taskId).map((e) => e.taskId));
  const proj = (t: Task) => m.projectByKey.get(projectKeyOf(t))?.name ?? "";
  const mapT = (t: Task) => ({ t, project: proj(t), age: wdSince(m, t.updated) });
  const milestones = m.projects
    .flatMap((p) =>
      p.milestones
        .filter((x) => !x.done && (x.clientDelivery || x.due))
        .map((x) => {
          const date = (x.clientDelivery || x.due)!;
          return { t: x, project: p.name, client: p.client, days: diffDays(m.today, date), late: p.slipWd !== null && p.slipWd > 0, date };
        }),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    blocked: open.filter((t) => has(t, "blocked")).map(mapT).sort((a, b) => b.age - a.age),
    overdue: open.filter((t) => t.due && t.due < m.today).map((t) => ({ ...mapT(t), late: diffDays(t.due!, m.today) })).sort((a, b) => b.late - a.late),
    stale: open.filter((t) => has(t, "in progress") && !recent.has(t.id)).map(mapT),
    readyQa: open.filter((t) => has(t, "ready for qa") && wdSince(m, t.updated) > 1).map(mapT),
    risks: m.projects.flatMap((p) => p.risks.map((t) => ({ t, project: p.name }))),
    milestones: milestones.filter((x) => x.days <= 30),
    atRisk: m.projects.filter((p) => p.active && (p.health !== "Green" || p.budgetAlert || p.overOffer)),
  };
}

// ---------- Data quality (X12) ----------
export type CheckOwner = "PM" | "Lead" | "Team";
export type Check = {
  id: string;
  label: string;
  why: string;
  owner: CheckOwner;
  count: number;
  total: number;
  samples: { name: string; url: string; detail: string }[];
};
export function qualityChecks(m: Model, ex: EntryX[]): Check[] {
  const open = workItems(m);
  const mk = (id: string, label: string, why: string, owner: CheckOwner, list: Task[], total: number, detail: (t: Task) => string): Check => ({
    id, label, why, owner, count: list.length, total,
    samples: list.slice(0, 8).map((t) => ({ name: t.name, url: t.url, detail: detail(t) })),
  });
  const proj = (t: Task) => m.projectByKey.get(projectKeyOf(t))?.name ?? "";
  const live = (t: Task) => !isExcludedList(t);
  const supportOver8 = open.filter((t) => m.projectByKey.get(projectKeyOf(t))?.kind === "support" && t.estimateH > 8);
  const unqual = m.raw.tasks.filter((t) => live(t) && has(t, "unqualified") && !t.done && isWork(t) && wdSince(m, t.created) > 1);
  const clientEntries = ex.filter((e) => e.spaceId === CONFIG.clientsSpaceId);
  const nonBill = clientEntries.filter((e) => !e.billable);
  const noTask = ex.filter((e) => !e.taskId);
  const datedNoWho = open.filter((t) => t.due && t.assignees.length === 0);
  const noBaseline = m.projects.filter((p) => p.kind === "project" && p.active && p.overview && (!p.baselineStart || !p.baseline));
  const noOverview = m.projects.filter((p) => p.kind === "project" && p.active && !p.overview);
  const msNoDate = m.projects.flatMap((p) => p.milestones.filter((t) => !t.done && !t.clientDelivery));
  const blockedNoReason = open.filter((t) => (t.blocked || has(t, "blocked")) && !t.blockedReason);
  const readyOld = open.filter((t) => (t.readyQa || has(t, "ready for qa")) && wdSince(m, t.updated) > CONFIG.readyQaWarnDays);
  const readyNoCheck = open.filter((t) => (t.readyQa || has(t, "ready for qa")) && t.checklistIncomplete > 0);
  const estNoTeam = open.filter((t) => t.estimateH > 0 && !t.team);
  const overviewNoPm = m.projects.filter((p) => p.active && p.overview && !p.pm).map((p) => p.overview!);
  const offerEmpty = m.projects.filter((p) => p.kind === "project" && p.active && p.overview && p.offerH === null).map((p) => p.overview!);
  const rateEmpty = m.projects
    .filter((p) => p.kind === "project" && p.active && p.overview && pick(p.overview.fields, CONFIG.fields.hourlyRate) == null)
    .map((p) => p.overview!);
  const unclassified = ex.filter((e) => e.category === "Unclassified");
  const intakeUnqual = m.raw.tasks.filter(
    (t) => t.spaceId === CONFIG.intakeSpaceId && has(t, "unqualified") && !t.done && wdSince(m, t.created) > CONFIG.unqualifiedDays,
  );

  return [
    mk("est", "Open tasks without a Time Estimate", "Planned load, progress and capacity all depend on estimates.", "Lead", open.filter((t) => t.estimateH <= 0), open.length, proj),
    mk("due", "Open tasks without a due date", "Tasks without dates are invisible to the capacity view.", "Lead", open.filter((t) => !t.due), open.length, proj),
    mk("who", "Open tasks without an assignee", "Workload cannot be attributed to a person.", "Lead", open.filter((t) => t.assignees.length === 0), open.length, proj),
    mk("team", "Open tasks without TEAM", "Team views and team capacity use the TEAM field.", "Lead", open.filter((t) => !t.team), open.length, proj),
    mk("estteam", "Tasks with a time estimate but no TEAM", "Estimated hours without a team never land on a capacity row.", "Lead", estNoTeam, open.length, proj),
    mk("client", "Open tasks without Client", "Client reports group by the Client field.", "PM", open.filter((t) => !t.client), open.length, proj),
    mk("unq", "Unqualified for more than 1 working day", "SOP v4: the PM qualifies new work within 1 working day.", "PM", unqual, Math.max(unqual.length, 1), (t) => `created ${t.created}`),
    mk("req", "Requests unqualified over 1 working day", "Intake requests must be qualified within 1 working day.", "PM", intakeUnqual, Math.max(intakeUnqual.length, 1), (t) => `created ${t.created}`),
    mk("datedwho", "Dated tasks without assignee", "A due date without an owner will slip unnoticed.", "Lead", datedNoWho, open.length, proj),
    mk("msdate", "Milestones without Client delivery date", "Leads plan from Client delivery dates.", "PM", msNoDate, Math.max(msNoDate.length, 1), proj),
    {
      id: "nooverview",
      label: "Projects without an Overview task",
      why: "PM, RAGs, baseline and offer hours live on the Overview task.",
      owner: "PM",
      count: noOverview.length,
      total: Math.max(m.projects.filter((p) => p.kind === "project" && p.active).length, 1),
      samples: noOverview.slice(0, 8).map((p) => ({ name: p.name, url: "", detail: p.client })),
    },
    {
      id: "projdates",
      label: "Projects without baseline start or end",
      why: "Overview needs Baseline start and Baseline end / Client delivery date.",
      owner: "PM",
      count: noBaseline.length,
      total: Math.max(m.projects.filter((p) => p.active).length, 1),
      samples: noBaseline.slice(0, 8).map((p) => ({ name: p.name, url: p.overview?.url ?? "", detail: p.client })),
    },
    mk("nopm", "Overview tasks with no PM", "The register and status page show the PM from Overview.", "PM", overviewNoPm, Math.max(overviewNoPm.length, 1), proj),
    mk("offer", "Offer hours empty", "Budget Red uses offer hours on the Overview task.", "PM", offerEmpty, Math.max(offerEmpty.length, 1), proj),
    mk("rate", "Hourly rate empty on a billable project", "Cost views need a rate on billable Overview tasks.", "PM", rateEmpty, Math.max(rateEmpty.length, 1), proj),
    mk("blockreason", "Blocked tasks with empty Blocked reason", "Without a reason nobody knows what to chase.", "Team", blockedNoReason, Math.max(blockedNoReason.length, 1), proj),
    mk("readyold", "Ready for QA longer than 2 working days", "QA should clear the queue within 2 working days.", "Lead", readyOld, Math.max(readyOld.length, 1), (t) => `${wdSince(m, t.updated)} wd`),
    mk("qacheck", "Ready for QA with unticked checklist items", "Send back until the checklist is complete.", "Team", readyNoCheck, Math.max(readyNoCheck.length, 1), (t) => `${t.checklistIncomplete} open`),
    mk("sup8", "Support tasks estimated over 8 hours", "SOP v4: over 8h is a project, not support.", "PM", supportOver8, Math.max(supportOver8.length, 1), (t) => `${t.estimateH}h`),
    {
      id: "unclass",
      label: "Unclassified time entries",
      why: "Every hour must land in a SOP time category.",
      owner: "Team",
      count: unclassified.length,
      total: ex.length || 1,
      samples: unclassified.slice(0, 8).map((e) => ({ name: e.taskName, url: "", detail: `${e.userName} · ${e.date} · ${e.hours}h` })),
    },
    {
      id: "nonbill", label: "Client time entries marked non-billable", why: "SOP v4: client time is billable unless the PM records a reason.",
      owner: "PM",
      count: nonBill.length, total: clientEntries.length || 1,
      samples: nonBill.slice(0, 8).map((e) => ({ name: e.taskName, url: "", detail: `${e.userName} · ${e.date} · ${e.hours}h` })),
    },
    {
      id: "notask", label: "Time entries without a task", why: "Time must be logged on a task, never on a list.",
      owner: "Team",
      count: noTask.length, total: ex.length || 1,
      samples: noTask.slice(0, 8).map((e) => ({ name: e.taskName, url: "", detail: `${e.userName} · ${e.date} · ${e.hours}h` })),
    },
  ];
}

// ---------- Project report (status page) ----------
export type ProjectPhase = { name: string; task: Task; leaf: Task[]; estH: number; spentH: number; doneEstH: number; progress: number; start: string | null; due: string | null };
export type ProjectReport = {
  project: Project;
  phases: ProjectPhase[];
  openEstH: number;
  estH: number;
  spentH: number;
  remainingH: number;
  changeRequests: Task[];
  nextMilestones: Task[];
  lateMilestones: Task[];
};

export function projectReport(m: Model, key: string): ProjectReport | null {
  const project = m.projectByKey.get(key);
  if (!project) return null;
  const parents = project.tasks.filter((t) => project.tasks.some((c) => c.parent === t.id) || kindOf(t) === "phase");
  const used = new Set<string>();
  const phases: ProjectPhase[] = parents.map((p) => {
    const leaf = project.leaf.filter((t) => t.parent === p.id || t.id === p.id);
    leaf.forEach((t) => used.add(t.id));
    const estH = leaf.reduce((s, t) => s + t.estimateH, 0);
    const doneEstH = leaf.filter((t) => t.done).reduce((s, t) => s + t.estimateH, 0);
    return {
      name: p.name,
      task: p,
      leaf,
      estH,
      spentH: leaf.reduce((s, t) => s + t.spentH, 0),
      doneEstH,
      progress: estH > 0 ? doneEstH / estH : leaf.length ? leaf.filter((t) => t.done).length / leaf.length : 0,
      start: p.start,
      due: p.due,
    };
  });
  const orphan = project.leaf.filter((t) => !used.has(t.id));
  if (orphan.length) {
    const estH = orphan.reduce((s, t) => s + t.estimateH, 0);
    const doneEstH = orphan.filter((t) => t.done).reduce((s, t) => s + t.estimateH, 0);
    phases.push({
      name: "Other",
      task: orphan[0],
      leaf: orphan,
      estH,
      spentH: orphan.reduce((s, t) => s + t.spentH, 0),
      doneEstH,
      progress: estH > 0 ? doneEstH / estH : 0,
      start: null,
      due: null,
    });
  }
  const remainingH = project.leaf.reduce((s, t) => s + Math.max(0, t.estimateH - t.spentH), 0);
  return {
    project,
    phases,
    openEstH: remainingH,
    estH: project.estH,
    spentH: project.spentH,
    remainingH,
    changeRequests: project.tasks.filter((t) => !t.done && (CONFIG.timeCategory.changeRequest.test(t.name) || t.tags.some((x) => CONFIG.timeCategory.changeRequest.test(x)))),
    nextMilestones: project.milestones.filter((t) => !t.done && (t.clientDelivery || t.due) && (t.clientDelivery || t.due)! >= m.today),
    lateMilestones: project.milestones.filter((t) => !t.done && (t.clientDelivery || t.due) && (t.clientDelivery || t.due)! < m.today),
  };
}

// ---------- Playbook live counts ----------
export type PlaybookCounts = Record<string, { label: string; count: number }>;

export function playbookCounts(m: Model, ex: EntryX[], _person?: string, _role?: string): PlaybookCounts {
  const open = workItems(m).filter((t) => !has(t, "unqualified"));
  const unqual = m.raw.tasks.filter((t) => !isExcludedList(t) && has(t, "unqualified") && !t.done && wdSince(m, t.created) > CONFIG.unqualifiedDays);
  const blocked = open.filter((t) => has(t, "blocked"));
  const blockedOld = blocked.filter((t) => wdSince(m, t.updated) > CONFIG.blockedRedDays);
  const readyQa = open.filter((t) => has(t, "ready for qa"));
  const readyQaOld = readyQa.filter((t) => wdSince(m, t.updated) > 2);
  const risks = m.projects.flatMap((p) => p.risks);
  const milestones30 = m.projects.flatMap((p) => p.milestones.filter((x) => !x.done && x.due && diffDays(m.today, x.due) <= 30));
  const healthBad = m.projects.filter((p) => p.active && (p.health === "Red" || p.health === "Amber"));
  // ponytail: "missing weekly status" approximates Overview tasks not updated this week.
  const week = weekStart(m.today);
  const missingStatus = m.projects.filter((p) => p.active && (!p.overview || p.overview.updated < week)).length;
  const quality = qualityChecks(m, ex).filter((c) => c.count > 0).length;

  const coverage = (rangeId: RangeId) => {
    const { from, to } = rangeDates(rangeId, m.today);
    return timeSummary(m, ex, from, to).people.filter((p) => p.coverage !== null && p.coverage < CONFIG.coverageMin).length;
  };

  return {
    unqualified: { label: "Unqualified over 1 day", count: unqual.length },
    blocked: { label: "Blocked tasks", count: blocked.length },
    blockedOld: { label: "Blocked over 3 days", count: blockedOld.length },
    readyQa: { label: "Ready for QA", count: readyQa.length },
    readyQaOld: { label: "Ready for QA over 2 days", count: readyQaOld.length },
    risks: { label: "Open risks", count: risks.length },
    milestones30: { label: "Milestones next 30 days", count: milestones30.length },
    healthBad: { label: "Amber or Red projects", count: healthBad.length },
    missingStatus: { label: "Projects without a status this week", count: missingStatus },
    qualityGaps: { label: "Quality checks with gaps", count: quality },
    timesheetsUnder: { label: "Timesheets under 90% this week", count: coverage("this-week") },
    timesheetsUnderLastWeek: { label: "Timesheets under 90% last week", count: coverage("last-week") },
  };
}
