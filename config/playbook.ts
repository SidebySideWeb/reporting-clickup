/** Editable Playbook routines (SOP v4). Head PM can change text and links without touching components. */

export type Role = "pm" | "head-pm" | "lead" | "qa" | "leadership";
export type Cadence = "daily" | "monday" | "wednesday" | "thursday" | "friday" | "weekly" | "monthly" | "per-request" | "meeting";

export type Step = {
  id: string;
  title: string;
  when: string;
  why: string;
  view?: { href: string; label: string };
  clickup?: string;
  doneWhen: string;
  minutes?: number;
  sop?: string;
  countKey?: string; // key into playbookCounts()
};

export type Routine = {
  id: string;
  role: Role[];
  cadence: Cadence;
  title: string;
  steps: Step[];
};

export type MeetingAgenda = {
  id: string;
  title: string;
  when: string;
  chair: string;
  attendees: string;
  minutes: number;
  role: Role[];
  items: Step[];
};

export type OnboardingDay = {
  day: number;
  title: string;
  steps: Step[];
};

export const ROLE_LABEL: Record<Role, string> = {
  pm: "PM",
  "head-pm": "Head PM",
  lead: "Lead",
  qa: "QA",
  leadership: "Leadership",
};

export const LINKS = {
  sop: "https://andko.sharepoint.com/", // TODO: real SOP URL
  onboardingPack: "https://andko.sharepoint.com/", // TODO: onboarding pack URL
  trainingDeck: "https://andko.sharepoint.com/", // TODO: training deck URL
  glossary: "/playbook#glossary",
  sharepointMinutes: "https://andko.sharepoint.com/", // TODO: 06 PM TEAM › Planning minutes
};

export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: "My Work", meaning: "Your personal ClickUp view of tasks assigned to you." },
  { term: "Unqualified", meaning: "New work that is not yet moved to a client project list with an owner, dates and estimate." },
  { term: "Overview task", meaning: "The one task that holds project Health, hours and delivery fields for a project." },
  { term: "Blocked reason", meaning: "The custom field that says why a task cannot move." },
  { term: "Ready for QA", meaning: "Status that means the maker finished and QA should pick it up." },
  { term: "Client delivery date", meaning: "The date promised to the client for a milestone or project." },
];

export const ROUTINES: Routine[] = [
  // ---------- PM daily ----------
  {
    id: "pm-daily",
    role: ["pm"],
    cadence: "daily",
    title: "PM · Daily",
    steps: [
      {
        id: "pm-d-qualify",
        title: "Qualify new work",
        when: "Every day",
        why: "Unqualified items hide from capacity and owners.",
        view: { href: "/quality?check=unqualified", label: "Unqualified items" },
        clickup: "Open the Requests list. Move each item to the right client and project list. Set owner, dates and estimate, or put it in Backlog with a comment.",
        doneWhen: "Nothing is Unqualified for more than 1 working day.",
        sop: "PM procedures for the leadership actions",
        countKey: "unqualified",
      },
      {
        id: "pm-d-blocked",
        title: "Answer Blocked items on your projects",
        when: "Every day",
        why: "Blocked work older than 3 working days turns Health Red.",
        // TODO intended: /tasks?status=blocked&mine=1
        view: { href: "/risks?status=blocked", label: "Blocked tasks" },
        clickup: "Read the Blocked reason. Chase the person who has the missing input. Escalate to the Head PM if it will not be solved today. Log the action in a comment.",
        doneWhen: "Every Blocked task has an action logged in a comment.",
        sop: "Core rules",
        countKey: "blocked",
      },
      {
        id: "pm-d-lead-changes",
        title: "Apply the Leads' changes",
        when: "Every day",
        why: "Only PMs and the Head PM change assignees, dates and estimates.",
        view: { href: "/risks", label: "Risks & milestones" },
        clickup: "Read new comments addressed to you. Update assignee, dates or estimate the same day.",
        doneWhen: "No change request from a Lead is older than today.",
        sop: "Planning and resource management",
      },
      {
        id: "pm-d-client",
        title: "Client communication",
        when: "Every day",
        why: "First reply within 3 working hours.",
        clickup: "Reply to waiting client messages. Log decisions on the task.",
        doneWhen: "No client message waits longer than 3 working hours.",
        sop: "Core rules",
      },
      {
        id: "pm-d-inputs",
        title: "Chase client inputs due in the next 3 working days",
        when: "Every day",
        why: "Missing client input becomes Blocked work.",
        // TODO intended: /milestones?mine=1&range=next-30
        view: { href: "/risks?view=milestones", label: "Milestones next 30 days" },
        clickup: "Find feeding tasks waiting on the client. Ask for the input and log the ask on the task.",
        doneWhen: "Every near-term client input has a chase or a new due date.",
        sop: "PM procedures for the leadership actions",
        countKey: "milestones30",
      },
    ],
  },
  // ---------- PM Monday ----------
  {
    id: "pm-monday",
    role: ["pm"],
    cadence: "monday",
    title: "PM · Monday",
    steps: [
      {
        id: "pm-m-enter",
        title: "Enter each Lead's proposal before 09:30",
        when: "Monday before 09:30",
        why: "The planning sessions start from a draft already in ClickUp.",
        view: { href: "/meeting?team=Development", label: "Development meeting view" },
        clickup: "Open the Monday Planning task in ANDKO INTERNAL. Copy each Lead's proposal into ClickUp as the draft plan. Also check Design.",
        doneWhen: "Development and Design draft plans are in ClickUp before 09:30.",
        sop: "Planning and resource management",
      },
      {
        id: "pm-m-status",
        title: "Post weekly status on every Overview by 12:00",
        when: "Monday by 12:00",
        why: "Leadership and Leads read Health and the five RAGs from the Overview task.",
        view: { href: "/projects?missingStatus=1", label: "Projects missing status" },
        clickup: "On each project's Overview task write Health, five RAGs and two lines of status.",
        doneWhen: "No project of yours is missing this week's status.",
        sop: "PM procedures for the leadership actions",
        countKey: "missingStatus",
      },
      {
        id: "pm-m-attend-dev",
        title: "Attend Development planning (10:00)",
        when: "Monday 10:00–10:45",
        why: "Apply agreed changes live and capture every task link.",
        view: { href: "/playbook/meeting/monday-dev", label: "Meeting mode · Development" },
        clickup: "Apply agreed assignee, date and estimate changes live. Copy each task link into the minutes.",
        doneWhen: "Every agreed Development change is in ClickUp with its link in the minutes.",
        minutes: 45,
        sop: "Planning and resource management",
      },
      {
        id: "pm-m-attend-design",
        title: "Attend Design planning (11:00)",
        when: "Monday 11:00–11:45",
        why: "Same as Development for the Design team.",
        view: { href: "/playbook/meeting/monday-design", label: "Meeting mode · Design" },
        clickup: "Apply agreed changes live. Copy each task link into the minutes.",
        doneWhen: "Every agreed Design change is in ClickUp with its link in the minutes.",
        minutes: 45,
        sop: "Planning and resource management",
      },
      {
        id: "pm-m-verify",
        title: "Check every changed task after the sessions",
        when: "Monday after the sessions",
        why: "A change without the new date, estimate and assignee is not done.",
        view: { href: "/meeting", label: "Planning meeting" },
        clickup: "Open each changed task and confirm date, estimate and assignee match the minutes.",
        doneWhen: "Spot-check of changed tasks matches the minutes.",
        sop: "Planning and resource management",
      },
    ],
  },
  // ---------- PM mid-week ----------
  {
    id: "pm-wednesday",
    role: ["pm"],
    cadence: "wednesday",
    title: "PM · Wednesday",
    steps: [
      {
        id: "pm-w-risks",
        title: "Read risks and act on Red items",
        when: "Wednesday",
        why: "Red risks need an owner and an action the same day.",
        // TODO intended: /risks?mine=1
        view: { href: "/risks?view=risks", label: "Open risks" },
        clickup: "Talk to the owner of every Red item. Log the action on the Risk task.",
        doneWhen: "Every Red risk has a logged action.",
        sop: "Core rules",
        countKey: "risks",
      },
    ],
  },
  {
    id: "pm-thursday",
    role: ["pm"],
    cadence: "thursday",
    title: "PM · Thursday",
    steps: [
      {
        id: "pm-th-estimate",
        title: "Compare tracked hours against estimates",
        when: "Thursday",
        why: "Slip on estimates needs a date move agreed with the Lead.",
        view: { href: "/time?view=estimate&range=this-week", label: "Tracked vs estimate" },
        clickup: "Agree date moves with the Lead. Apply them. Log the reason on the task.",
        doneWhen: "Overruns have a new date or a logged reason.",
        sop: "Planning and resource management",
      },
    ],
  },
  {
    id: "pm-friday",
    role: ["pm"],
    cadence: "friday",
    title: "PM · Friday",
    steps: [
      {
        id: "pm-f-timesheets",
        title: "Check timesheets of people on your projects",
        when: "Friday",
        why: "Timesheets must be complete by Friday.",
        // TODO intended: /timesheets?week=this
        view: { href: "/time?range=this-week&view=completeness", label: "Timesheet completeness" },
        clickup: "Ask anyone under 90% coverage to finish their timesheet today.",
        doneWhen: "People on your projects are at or above 90% coverage.",
        sop: "Core rules",
        countKey: "timesheetsUnder",
      },
      {
        id: "pm-f-proposals",
        title: "Collect the Leads' proposals by 17:00",
        when: "Friday by 17:00",
        why: "Monday planning starts from these proposals.",
        view: { href: "/meeting", label: "Planning meeting" },
        clickup: "Confirm both Leads left a comment on the Monday Planning task with who works on what, hours and risks.",
        doneWhen: "Both Leads' proposals are on the Monday Planning task.",
        sop: "Planning and resource management",
      },
    ],
  },
  // ---------- PM monthly ----------
  {
    id: "pm-monthly",
    role: ["pm"],
    cadence: "monthly",
    title: "PM · Monthly",
    steps: [
      {
        id: "pm-mo-client",
        title: "Send the client report per client",
        when: "First working days of the month",
        why: "Clients get a written status every month.",
        // TODO intended: /clients
        view: { href: "/projects", label: "Projects" },
        clickup: "Open the client report, print to PDF and send.",
        doneWhen: "Each active client has received this month's report.",
        sop: "PM procedures for the leadership actions",
      },
      {
        id: "pm-mo-support",
        title: "Support hours and log per support client",
        when: "First working days of the month",
        why: "Support retainers need a clear hours log.",
        view: { href: "/time?range=last-month&category=support", label: "Support time last month" },
        doneWhen: "Support hours are logged and shared where needed.",
        sop: "PM procedures for the leadership actions",
      },
      {
        id: "pm-mo-billable",
        title: "Send billable hours to Kostas",
        when: "First working days of the month",
        why: "Invoicing needs hours by client.",
        view: { href: "/time?range=last-month&by=client", label: "Hours by client" },
        doneWhen: "Kostas has the billable hours for last month.",
        sop: "PM procedures for the leadership actions",
      },
      {
        id: "pm-mo-health",
        title: "Print Project Health Report per project",
        when: "First working days of the month",
        why: "Leadership reads Health Reports in the delivery review.",
        view: { href: "/projects", label: "Projects" },
        doneWhen: "Every active project has a printed Health Report.",
        sop: "PM procedures for the leadership actions",
      },
      {
        id: "pm-mo-invoice",
        title: "Invoice log notice to Kostas",
        when: "3 working days before an invoice is due",
        why: "Invoice dates live on the Overview task.",
        view: { href: "/projects", label: "Projects" },
        clickup: "Read Overview \"Invoice dates\". Notify Kostas three working days before each due date.",
        doneWhen: "Every near invoice has a notice sent.",
        sop: "PM procedures for the leadership actions",
      },
    ],
  },
  {
    id: "pm-per-request",
    role: ["pm"],
    cadence: "per-request",
    title: "PM · Per request",
    steps: [
      {
        id: "pm-pr-estimate",
        title: "Send estimation request to the Lead within the day",
        when: "When a new estimate is needed",
        why: "Estimates come back within 2 working days and include 20% QA.",
        clickup: "Create the estimation task and book calendar time with the Lead.",
        doneWhen: "The Lead has the task and the booked time.",
        sop: "Planning and resource management",
      },
    ],
  },

  // ---------- Head PM ----------
  {
    id: "hpm-daily",
    role: ["head-pm"],
    cadence: "daily",
    title: "Head PM · Daily 09:00",
    steps: [
      {
        id: "hpm-d-blocked",
        title: "Top Blocked and Amber/Red projects",
        when: "Every day 09:00",
        why: "Level 2 escalations are decided the same day.",
        // TODO intended: /tasks?status=blocked&olderThan=3
        view: { href: "/risks?status=blocked&olderThan=3", label: "Blocked over 3 days" },
        clickup: "Decide moves between teams. Escalate Level 2 items the same day.",
        doneWhen: "Every Blocked-over-3 and Red/Amber project has a decision logged.",
        sop: "Core rules",
        countKey: "blockedOld",
      },
      {
        id: "hpm-d-health",
        title: "Review Amber and Red projects",
        when: "Every day 09:00",
        why: "Amber is up to 5 working days of slip; Red is over 5 or Blocked over 3.",
        view: { href: "/projects?health=Red,Amber", label: "Amber and Red projects" },
        doneWhen: "You know the next move on every Amber and Red project.",
        sop: "Core rules",
        countKey: "healthBad",
      },
      {
        id: "hpm-d-qa",
        title: "Check QA queue age",
        when: "Every day 09:00",
        why: "Ready for QA over 2 days needs a move of QA time.",
        // TODO intended: /tasks?status=ready-for-qa&olderThan=2
        view: { href: "/risks?status=ready-for-qa&olderThan=2", label: "Ready for QA over 2 days" },
        clickup: "Move QA time if the queue is ageing.",
        doneWhen: "Nothing waits in Ready for QA more than 2 working days without a plan.",
        sop: "Core rules",
        countKey: "readyQaOld",
      },
    ],
  },
  {
    id: "hpm-monday",
    role: ["head-pm"],
    cadence: "monday",
    title: "Head PM · Monday",
    steps: [
      {
        id: "hpm-m-quality",
        title: "Data quality check at 09:00",
        when: "Monday 09:00",
        why: "Bad data makes every other report wrong.",
        view: { href: "/quality", label: "Data quality" },
        clickup: "Assign fixes to PMs for unqualified over 1 day, missing estimate/TEAM/Client, projects without dates, dated tasks without assignee, unclassified time.",
        doneWhen: "Every open quality gap has a PM owner.",
        sop: "Planning and resource management",
        countKey: "qualityGaps",
      },
      {
        id: "hpm-m-timesheets",
        title: "Timesheet check at 09:15",
        when: "Monday 09:15",
        why: "Anyone under 90% last week gets a message today.",
        view: { href: "/time?range=last-week&view=completeness", label: "Last week completeness" },
        clickup: "Message everyone under 90% coverage today.",
        doneWhen: "Everyone under 90% has been contacted.",
        sop: "Core rules",
        countKey: "timesheetsUnderLastWeek",
      },
      {
        id: "hpm-m-proposals",
        title: "Check Leads' proposals are entered",
        when: "Monday 09:30",
        why: "Sessions need a draft plan already in ClickUp.",
        view: { href: "/meeting", label: "Planning meeting" },
        doneWhen: "Development and Design drafts are entered.",
        sop: "Planning and resource management",
      },
      {
        id: "hpm-m-chair-dev",
        title: "Chair Development planning",
        when: "Monday 10:00–10:45",
        why: "Head PM chairs; PMs apply changes live.",
        view: { href: "/playbook/meeting/monday-dev", label: "Meeting mode · Development" },
        doneWhen: "Session finished and changes applied.",
        minutes: 45,
        sop: "Planning and resource management",
      },
      {
        id: "hpm-m-chair-design",
        title: "Chair Design planning",
        when: "Monday 11:00–11:45",
        why: "Same chair role for Design.",
        view: { href: "/playbook/meeting/monday-design", label: "Meeting mode · Design" },
        doneWhen: "Session finished and changes applied.",
        minutes: 45,
        sop: "Planning and resource management",
      },
      {
        id: "hpm-m-minutes",
        title: "Publish both minutes by 13:00",
        when: "Monday by 13:00",
        why: "Minutes live in SharePoint and must list every change with its task link.",
        view: { href: "/playbook/meeting/monday-dev", label: "Minutes draft" },
        clickup: "Paste minutes into SharePoint (06 PM TEAM › Planning minutes). Link them as a comment on the Monday Planning task and in the team channels.",
        doneWhen: "Both minutes are published and linked.",
        sop: "Planning and resource management",
      },
      {
        id: "hpm-m-status",
        title: "Check every project has weekly status",
        when: "Monday 12:00",
        why: "Missing status hides Amber and Red.",
        view: { href: "/projects?missingStatus=1", label: "Projects missing status" },
        doneWhen: "No active project is missing this week's status.",
        sop: "PM procedures for the leadership actions",
        countKey: "missingStatus",
      },
    ],
  },
  {
    id: "hpm-weekly",
    role: ["head-pm"],
    cadence: "weekly",
    title: "Head PM · Weekly",
    steps: [
      {
        id: "hpm-w-register",
        title: "Review the Project register",
        when: "Once a week",
        why: "See Health, slip and budget across the portfolio.",
        view: { href: "/projects", label: "Projects" },
        doneWhen: "You have reviewed every active project this week.",
        sop: "Planning and resource management",
      },
      {
        id: "hpm-w-capacity",
        title: "Review capacity and unassigned hours",
        when: "Once a week",
        why: "Plan at 80% of capacity; watch Rent Resources coverage.",
        view: { href: "/planning", label: "Capacity & workload" },
        doneWhen: "Unassigned hours and overloads have a plan.",
        sop: "Planning and resource management",
      },
    ],
  },
  {
    id: "hpm-friday",
    role: ["head-pm"],
    cadence: "friday",
    title: "Head PM · Friday",
    steps: [
      {
        id: "hpm-f-timesheets",
        title: "Confirm timesheets are complete",
        when: "Friday",
        why: "Monday's check should find almost nothing.",
        view: { href: "/time?range=this-week&view=completeness", label: "This week completeness" },
        doneWhen: "Team coverage is at or above 90%.",
        sop: "Core rules",
        countKey: "timesheetsUnder",
      },
      {
        id: "hpm-f-proposals",
        title: "Confirm both Leads' proposals by 17:00",
        when: "Friday by 17:00",
        why: "Monday sessions need the proposals.",
        view: { href: "/meeting", label: "Planning meeting" },
        doneWhen: "Both Leads have posted on the Monday Planning task.",
        sop: "Planning and resource management",
      },
      {
        id: "hpm-f-checkin",
        title: "Friday check-in per team (rollout weeks 1–4)",
        when: "Friday during rollout",
        why: "Catch what was hard and fill the FAQ.",
        view: { href: "/playbook/meeting/friday-checkin", label: "Friday check-in" },
        doneWhen: "Both teams had a 15-minute check-in, or rollout is over.",
        minutes: 15,
        sop: "Planning and resource management",
      },
    ],
  },
  {
    id: "hpm-monthly",
    role: ["head-pm"],
    cadence: "monthly",
    title: "Head PM · Monthly",
    steps: [
      {
        id: "hpm-mo-delivery",
        title: "Delivery review with leadership",
        when: "First week of the month",
        why: "Leadership decides on portfolio health and escalations.",
        view: { href: "/playbook/meeting/delivery-review", label: "Delivery review" },
        doneWhen: "Review held and decisions logged.",
        minutes: 60,
        sop: "PM procedures for the leadership actions",
      },
      {
        id: "hpm-mo-compliance",
        title: "Compliance figures",
        when: "Monthly",
        why: "Track SOP adherence for the month.",
        view: { href: "/quality", label: "Data quality" },
        doneWhen: "Compliance figures are ready for leadership.",
        sop: "Core rules",
      },
      {
        id: "hpm-mo-estimate",
        title: "Estimate accuracy review with the Leads",
        when: "Monthly",
        why: "Correct estimating rules when tracked drifts from estimate.",
        view: { href: "/playbook/meeting/estimate-review", label: "Estimate review" },
        doneWhen: "Corrections to estimating rules are agreed.",
        minutes: 30,
        sop: "Planning and resource management",
      },
      {
        id: "hpm-mo-health",
        title: "Collect Project Health Reports",
        when: "Monthly",
        why: "Input for the delivery review.",
        view: { href: "/projects", label: "Projects" },
        doneWhen: "Every active project's Health Report is collected.",
        sop: "PM procedures for the leadership actions",
      },
    ],
  },

  // ---------- Lead ----------
  {
    id: "lead-daily",
    role: ["lead"],
    cadence: "daily",
    title: "Lead · Daily",
    steps: [
      {
        id: "lead-d-blocked",
        title: "Unblock the team or escalate to the PM",
        when: "Every day",
        why: "Blocked work stops the plan.",
        // TODO intended: /tasks?team=<team>&status=blocked
        view: { href: "/risks?status=blocked", label: "Blocked tasks" },
        clickup: "Unblock where you can. Otherwise escalate to the PM in a task comment.",
        doneWhen: "Every Blocked task has an action or an escalation.",
        sop: "Core rules",
        countKey: "blocked",
      },
      {
        id: "lead-d-review",
        title: "Review work before Ready for QA",
        when: "Every day",
        why: "QA should not receive incomplete work.",
        view: { href: "/risks?status=ready-for-qa", label: "Ready for QA" },
        clickup: "Review before the maker moves to Ready for QA.",
        doneWhen: "Nothing reaches Ready for QA without your review.",
        sop: "Core rules",
      },
      {
        id: "lead-d-admin",
        title: "Admin block 16:00–17:00: send changes to the PM",
        when: "Every day 16:00–17:00",
        why: "Only PMs change assignees, dates and estimates.",
        clickup: "Write change requests as task comments to the PM.",
        doneWhen: "Today's change requests are written on the tasks.",
        sop: "Planning and resource management",
      },
    ],
  },
  {
    id: "lead-friday",
    role: ["lead"],
    cadence: "friday",
    title: "Lead · Friday",
    steps: [
      {
        id: "lead-f-proposal",
        title: "Write next week's allocation proposal by 17:00",
        when: "Friday by 17:00",
        why: "Monday planning starts from your proposal.",
        view: { href: "/meeting?team=Development", label: "Team meeting view" },
        clickup: "Comment on the Monday Planning task: who works on what, hours per person, risks. Use milestones for client dates.",
        doneWhen: "Proposal is on the Monday Planning task.",
        sop: "Planning and resource management",
      },
      {
        id: "lead-f-timesheets",
        title: "Check your team's timesheets",
        when: "Friday",
        why: "Timesheets complete by Friday.",
        // TODO intended: /timesheets?team=<team>
        view: { href: "/time?range=this-week&view=completeness", label: "Timesheet completeness" },
        doneWhen: "Your team is at or above 90% coverage.",
        sop: "Core rules",
        countKey: "timesheetsUnder",
      },
    ],
  },
  {
    id: "lead-monday",
    role: ["lead"],
    cadence: "monday",
    title: "Lead · Monday",
    steps: [
      {
        id: "lead-m-prep",
        title: "Read milestones before the session",
        when: "Monday before the session",
        why: "Client dates drive the load discussion.",
        // TODO intended: /milestones?team=<team>
        view: { href: "/risks?view=milestones", label: "Milestones" },
        doneWhen: "You know the client dates for the next 45 days.",
        sop: "Planning and resource management",
        countKey: "milestones30",
      },
      {
        id: "lead-m-attend",
        title: "Attend the planning session",
        when: "Monday (Design 11:00 or Development 10:00)",
        why: "Confirm the plan and the minutes.",
        view: { href: "/playbook/meeting/monday-dev", label: "Meeting mode" },
        doneWhen: "You attended and confirmed the minutes the same day.",
        minutes: 45,
        sop: "Planning and resource management",
      },
    ],
  },
  {
    id: "lead-per-request",
    role: ["lead"],
    cadence: "per-request",
    title: "Lead · Per request",
    steps: [
      {
        id: "lead-pr-estimate",
        title: "Estimate within 2 working days",
        when: "When the PM asks",
        why: "Include 20% for QA and fixes.",
        clickup: "Return the estimate on the task within 2 working days, with 20% QA.",
        doneWhen: "Estimate is on the task with QA included.",
        sop: "Planning and resource management",
      },
    ],
  },

  // ---------- QA ----------
  {
    id: "qa-daily",
    role: ["qa"],
    cadence: "daily",
    title: "QA · Daily",
    steps: [
      {
        id: "qa-d-queue",
        title: "Work Ready for QA, oldest first",
        when: "Every day",
        why: "Anything waiting more than 2 days needs a message to the PM.",
        view: { href: "/risks?status=ready-for-qa", label: "Ready for QA" },
        clickup: "Checklist not ticked: send back. Pass: Done. Fail: back to In progress with bug subtasks for the maker. Tell the PM about anything waiting more than 2 days.",
        doneWhen: "The oldest Ready for QA items are cleared or have a plan.",
        sop: "Core rules",
        countKey: "readyQa",
      },
    ],
  },

  // ---------- Leadership ----------
  {
    id: "leaders-weekly",
    role: ["leadership"],
    cadence: "weekly",
    title: "Leadership · Weekly",
    steps: [
      {
        id: "ldr-w-register",
        title: "Read the Project register and Risks",
        when: "Once a week",
        why: "See portfolio Health and open risks.",
        view: { href: "/projects", label: "Projects" },
        doneWhen: "You have read Projects and Risks this week.",
        sop: "PM procedures for the leadership actions",
      },
      {
        id: "ldr-w-minutes",
        title: "Read Monday planning minutes after 13:00",
        when: "Monday after 13:00",
        why: "Minutes list every change with its task link.",
        view: { href: "/playbook", label: "Playbook" },
        doneWhen: "You have read this week's Development and Design minutes.",
        sop: "Planning and resource management",
      },
    ],
  },
  {
    id: "leaders-monthly",
    role: ["leadership"],
    cadence: "monthly",
    title: "Leadership · Monthly",
    steps: [
      {
        id: "ldr-mo-review",
        title: "Attend the delivery review",
        when: "First week of the month",
        why: "Decide on portfolio health and escalations within 1 working day.",
        view: { href: "/playbook/meeting/delivery-review", label: "Delivery review" },
        doneWhen: "Decisions from the review are clear.",
        minutes: 60,
        sop: "PM procedures for the leadership actions",
      },
    ],
  },
];

const mondayItems = (team: "Development" | "Design"): Step[] => [
  {
    id: `${team.toLowerCase()}-last-week`,
    title: "Last week: tracked against estimate, what slipped",
    when: "First 5 minutes",
    why: "Start from what actually happened.",
    view: { href: `/meeting?team=${team}#time`, label: `${team} · time` },
    doneWhen: "Slips are named.",
    minutes: 5,
    sop: "Planning and resource management",
  },
  {
    id: `${team.toLowerCase()}-risks`,
    title: "Risks and Blocked",
    when: "10 minutes",
    why: "Clear Blocked and Red risks before adding load.",
    view: { href: `/meeting?team=${team}#risks`, label: `${team} · risks` },
    doneWhen: "Each Blocked or Red item has an owner.",
    minutes: 10,
    sop: "Core rules",
  },
  {
    id: `${team.toLowerCase()}-dates`,
    title: "Client delivery dates against team load",
    when: "10 minutes",
    why: "Client dates drive the week.",
    view: { href: `/meeting?team=${team}#dates`, label: `${team} · dates` },
    doneWhen: "Dates that do not fit are flagged.",
    minutes: 10,
    sop: "Planning and resource management",
  },
  {
    id: `${team.toLowerCase()}-load`,
    title: "Load per person and suggested moves",
    when: "15 minutes",
    why: "Apply changes live in ClickUp.",
    view: { href: `/meeting?team=${team}#load`, label: `${team} · load` },
    clickup: "PMs apply assignee, date and estimate changes live. Copy every task link into the minutes.",
    doneWhen: "Overloads have a move or a decision.",
    minutes: 15,
    sop: "Planning and resource management",
  },
  {
    id: `${team.toLowerCase()}-tasks`,
    title: "Tasks to plan, confirm decisions and owners",
    when: "Last 5 minutes",
    why: "Leave with owners, not open questions.",
    view: { href: `/meeting?team=${team}#tasks`, label: `${team} · tasks` },
    doneWhen: "Every decision has an owner and a task link.",
    minutes: 5,
    sop: "Planning and resource management",
  },
];

export const MEETINGS: MeetingAgenda[] = [
  {
    id: "monday-dev",
    title: "Monday planning · Development",
    when: "Monday 10:00–10:45",
    chair: "Head PM",
    attendees: "Lead Developer, PMs",
    minutes: 45,
    role: ["pm", "head-pm", "lead"],
    items: mondayItems("Development"),
  },
  {
    id: "monday-design",
    title: "Monday planning · Design",
    when: "Monday 11:00–11:45",
    chair: "Head PM",
    attendees: "Lead Designer, PMs",
    minutes: 45,
    role: ["pm", "head-pm", "lead"],
    items: mondayItems("Design"),
  },
  {
    id: "delivery-review",
    title: "Monthly delivery review with leadership",
    when: "First week of the month · 60 minutes",
    chair: "Head PM",
    attendees: "Leadership, PMs",
    minutes: 60,
    role: ["head-pm", "leadership", "pm"],
    items: [
      {
        id: "dr-health",
        title: "Portfolio health and slip",
        when: "15 minutes",
        why: "See Amber and Red across the portfolio.",
        view: { href: "/projects", label: "Projects" },
        doneWhen: "Health and slip are reviewed.",
        minutes: 15,
      },
      {
        id: "dr-milestones",
        title: "Milestones done, late and next month",
        when: "10 minutes",
        why: "Client dates for the coming month.",
        // TODO intended: /milestones?range=month
        view: { href: "/risks?view=milestones", label: "Milestones" },
        doneWhen: "Late and next-month milestones are listed.",
        minutes: 10,
      },
      {
        id: "dr-capacity",
        title: "Capacity, unassigned hours, Rent Resources",
        when: "10 minutes",
        why: "Plan at 80% of capacity.",
        view: { href: "/planning", label: "Capacity" },
        doneWhen: "Capacity gaps have a decision.",
        minutes: 10,
      },
      {
        id: "dr-time",
        title: "Time and budget: hours and estimate accuracy",
        when: "15 minutes",
        why: "Hours by client and project, estimate accuracy.",
        view: { href: "/time?range=last-month", label: "Time last month" },
        doneWhen: "Budget and accuracy points are noted.",
        minutes: 15,
      },
      {
        id: "dr-decisions",
        title: "Decisions and escalations",
        when: "10 minutes",
        why: "Decide within 1 working day on escalations.",
        doneWhen: "Every open escalation has a decision or a date.",
        minutes: 10,
      },
    ],
  },
  {
    id: "estimate-review",
    title: "Estimate review with the Leads",
    when: "Monthly · 30 minutes",
    chair: "Head PM",
    attendees: "Leads",
    minutes: 30,
    role: ["head-pm", "lead"],
    items: [
      {
        id: "er-compare",
        title: "Estimate against tracked on finished tasks",
        when: "20 minutes",
        why: "Find systematic under or over estimating.",
        view: { href: "/time?view=estimate&range=last-month", label: "Estimate vs tracked" },
        doneWhen: "Patterns are named.",
        minutes: 20,
      },
      {
        id: "er-rules",
        title: "Agree corrections to estimating rules",
        when: "10 minutes",
        why: "Rules change only when Leads and Head PM agree.",
        doneWhen: "Corrections are written down.",
        minutes: 10,
      },
    ],
  },
  {
    id: "client-status",
    title: "Client status call",
    when: "Per project, as agreed",
    chair: "PM",
    attendees: "Client, PM",
    minutes: 30,
    role: ["pm"],
    items: [
      {
        id: "cs-status",
        title: "Project status (client view, no rates)",
        when: "15 minutes",
        why: "Share progress without internal rates.",
        view: { href: "/projects", label: "Projects" },
        doneWhen: "Status is clear to the client.",
        minutes: 15,
      },
      {
        id: "cs-timeline",
        title: "Timeline and next milestones",
        when: "15 minutes",
        why: "Confirm client delivery dates.",
        // TODO intended: /projects/[key]/timeline
        view: { href: "/risks?view=milestones", label: "Milestones" },
        doneWhen: "Next dates are agreed.",
        minutes: 15,
      },
    ],
  },
  {
    id: "friday-checkin",
    title: "Friday check-in (rollout weeks 1–4)",
    when: "Friday · 15 minutes per team",
    chair: "Head PM",
    attendees: "Team",
    minutes: 15,
    role: ["head-pm", "lead", "pm"],
    items: [
      {
        id: "fc-hard",
        title: "What was hard this week",
        when: "5 minutes",
        why: "Catch friction early in rollout.",
        doneWhen: "Hard points are listed.",
        minutes: 5,
      },
      {
        id: "fc-questions",
        title: "Open questions",
        when: "5 minutes",
        why: "Unanswered questions become FAQ entries.",
        doneWhen: "Questions are listed.",
        minutes: 5,
      },
      {
        id: "fc-faq",
        title: "Add answers to the FAQ",
        when: "5 minutes",
        why: "The next person should not ask the same thing.",
        doneWhen: "Answers are written into the FAQ.",
        minutes: 5,
      },
    ],
  },
];

export const ONBOARDING_PM: OnboardingDay[] = [
  {
    day: 1,
    title: "Day 1 · Orient",
    steps: [
      {
        id: "ob-pm-1a",
        title: "Read your role guide in the onboarding pack",
        when: "Day 1",
        why: "Know what the PM role owns.",
        view: { href: LINKS.onboardingPack, label: "Onboarding pack" },
        doneWhen: "You have read the PM role guide.",
      },
      {
        id: "ob-pm-1b",
        title: "Set your role and name in the Playbook",
        when: "Day 1",
        why: "Today's steps use your role.",
        view: { href: "/playbook", label: "Playbook" },
        doneWhen: "Role and name are saved.",
      },
      {
        id: "ob-pm-1c",
        title: "Tour the dashboard with the help panels",
        when: "Day 1",
        why: "Each page explains which playbook steps use it.",
        view: { href: "/", label: "Overview" },
        doneWhen: "You opened help on Overview, Projects, Time and Quality.",
      },
      {
        id: "ob-pm-1d",
        title: "Confirm ClickUp, SharePoint and the dashboard open",
        when: "Day 1",
        why: "You need all three tools every day.",
        doneWhen: "You can open ClickUp, SharePoint and this dashboard.",
      },
    ],
  },
  {
    day: 2,
    title: "Day 2 · Shadow",
    steps: [
      {
        id: "ob-pm-2a",
        title: "Shadow the Head PM's daily 09:00 check",
        when: "Day 2",
        why: "See how Blocked and Amber/Red are handled.",
        view: { href: "/playbook?tab=today&role=head-pm", label: "Head PM Today" },
        doneWhen: "You sat through the 09:00 check.",
      },
      {
        id: "ob-pm-2b",
        title: "Do the PM daily routine on one project with the Head PM",
        when: "Day 2",
        why: "Practise with a guide.",
        view: { href: "/playbook?tab=today", label: "PM Today" },
        doneWhen: "One project's daily steps are done with the Head PM.",
      },
    ],
  },
  {
    day: 3,
    title: "Day 3 · Qualify and status",
    steps: [
      {
        id: "ob-pm-3a",
        title: "Qualify real Unqualified items",
        when: "Day 3",
        why: "This is the core daily habit.",
        view: { href: "/quality?check=unqualified", label: "Unqualified" },
        clickup: "Move items to the right list with owner, dates and estimate.",
        doneWhen: "You qualified real items; Head PM reviewed.",
        countKey: "unqualified",
      },
      {
        id: "ob-pm-3b",
        title: "Post one weekly status on an Overview task",
        when: "Day 3",
        why: "Health and RAGs live on the Overview.",
        view: { href: "/projects", label: "Projects" },
        clickup: "Write Health, five RAGs and two lines. Head PM reviews.",
        doneWhen: "One Overview status is posted and reviewed.",
      },
    ],
  },
  {
    day: 4,
    title: "Day 4 · Monday prep",
    steps: [
      {
        id: "ob-pm-4a",
        title: "Enter a Lead's proposal as a draft plan",
        when: "Day 4",
        why: "Monday sessions need a draft in ClickUp.",
        view: { href: "/meeting", label: "Meeting" },
        doneWhen: "One Lead proposal is entered.",
      },
      {
        id: "ob-pm-4b",
        title: "Walk the meeting mode agenda on demo data",
        when: "Day 4",
        why: "Learn the timers and the minutes draft.",
        view: { href: "/playbook/meeting/monday-dev", label: "Meeting mode" },
        doneWhen: "You walked the full agenda once.",
      },
    ],
  },
  {
    day: 5,
    title: "Day 5 · Friday and sign-off",
    steps: [
      {
        id: "ob-pm-5a",
        title: "Run the Friday routine",
        when: "Day 5",
        why: "Timesheets and Lead proposals close the week.",
        view: { href: "/playbook?tab=week", label: "This week" },
        doneWhen: "Friday steps are done.",
      },
      {
        id: "ob-pm-5b",
        title: "Read the SOP sections",
        when: "Day 5",
        why: "Core rules, planning, and PM procedures.",
        view: { href: LINKS.sop, label: "SOP" },
        doneWhen: "You read Core rules, Planning and resource management, PM procedures.",
      },
      {
        id: "ob-pm-5c",
        title: "Tick your sign-off",
        when: "Day 5",
        why: "Confirms you can run the PM process from the dashboard.",
        doneWhen: "Sign-off is ticked with the Head PM.",
      },
    ],
  },
];

export const ONBOARDING_HEAD_PM: OnboardingDay[] = [
  ...ONBOARDING_PM.map((d) => ({ ...d, title: d.title.replace("Day", "Head PM path · Day") })),
  {
    day: 6,
    title: "Head PM · Chair a planning session",
    steps: [
      {
        id: "ob-hpm-6a",
        title: "Chair one planning session with the outgoing Head PM",
        when: "After the PM path",
        why: "Learn the chair role live.",
        view: { href: "/playbook/meeting/monday-dev", label: "Meeting mode" },
        doneWhen: "You chaired one session with the outgoing Head PM present.",
      },
    ],
  },
  {
    day: 7,
    title: "Head PM · Monday checks and minutes",
    steps: [
      {
        id: "ob-hpm-7a",
        title: "Run the Monday data quality and timesheet checks",
        when: "A Monday",
        why: "These set the week.",
        view: { href: "/quality", label: "Data quality" },
        doneWhen: "Both checks are done and owners assigned.",
      },
      {
        id: "ob-hpm-7b",
        title: "Publish minutes",
        when: "Same Monday by 13:00",
        why: "Minutes without task links do not count.",
        view: { href: "/playbook/meeting/monday-dev", label: "Minutes draft" },
        doneWhen: "Minutes are in SharePoint and linked.",
      },
    ],
  },
  {
    day: 8,
    title: "Head PM · Delivery review prep",
    steps: [
      {
        id: "ob-hpm-8a",
        title: "Prepare the monthly delivery review from the dashboard",
        when: "Before the review",
        why: "Leadership should see live numbers, not slides alone.",
        view: { href: "/playbook/meeting/delivery-review", label: "Delivery review" },
        doneWhen: "Agenda walked with live views open.",
      },
    ],
  },
];
