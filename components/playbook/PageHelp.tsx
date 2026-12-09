"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ROLE_LABEL, type Role } from "@/config/playbook";
import { COOKIE_ROLE, stepsPointingTo } from "@/lib/playbook";
import { getCookie } from "./storage";

export default function PageHelp() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<Role | undefined>();

  useEffect(() => {
    const r = getCookie(COOKIE_ROLE) as Role;
    if (r) setRole(r);
  }, [open]);

  const steps = useMemo(() => stepsPointingTo(path, role), [path, role]);

  if (path.startsWith("/playbook") || path.startsWith("/login")) return null;

  return (
    <>
      <button type="button" className="pb-help-btn" onClick={() => setOpen(true)}>
        How to use this page
      </button>
      {open ? (
        <div className="pb-help-scrim" role="presentation" onClick={() => setOpen(false)}>
          <aside
            className="pb-help-panel"
            role="dialog"
            aria-label="How to use this page"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-head">
              <h2>How to use this page</h2>
              <button type="button" className="pb-linkish" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <p className="muted">
              Playbook steps that open this view
              {role ? ` for ${ROLE_LABEL[role]}` : ""}.
            </p>
            {!steps.length ? (
              <p className="small">No playbook step points here for the current role. Open the Playbook to pick a role.</p>
            ) : (
              <ul className="pb-help-list">
                {steps.map(({ routineTitle, step }) => (
                  <li key={step.id}>
                    <strong>{step.title}</strong>
                    <div className="small">{routineTitle}</div>
                    <div className="muted">{step.why}</div>
                    <div className="small">Done when: {step.doneWhen}</div>
                  </li>
                ))}
              </ul>
            )}
            <p>
              <Link href="/playbook">Open Playbook</Link>
            </p>
          </aside>
        </div>
      ) : null}
    </>
  );
}
