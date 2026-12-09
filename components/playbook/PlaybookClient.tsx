"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { GLOSSARY, LINKS, ROLE_LABEL, type Role } from "@/config/playbook";
import type { PlaybookCounts } from "@/lib/metrics";
import {
  COOKIE_NAME,
  COOKIE_PERSON,
  COOKIE_ROLE,
  meetingsForRole,
  onboardingFor,
  stepsForTab,
  type PlaybookTab,
} from "@/lib/playbook";
import { ProgressProvider } from "./ProgressContext";
import { StepCard } from "./StepCard";
import { getCookie, setCookie } from "./storage";

const TABS: { id: PlaybookTab; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "meetings", label: "Meetings" },
  { id: "new", label: "New here" },
];

const ROLES: Role[] = ["pm", "head-pm", "lead", "qa", "leadership"];

type Person = { id: string; name: string; team: string };

export default function PlaybookClient({
  people,
  counts,
  initialRole,
  initialPerson,
  initialName,
  initialTab,
  kvEnabled,
}: {
  people: Person[];
  counts: PlaybookCounts;
  initialRole: Role;
  initialPerson: string;
  initialName: string;
  initialTab: PlaybookTab;
  kvEnabled: boolean;
}) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(initialRole);
  const [person, setPerson] = useState(initialPerson);
  const [name, setName] = useState(initialName);
  const [tab, setTab] = useState<PlaybookTab>(initialTab);

  useEffect(() => {
    const r = (getCookie(COOKIE_ROLE) as Role) || initialRole;
    const p = getCookie(COOKIE_PERSON) || initialPerson;
    const n = getCookie(COOKIE_NAME) || initialName;
    if (ROLES.includes(r)) setRole(r);
    if (p) setPerson(p);
    if (n) setName(n);
  }, [initialRole, initialPerson, initialName]);

  function savePrefs(nextRole: Role, nextPerson: string, nextName: string) {
    setRole(nextRole);
    setPerson(nextPerson);
    setName(nextName);
    setCookie(COOKIE_ROLE, nextRole);
    setCookie(COOKIE_PERSON, nextPerson);
    setCookie(COOKIE_NAME, nextName);
  }

  const groups = useMemo(() => stepsForTab(role, tab), [role, tab]);
  const meetings = useMemo(() => meetingsForRole(role), [role]);
  const onboard = useMemo(() => onboardingFor(role), [role]);

  return (
    <ProgressProvider person={person || name || "anon"}>
      <div className="page-head">
        <div>
          <h1>Playbook</h1>
          <p className="muted">What to do today, this week and in each meeting. SOP v4 walkthroughs by role.</p>
        </div>
        {kvEnabled && role === "head-pm" ? (
          <Link className="pb-btn" href="/playbook/team">
            Team progress
          </Link>
        ) : null}
      </div>

      <div className="card pb-prefs">
        <div className="field-row" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div>
            <label htmlFor="pb-role">Your role</label>
            <select
              id="pb-role"
              value={role}
              onChange={(e) => savePrefs(e.target.value as Role, person, name)}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pb-person">Your name</label>
            <select
              id="pb-person"
              value={person}
              onChange={(e) => {
                const id = e.target.value;
                const p = people.find((x) => x.id === id);
                savePrefs(role, id, p?.name || "");
              }}
            >
              <option value="">Select…</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.team ? ` · ${p.team}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>
        {!person ? <p className="small">Pick your name so progress is saved for you.</p> : null}
      </div>

      <nav className="seg pb-tabs" aria-label="Playbook tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={tab === t.id ? "true" : undefined}
            onClick={() => {
              setTab(t.id);
              router.replace(`/playbook?tab=${t.id}`, { scroll: false });
            }}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {tab === "meetings" ? (
        <div className="grid" style={{ gap: 12 }}>
          {meetings.map((m) => (
            <div className="card" key={m.id}>
              <div className="card-head">
                <h2>{m.title}</h2>
                <span className="small">{m.when}</span>
              </div>
              <p className="muted">
                Chair: {m.chair}. Attendees: {m.attendees}. {m.minutes} minutes.
              </p>
              <Link className="pb-btn" href={`/playbook/meeting/${m.id}`}>
                Start meeting mode
              </Link>
            </div>
          ))}
          {!meetings.length ? <p className="muted">No meetings for this role.</p> : null}
        </div>
      ) : null}

      {tab === "new" ? (
        <div className="grid" style={{ gap: 16 }}>
          <div className="card">
            <p className="muted">
              Path for a new {ROLE_LABEL[role]}. Links:{" "}
              <a href={LINKS.onboardingPack}>onboarding pack</a>, <a href={LINKS.trainingDeck}>training deck</a>,{" "}
              <a href={LINKS.sop}>SOP</a>.
            </p>
          </div>
          {onboard.map((d) => (
            <section key={d.day} className="card">
              <h2>{d.title}</h2>
              <div className="pb-steps">
                {d.steps.map((s) => (
                  <StepCard key={s.id} step={s} cadence="daily" counts={counts} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {tab !== "meetings" && tab !== "new" ? (
        <div className="grid" style={{ gap: 16 }}>
          {!groups.length ? <p className="muted">Nothing scheduled for this tab.</p> : null}
          {groups.map(({ routine, steps }) => (
            <section key={routine.id} className="card">
              <h2>{routine.title}</h2>
              <div className="pb-steps">
                {steps.map((s) => (
                  <StepCard key={s.id} step={s} cadence={routine.cadence} counts={counts} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      <section className="card block" id="glossary">
        <h2>Glossary</h2>
        <dl className="pb-glossary">
          {GLOSSARY.map((g) => (
            <div key={g.term}>
              <dt>{g.term}</dt>
              <dd>{g.meaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </ProgressProvider>
  );
}
