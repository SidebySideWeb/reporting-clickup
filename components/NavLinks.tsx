"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const GROUPS: { title: string; items: { href: string; label: string }[] }[] = [
  {
    title: "Start here",
    items: [{ href: "/playbook", label: "Playbook" }],
  },
  {
    title: "Plan",
    items: [
      { href: "/", label: "Overview" },
      { href: "/projects", label: "Projects" },
      { href: "/meeting", label: "Planning meeting" },
      { href: "/planning", label: "Capacity & workload" },
      { href: "/planner", label: "New project planner" },
    ],
  },
  {
    title: "Track",
    items: [
      { href: "/tasks", label: "Task progress" },
      { href: "/milestones", label: "Milestones" },
      { href: "/timesheets", label: "Timesheets" },
      { href: "/time", label: "Time report" },
    ],
  },
  {
    title: "Report",
    items: [
      { href: "/projects", label: "Project register" },
      { href: "/clients", label: "Client reports" },
      { href: "/risks", label: "Risks" },
      { href: "/quality", label: "Data quality" },
      { href: "/reports", label: "Report catalogue" },
    ],
  },
];

export default function NavLinks() {
  const path = usePathname();
  return (
    <nav className="nav" aria-label="Main">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <div className="nav-group">{g.title}</div>
          {g.items.map((i) => (
            <Link
              key={g.title + i.href + i.label}
              href={i.href}
              aria-current={(i.href === "/" ? path === "/" : path === i.href || (i.href !== "/" && path.startsWith(i.href) && i.label !== "Project register")) ? "page" : undefined}
            >
              {i.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
