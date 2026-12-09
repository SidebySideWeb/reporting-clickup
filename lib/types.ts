export type Member = { id: number; name: string; email: string };

export type Task = {
  id: string;
  name: string;
  url: string;
  status: string;
  statusType: string; // ClickUp status.type: open | custom | done | closed | unstarted
  done: boolean; // true only for Done/Closed — Ready for QA is open
  closed: boolean;
  blocked: boolean;
  readyQa: boolean;
  assignees: { id: number; name: string }[];
  start: string | null; // YYYY-MM-DD
  due: string | null;
  estimateH: number;
  spentH: number;
  created: string;
  updated: string;
  parent: string | null;
  typeName: string; // "Task" | "Milestone" | "Overview" | "Project" | "Risk" | "Phase" | ...
  tags: string[];
  listId: string;
  projectKey: string;
  listName: string;
  folderId: string | null;
  folderName: string | null;
  spaceId: string;
  team: string | null;
  client: string | null;
  projectType: string | null;
  qa: boolean | null;
  blockedReason: string | null;
  clientDelivery: string | null;
  dependencies: string[]; // task ids this is blocked by
  statusUpdate: string | null; // latest STATUS UPDATE comment body
  checklistIncomplete: number; // unticked checklist items when known
  fields: Record<string, string | number | boolean | null>;
};

export type Entry = {
  id: string;
  userId: number;
  userName: string;
  taskId: string | null;
  taskName: string;
  hours: number;
  billable: boolean;
  date: string; // YYYY-MM-DD
  listId: string | null;
  listName: string | null;
  folderName: string | null;
  spaceId: string | null;
  tags: string[];
};

export type TimeCategory =
  | "Delivery"
  | "Support"
  | "Estimating"
  | "Presales"
  | "Project management"
  | "Rent Resources"
  | "Internal"
  | "Unclassified";

export type RawData = {
  members: Member[];
  tasks: Task[];
  entries: Entry[];
  fetchedAt: number;
  demo: boolean;
  stale: boolean;
  warning: string | null;
  fieldsSeen: string[];
  fieldsMissing: string[];
};
