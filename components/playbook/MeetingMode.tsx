"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { MeetingAgenda } from "@/config/playbook";
import { today } from "@/lib/dates";
import { readJson, writeJson } from "./storage";

function notesKey(meetingId: string) {
  return `playbook:meeting-notes:${meetingId}`;
}

export default function MeetingMode({
  meeting,
  team,
  attendeesDefault,
}: {
  meeting: MeetingAgenda;
  team?: string;
  attendeesDefault?: string;
}) {
  const [index, setIndex] = useState(0);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [attendees, setAttendees] = useState(attendeesDefault || meeting.attendees);
  const [decisions, setDecisions] = useState("");
  const [changes, setChanges] = useState("");
  const [actions, setActions] = useState("");
  const [left, setLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const item = meeting.items[index];
  const last = index >= meeting.items.length;

  useEffect(() => {
    setNotes(readJson(notesKey(meeting.id), {}));
  }, [meeting.id]);

  useEffect(() => {
    if (!item || last) {
      setRunning(false);
      return;
    }
    setLeft((item.minutes ?? 5) * 60);
    setRunning(true);
  }, [index, item, last]);

  useEffect(() => {
    if (!running || last) return;
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [running, last]);

  const go = useCallback(
    (dir: -1 | 1) => {
      setIndex((i) => Math.min(meeting.items.length, Math.max(0, i + dir)));
    },
    [meeting.items.length],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        go(1);
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        go(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  function saveNote(id: string, text: string) {
    const next = { ...notes, [id]: text };
    setNotes(next);
    writeJson(notesKey(meeting.id), next);
  }

  const minutesText = useMemo(() => {
    const lines = [
      `ANDKO planning minutes`,
      `Date: ${today()}`,
      `Meeting: ${meeting.title}`,
      team ? `Team: ${team}` : "",
      `Attendees: ${attendees}`,
      "",
      "Agenda notes:",
      ...meeting.items.map((it) => `- ${it.title}\n  ${(notes[it.id] || "").trim() || "(none)"}`),
      "",
      "Decisions:",
      decisions.trim() || "(none)",
      "",
      "Changes (every change needs its ClickUp task link):",
      changes.trim() || "(none)",
      "",
      "Open actions (owner · date):",
      actions.trim() || "(none)",
      "",
      "SharePoint: 06 PM TEAM › Planning minutes",
    ].filter(Boolean);
    return lines.join("\n");
  }, [meeting, team, attendees, notes, decisions, changes, actions]);

  async function copyMinutes() {
    try {
      await navigator.clipboard.writeText(minutesText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  if (last) {
    return (
      <div className="pb-meeting">
        <div className="page-head">
          <div>
            <h1>Minutes draft</h1>
            <p className="muted">{meeting.title} · ready to paste into SharePoint</p>
          </div>
          <button type="button" className="pb-btn" onClick={copyMinutes}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <div className="card field-row" style={{ gridTemplateColumns: "1fr" }}>
          <div>
            <label htmlFor="att">Attendees</label>
            <input id="att" value={attendees} onChange={(e) => setAttendees(e.target.value)} />
          </div>
          <div>
            <label htmlFor="dec">Decisions</label>
            <textarea id="dec" rows={3} value={decisions} onChange={(e) => setDecisions(e.target.value)} />
          </div>
          <div>
            <label htmlFor="chg">Changes with task links</label>
            <textarea id="chg" rows={4} value={changes} onChange={(e) => setChanges(e.target.value)} placeholder={"Task name — https://app.clickup.com/t/…"} />
          </div>
          <div>
            <label htmlFor="act">Open actions (owner · date)</label>
            <textarea id="act" rows={3} value={actions} onChange={(e) => setActions(e.target.value)} />
          </div>
        </div>
        <pre className="card pb-minutes">{minutesText}</pre>
        <div className="pb-actions">
          <button type="button" className="pb-btn" onClick={() => setIndex(meeting.items.length - 1)}>
            Back
          </button>
          <Link className="pb-btn" href="/playbook?tab=meetings">
            Exit
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-meeting">
      <div className="page-head">
        <div>
          <h1>{meeting.title}</h1>
          <p className="muted">
            {meeting.when} · item {index + 1} of {meeting.items.length} · arrows for Next/Back
          </p>
        </div>
        <div className={`pb-timer ${left === 0 ? "flag" : ""}`} aria-live="polite">
          {mm}:{ss}
          <button type="button" className="pb-linkish" onClick={() => setRunning((r) => !r)}>
            {running ? "Pause" : "Resume"}
          </button>
        </div>
      </div>

      <div className="card">
        <h2>{item.title}</h2>
        <p className="muted">{item.why}</p>
        <p className="small">
          <strong>Done when:</strong> {item.doneWhen}
          {item.minutes ? ` · ${item.minutes} min` : ""}
        </p>
        {item.view ? (
          <p>
            <a className="pb-btn" href={item.view.href} target="_blank" rel="noreferrer">
              Open view · {item.view.label}
            </a>
          </p>
        ) : null}
        {item.clickup ? (
          <p className="small">
            <strong>In ClickUp:</strong> {item.clickup}
          </p>
        ) : null}
        <label htmlFor="note">Notes for this item</label>
        <textarea
          id="note"
          rows={5}
          value={notes[item.id] || ""}
          onChange={(e) => saveNote(item.id, e.target.value)}
          placeholder="Decisions, names, task links…"
        />
      </div>

      <div className="pb-actions">
        <button type="button" className="pb-btn" disabled={index === 0} onClick={() => go(-1)}>
          Back
        </button>
        <button type="button" className="pb-btn primary-ish" onClick={() => go(1)}>
          {index === meeting.items.length - 1 ? "Finish · minutes" : "Next"}
        </button>
      </div>
    </div>
  );
}
