export const CONFIG = {
  workspaceId: process.env.CLICKUP_WORKSPACE_ID || "2428169",
  spaceIds: (process.env.CLICKUP_SPACE_IDS || "1200600000005059,1200600000005062,90159809242")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  clientsSpaceId: "1200600000005059",
  internalSpaceId: "1200600000005062",
  executionSpaceId: "90159809242",
  // INTAKE / REQUESTS — estimating time lives here
  intakeSpaceId: process.env.CLICKUP_INTAKE_SPACE_ID || "90159808816",
  rate: Number(process.env.HOURLY_RATE || 40),
  planningFactor: 0.8, // SOP v4: plan at 80% of capacity
  revalidate: 300, // seconds ClickUp responses are cached (API rate limit: 100 req/min)
  timeWindowDays: Number(process.env.CLICKUP_TIME_WINDOW_DAYS || 400),
  demo: !process.env.CLICKUP_API_TOKEN || process.env.DEMO_MODE === "1",
  teams: ["Design", "Development", "QA", "PM"] as const,
  // SOP v4 thresholds
  slipRedDays: 5,
  blockedRedDays: 3,
  budgetAlert: 0.8,
  supportEstimateMaxH: 8,
  unqualifiedDays: 1,
  coverageMin: 0.9,
  idleDays: 3,
  readyQaWarnDays: 2,
  meeting: { weekday: "Monday", time: "09:30", minutes: 45 },
  // Editable patterns for timeCategory()
  timeCategory: {
    supportList: /support/i,
    presalesList: /presales/i,
    projectManagementName: /^project management\b/i,
    estimatingTag: /estimating/i,
    rentResourcesType: /rent resources/i,
    changeRequest: /change request/i,
  },
  // Custom field names (case-insensitive, first match wins). Includes emoji-prefixed live names.
  fields: {
    team: ["🦺 TEAM", "TEAM", "Team"],
    client: ["👔 Client", "Client"],
    projectType: ["🦺 Project Type", "Project Type"],
    qaRequired: ["😱 QA Required", "QA Required"],
    blockedReason: ["Blocked reason"],
    health: ["Health"],
    offerHours: ["Offer hours", "Offer Hours", "Offer Estimate"],
    realEstimate: ["Real Estimate Hours", "Real Estimate"],
    budgetHours: ["Budget Hours", "Budget"],
    budgetEur: ["Budget (€)", "Budget"],
    hourlyRate: ["Hourly rate (€)", "Hourly rate"],
    baselineStart: ["Baseline start"],
    baselineEnd: ["Baseline end", "Baseline Delivery", "Baseline Delivery Date", "Client delivery date"],
    clientDelivery: ["Client delivery date"],
    invoiceDates: ["Invoice dates"],
    reportDates: ["Report dates"],
    scopeSummary: ["Scope summary"],
    sharePoint: ["SharePoint link"],
    clientContact: ["Client contact"],
    scopeRag: ["Scope RAG"],
    scheduleRag: ["Schedule RAG"],
    budgetRag: ["Budget RAG"],
    qualityRag: ["Quality RAG"],
    riskRag: ["Risk RAG"],
    riskLevel: ["🔥 Risk level", "Risk level", "Severity"],
    pm: ["PM"],
    deadline: ["Deadline"],
    deliverable: ["Deliverable"],
  },
  // Overview / Milestone / Risk / Project: custom task type name, or name prefix.
  taskTypes: {
    overview: { type: "Overview", prefix: "[Overview]", also: ["Project"] },
    milestone: { type: "Milestone", prefix: "[Milestone]", also: ["milestone"] },
    risk: { type: "Risk", prefix: "[Risk]", also: [] as string[] },
    phase: { type: "Phase", prefix: "[Phase]", also: [] as string[] },
  },
};

const ROLE_TEAM: Record<string, string> = {
  design: "Design",
  dev: "Development",
  development: "Development",
  qa: "QA",
  pm: "PM",
};

export function teamFromCapacity(c: { team?: string; role?: string } | undefined) {
  if (!c) return undefined;
  if (c.team) return c.team;
  if (!c.role) return undefined;
  return ROLE_TEAM[c.role.toLowerCase()] ?? c.role;
}

export function taskKind(t: { typeName: string; name: string }): string {
  const type = t.typeName.trim().toLowerCase();
  const name = t.name.trim().toLowerCase();
  for (const [kind, spec] of Object.entries(CONFIG.taskTypes)) {
    if (type === spec.type.toLowerCase()) return kind;
    if (spec.also?.some((a) => a.toLowerCase() === type)) return kind;
    if (name.startsWith(spec.prefix.toLowerCase())) return kind;
  }
  if (/^overview\b/.test(name)) return "overview";
  if (/^milestone\b/.test(name)) return "milestone";
  if (/^risk\b/.test(name)) return "risk";
  return type === "task" || type === "" ? "task" : type;
}

/** Ready for QA sits in ClickUp's "done" group but is still open work. */
export function isTaskDone(status: string, statusType: string) {
  const s = status.trim().toLowerCase();
  if (s.includes("ready for qa")) return false;
  if (s === "done" || s === "closed") return true;
  return statusType === "closed";
}
