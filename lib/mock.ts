// Demo data so the dashboard works before a ClickUp token is added. All names are fictional.
import { CONFIG, isTaskDone } from "./config";
import { addDays, isWorkday, today } from "./dates";
import { allocateParentTime } from "./spent";
import type { Entry, Member, RawData, Task } from "./types";

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PEOPLE: { name: string; team: string }[] = [
  { name: "Elena Marou", team: "Design" },
  { name: "Nikos Vlachos", team: "Design" },
  { name: "Maria Kosta", team: "Design" },
  { name: "Giorgos Alexiou", team: "Development" },
  { name: "Eleni Dimou", team: "Development" },
  { name: "Petros Nikas", team: "Development" },
  { name: "Katerina Lola", team: "Development" },
  { name: "Sofia Raptis", team: "QA" },
  { name: "Tasos Meres", team: "QA" },
  { name: "Alex Demo (PM)", team: "PM" },
  { name: "Rented Dev (RR)", team: "Development" },
];

type P = { client: string; name: string; kind: "project" | "support" | "internal" | "presales"; tasks: number; startOff: number; endOff: number; offer: number; behind?: boolean };
const PROJECTS: P[] = [
  { client: "Acme Bank", name: "Mobile Banking Redesign", kind: "project", tasks: 30, startOff: -55, endOff: 45, offer: 900 },
  { client: "Globex Retail", name: "Web Shop Rebuild", kind: "project", tasks: 28, startOff: -40, endOff: 60, offer: 1100 },
  { client: "Initech", name: "Intranet Portal", kind: "project", tasks: 24, startOff: -60, endOff: 12, offer: 700, behind: true },
  { client: "Umbrella Pharma", name: "Corporate Website", kind: "project", tasks: 14, startOff: -20, endOff: 28, offer: 420 },
  { client: "Acme Bank", name: "Support", kind: "support", tasks: 10, startOff: -50, endOff: 20, offer: 160 },
  { client: "Globex Retail", name: "Support", kind: "support", tasks: 8, startOff: -50, endOff: 20, offer: 140 },
  { client: "Acme Bank", name: "Presales", kind: "presales", tasks: 4, startOff: -10, endOff: 20, offer: 40 },
  { client: "ANDKO Internal", name: "Rebranding", kind: "internal", tasks: 10, startOff: -30, endOff: 50, offer: 0 },
];

export function mockData(): RawData {
  const rand = rng(42);
  const T = today();
  const ri = (a: number, b: number) => Math.floor(a + rand() * (b - a + 1));
  const members: Member[] = PEOPLE.map((p, i) => ({
    id: 1000 + i,
    name: p.name,
    email: p.name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/\.$/, "") + "@example.com",
  }));
  const byTeam = (team: string) => members.filter((_, i) => PEOPLE[i].team === team);
  const tasks: Task[] = [];
  let seq = 1;
  const mk = (p: P, pi: number, o: Partial<Task> & { name: string }): Task => {
    const spaceId = p.kind === "internal" ? CONFIG.internalSpaceId : CONFIG.clientsSpaceId;
    const id = `demo${seq++}`;
    const status = o.status ?? "to do";
    const statusType = o.statusType ?? (status.toLowerCase().includes("ready for qa") ? "done" : "open");
    const t: Task = {
      id,
      url: `https://app.clickup.com/t/${id}`,
      status,
      statusType,
      done: false,
      closed: false,
      blocked: false,
      readyQa: false,
      assignees: [],
      start: null,
      due: null,
      estimateH: 0,
      spentH: 0,
      created: addDays(T, p.startOff),
      updated: addDays(T, -ri(0, 6)),
      parent: null,
      typeName: "Task",
      tags: [],
      listId: `list${pi}`,
      projectKey: spaceId === CONFIG.clientsSpaceId ? `list${pi}` : `folder${p.client}`,
      listName: p.kind === "support" ? "Support" : p.kind === "presales" ? "Presales" : p.name,
      folderId: `folder${p.client}`,
      folderName: p.client,
      spaceId,
      team: null,
      client: p.client,
      projectType: p.kind === "support" ? "Support" : p.kind === "presales" ? "Presales" : p.kind === "internal" ? null : "Full Project",
      qa: true,
      blockedReason: null,
      clientDelivery: null,
      dependencies: [],
      statusUpdate: null,
      checklistIncomplete: 0,
      fields: {},
      ...o,
    };
    t.readyQa = t.status.toLowerCase().includes("ready for qa");
    t.blocked = t.status.toLowerCase().includes("blocked");
    t.done = isTaskDone(t.status, t.statusType);
    t.closed = t.done;
    if (!t.statusType || t.statusType === "open") {
      t.statusType = t.readyQa ? "done" : t.blocked ? "custom" : t.done ? "closed" : "open";
    }
    t.projectKey = t.spaceId === CONFIG.clientsSpaceId ? t.listId : t.folderId ?? t.listId;
    tasks.push(t);
    return t;
  };

  const milestoneByProject: Task[][] = [];

  PROJECTS.forEach((p, pi) => {
    const baseline = addDays(T, p.endOff);
    const pm = byTeam("PM")[0];
    mk(p, pi, {
      name: `[Overview] ${p.name}`,
      typeName: "Project",
      status: "active",
      due: baseline,
      start: addDays(T, p.startOff),
      team: "PM",
      assignees: [{ id: pm.id, name: pm.name }],
      statusUpdate: `STATUS UPDATE\nHealth: ${p.behind ? "Amber" : "Green"}\nScope on track.\nNext: client review next week.`,
      fields: {
        health: p.behind ? "Amber" : "Green",
        "offer hours": p.offer || null,
        "budget (€)": p.offer ? p.offer * 40 : null,
        "hourly rate (€)": 40,
        "baseline start": addDays(T, p.startOff),
        "baseline end": baseline,
        "client delivery date": baseline,
        "scope rag": p.behind ? "Amber" : "Green",
        "schedule rag": p.behind ? "Red" : "Green",
        "budget rag": "Green",
        "quality rag": "Green",
        "risk rag": p.behind ? "Amber" : "Green",
        "scope summary": `Demo scope for ${p.name}`,
        "invoice dates": addDays(T, 20),
        "report dates": addDays(T, 5),
        pm: pm.name,
      },
    });
    mk(p, pi, {
      name: `Project management – ${p.name}`,
      team: "PM",
      status: "in progress",
      assignees: [{ id: pm.id, name: pm.name }],
      estimateH: Math.max(8, Math.round(p.offer * 0.08)),
      start: addDays(T, p.startOff),
      due: baseline,
    });

    const phases = p.kind === "support" ? ["Requests"] : p.kind === "presales" ? ["Discovery"] : ["Design", "Development", "QA & Delivery"];
    const span = p.endOff - p.startOff;
    const per = Math.max(2, Math.round(p.tasks / phases.length));
    const phaseParents: Task[] = [];
    phases.forEach((phase, phi) => {
      const ps = p.startOff + (span * phi) / phases.length;
      const pe = p.startOff + (span * (phi + 1)) / phases.length;
      const team = phase === "Design" || phase === "Discovery" ? "Design" : phase === "Development" || phase === "Requests" ? "Development" : "QA";
      const parent = mk(p, pi, {
        name: `${phase} · ${p.name}`,
        typeName: "Phase",
        team,
        status: "in progress",
        start: addDays(T, Math.round(ps)),
        due: addDays(T, Math.round(pe)),
      });
      phaseParents.push(parent);
      for (let i = 0; i < per; i++) {
        const due = addDays(T, Math.round(ps + ((pe - ps) * (i + 1)) / per) + (p.behind && phi === 0 ? 8 : 0));
        const est = p.kind === "support" ? ri(1, 6) : ri(4, 24);
        let status = "to do";
        if (due < addDays(T, -3)) status = rand() < (p.behind ? 0.55 : 0.88) ? "done" : rand() < 0.3 ? "blocked" : "in progress";
        else if (due < addDays(T, 14)) status = rand() < 0.45 ? "in progress" : rand() < 0.2 ? "ready for qa" : "to do";
        if (status === "to do" && due < T) status = "in progress";
        const pool = byTeam(team);
        const who = pool[ri(0, pool.length - 1)];
        mk(p, pi, {
          name: `${phase.split(" ")[0]} task ${i + 1} – ${p.name}`,
          parent: parent.id,
          team,
          status,
          statusType: status === "ready for qa" ? "done" : status === "done" ? "closed" : "open",
          assignees: rand() < 0.04 ? [] : [{ id: who.id, name: who.name }],
          start: addDays(due, -Math.max(2, Math.round(est / 4))),
          due: rand() < 0.04 ? null : due,
          estimateH: rand() < 0.05 ? 0 : est,
          client: rand() < 0.03 ? null : p.client,
          updated: status === "blocked" ? addDays(T, -ri(4, 9)) : status === "ready for qa" ? addDays(T, -ri(1, 4)) : addDays(T, -ri(0, 5)),
          blockedReason: status === "blocked" ? (rand() < 0.3 ? null : "Waiting on client assets") : null,
          checklistIncomplete: status === "ready for qa" && rand() < 0.4 ? ri(1, 3) : 0,
          tags: status === "done" && rand() < 0.05 ? ["change request"] : [],
        });
      }
    });

    const ms: Task[] = [];
    if (p.kind === "project") {
      ["Design approved", "Development complete", "Client delivery"].forEach((m, mi) => {
        const d = addDays(T, Math.round(p.startOff + (span * (mi + 1)) / 3) + (p.behind ? 9 : 0));
        const feed = phaseParents[Math.min(mi, phaseParents.length - 1)];
        const leafFeed = tasks.filter((x) => x.parent === feed?.id && !x.done).slice(0, 2);
        const row = mk(p, pi, {
          name: `[Milestone] ${m} – ${p.name}`,
          typeName: "Milestone",
          due: d,
          clientDelivery: d,
          status: d < T ? "done" : "to do",
          statusType: d < T ? "closed" : "open",
          team: "PM",
          dependencies: leafFeed.map((x) => x.id),
          fields: { "client delivery date": d, deliverable: m },
        });
        ms.push(row);
      });
      if (p.behind) {
        mk(p, pi, {
          name: `[Risk] Client feedback delays – ${p.name}`,
          typeName: "Risk",
          status: "open",
          team: "PM",
          fields: { severity: "High", "🔥 risk level": "High" },
        });
      }
    }
    milestoneByProject[pi] = ms;
  });

  // Intake / estimating request
  const intake: P = { client: "Acme Bank", name: "Requests", kind: "project", tasks: 1, startOff: -5, endOff: 10, offer: 0 };
  mk(intake, 90, {
    name: "New intranet RFP",
    typeName: "Task",
    status: "estimating",
    spaceId: CONFIG.intakeSpaceId,
    listId: "intake-requests",
    listName: "Requests",
    projectKey: "intake-requests",
    folderId: null,
    folderName: null,
    team: "Development",
    estimateH: 6,
    tags: ["estimating"],
    fields: { client: "Acme Bank", "project type": "Full Project" },
  });

  // Rent Resources capacity task
  const rented = members.find((m) => m.name.includes("Rented"))!;
  mk(PROJECTS[0], 0, {
    name: "Weekly capacity – Rented Dev",
    team: "Development",
    status: "in progress",
    assignees: [{ id: rented.id, name: rented.name }],
    projectType: "Rent Resources",
    estimateH: 32,
    fields: { "project type": "Rent Resources" },
  });

  // Unqualified request on a client list
  mk(PROJECTS[0], 0, {
    name: "Unqualified inbound brief",
    status: "unqualified",
    team: null,
    estimateH: 0,
    due: null,
    assignees: [],
    created: addDays(T, -4),
  });

  // Time entries — every category represented
  const holidays = new Set<string>();
  const dayLoad = new Map<string, number>();
  const entries: Entry[] = [];
  let eid = 1;
  const work = tasks.filter((t) => t.typeName === "Task" && t.assignees.length && t.estimateH > 0);
  const pushEntry = (opts: Partial<Entry> & { userId: number; userName: string; hours: number; date: string; taskId: string | null }) => {
    const t = opts.taskId ? tasks.find((x) => x.id === opts.taskId) : undefined;
    entries.push({
      id: `e${eid++}`,
      billable: t ? t.spaceId === CONFIG.clientsSpaceId : false,
      taskName: t?.name ?? opts.taskName ?? "(no task)",
      listId: t?.listId ?? opts.listId ?? null,
      listName: t?.listName ?? opts.listName ?? null,
      folderName: t?.folderName ?? null,
      spaceId: t?.spaceId ?? opts.spaceId ?? null,
      tags: opts.tags ?? [],
      ...opts,
    });
  };

  for (const t of work) {
    const hot = PROJECTS.some((p, i) => p.behind && t.listId === `list${i}`);
    const ratio = t.done ? (hot ? 1.05 : 0.85 + rand() * 0.15) : t.status === "to do" ? (rand() < 0.15 ? 0.08 : 0) : hot ? 0.72 : 0.3 + rand() * 0.3;
    let left = Math.round(t.estimateH * ratio * 4) / 4;
    const who = t.assignees[0];
    const from = t.start && t.start > addDays(T, -70) ? t.start : addDays(T, -70);
    const days: string[] = [];
    for (let k = from; k <= T; k = addDays(k, 1)) {
      if (!isWorkday(k, holidays)) continue;
      days.push(k);
    }
    for (let guard = 0; left >= 0.25 && days.length && guard < 400; guard++) {
      const k = days[ri(0, days.length - 1)];
      const key = `${who.id}|${k}`;
      const room = 8 - (dayLoad.get(key) ?? 0);
      if (room < 0.5) continue;
      const h = Math.min(left, room, Math.round((0.5 + rand() * 2.5) * 4) / 4);
      if (h < 0.25) break;
      pushEntry({ userId: who.id, userName: who.name, taskId: t.id, hours: h, date: k });
      dayLoad.set(key, (dayLoad.get(key) ?? 0) + h);
      left = Math.round((left - h) * 4) / 4;
    }
  }

  // Explicit category samples
  const intakeTask = tasks.find((t) => t.spaceId === CONFIG.intakeSpaceId)!;
  pushEntry({
    userId: members[3].id,
    userName: members[3].name,
    taskId: intakeTask.id,
    hours: 3,
    date: addDays(T, -2),
    tags: ["estimating"],
    spaceId: CONFIG.intakeSpaceId,
    listName: "Requests",
  });
  pushEntry({
    userId: members[0].id,
    userName: members[0].name,
    taskId: null,
    taskName: "(no task)",
    hours: 1.5,
    date: addDays(T, -1),
    listName: null,
    spaceId: null,
  });
  const rentTask = tasks.find((t) => t.projectType === "Rent Resources")!;
  pushEntry({
    userId: rented.id,
    userName: rented.name,
    taskId: rentTask.id,
    hours: 6,
    date: addDays(T, -1),
  });

  const spent = new Map<string, number>();
  for (const e of entries) if (e.taskId) spent.set(e.taskId, (spent.get(e.taskId) ?? 0) + e.hours);
  for (const t of tasks) t.spentH = spent.get(t.id) ?? 0;
  allocateParentTime(tasks);

  const seen = new Set<string>();
  for (const t of tasks) for (const k of Object.keys(t.fields)) seen.add(k);
  void milestoneByProject;

  return {
    members,
    tasks,
    entries,
    fetchedAt: Date.now(),
    demo: true,
    stale: false,
    warning: null,
    fieldsSeen: [...seen].sort(),
    fieldsMissing: [],
  };
}
