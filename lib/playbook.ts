import {
  MEETINGS,
  ONBOARDING_HEAD_PM,
  ONBOARDING_PM,
  ROUTINES,
  type Cadence,
  type MeetingAgenda,
  type Role,
  type Routine,
  type Step,
} from "@/config/playbook";
import { addDays, dow, monthStart, today, weekStart } from "./dates";

export type PlaybookTab = "today" | "week" | "month" | "meetings" | "new";

export function periodKey(cadence: Cadence, day = today()): string {
  switch (cadence) {
    case "daily":
    case "per-request":
      return `d:${day}`;
    case "monday":
    case "wednesday":
    case "thursday":
    case "friday":
    case "weekly":
    case "meeting":
      return `w:${weekStart(day)}`;
    case "monthly":
      return `m:${monthStart(day).slice(0, 7)}`;
  }
}

export function routinesForRole(role: Role): Routine[] {
  return ROUTINES.filter((r) => r.role.includes(role));
}

export function meetingsForRole(role: Role): MeetingAgenda[] {
  return MEETINGS.filter((m) => m.role.includes(role));
}

export function todayCadences(day = today()): Cadence[] {
  const d = dow(day); // 0 Sun .. 6 Sat
  const out: Cadence[] = ["daily", "per-request"];
  if (d === 1) out.push("monday", "weekly");
  if (d === 3) out.push("wednesday");
  if (d === 4) out.push("thursday");
  if (d === 5) out.push("friday", "weekly");
  // First working day of the month (or first Mon–Fri of the month): show monthly.
  const ms = monthStart(day);
  let first = ms;
  while (dow(first) === 0 || dow(first) === 6) first = addDays(first, 1);
  if (day >= first && day <= addDays(first, 4)) out.push("monthly");
  return out;
}

export function weekCadences(): Cadence[] {
  return ["daily", "monday", "wednesday", "thursday", "friday", "weekly", "per-request"];
}

export function monthCadences(): Cadence[] {
  return ["monthly", "weekly", "per-request"];
}

export function stepsForTab(role: Role, tab: PlaybookTab, day = today()): { routine: Routine; steps: Step[] }[] {
  if (tab === "meetings" || tab === "new") return [];
  const cadences =
    tab === "today" ? todayCadences(day) : tab === "week" ? weekCadences() : monthCadences();
  return routinesForRole(role)
    .filter((r) => cadences.includes(r.cadence))
    .map((r) => ({ routine: r, steps: r.steps }));
}

export function onboardingFor(role: Role) {
  if (role === "head-pm") return ONBOARDING_HEAD_PM;
  return ONBOARDING_PM;
}

export function meetingById(id: string) {
  return MEETINGS.find((m) => m.id === id) ?? null;
}

export function stepsPointingTo(pathname: string, role?: Role): { routineTitle: string; step: Step }[] {
  const path = pathname.split("?")[0].replace(/\/$/, "") || "/";
  const out: { routineTitle: string; step: Step }[] = [];
  for (const r of ROUTINES) {
    if (role && !r.role.includes(role)) continue;
    for (const s of r.steps) {
      if (!s.view) continue;
      const hrefPath = s.view.href.split("?")[0].split("#")[0].replace(/\/$/, "") || "/";
      if (hrefPath === path || (path !== "/" && hrefPath.startsWith(path))) {
        out.push({ routineTitle: r.title, step: s });
      }
    }
  }
  for (const m of MEETINGS) {
    if (role && !m.role.includes(role)) continue;
    for (const s of m.items) {
      if (!s.view) continue;
      const hrefPath = s.view.href.split("?")[0].split("#")[0].replace(/\/$/, "") || "/";
      if (hrefPath === path || (path !== "/" && hrefPath.startsWith(path))) {
        out.push({ routineTitle: m.title, step: s });
      }
    }
  }
  return out;
}

export const COOKIE_ROLE = "andko_pb_role";
export const COOKIE_PERSON = "andko_pb_person";
export const COOKIE_NAME = "andko_pb_name";
