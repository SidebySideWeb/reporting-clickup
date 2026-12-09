"use client";

import Link from "next/link";
import type { Cadence, Step } from "@/config/playbook";
import { LINKS } from "@/config/playbook";
import type { PlaybookCounts } from "@/lib/metrics";
import { useProgress } from "./ProgressContext";

export function StepCard({
  step,
  cadence,
  counts,
}: {
  step: Step;
  cadence: Cadence;
  counts?: PlaybookCounts;
}) {
  const { done, toggle } = useProgress();
  const checked = done(step.id, cadence);
  const live = step.countKey ? counts?.[step.countKey] : undefined;
  const clear = live && live.count === 0;

  return (
    <article className={`pb-step ${checked ? "pb-done" : ""}`}>
      <label className="pb-check">
        <input
          type="checkbox"
          checked={checked}
          onChange={() => toggle(step.id, cadence)}
          aria-label={`Mark done: ${step.title}`}
        />
        <span>
          <strong>{step.title}</strong>
          <span className="small"> · {step.when}</span>
        </span>
      </label>
      <p className="muted">{step.why}</p>
      {live ? (
        <p className={live.count ? "flag" : "ok"}>
          {live.count === 0 ? "Nothing waiting" : `${live.label}: ${live.count}`}
          {clear && !checked ? (
            <>
              {" "}
              <button type="button" className="pb-linkish" onClick={() => toggle(step.id, cadence)}>
                Tick as done
              </button>
            </>
          ) : null}
        </p>
      ) : null}
      <div className="pb-actions">
        {step.view ? (
          <Link className="pb-btn" href={step.view.href}>
            Open view · {step.view.label}
          </Link>
        ) : null}
      </div>
      {step.clickup ? (
        <p className="small">
          <strong>In ClickUp:</strong> {step.clickup}
        </p>
      ) : null}
      <p className="small">
        <strong>Done when:</strong> {step.doneWhen}
        {step.sop ? (
          <>
            {" "}
            · SOP: <a href={LINKS.sop}>{step.sop}</a>
          </>
        ) : null}
        {step.minutes ? <> · {step.minutes} min</> : null}
      </p>
    </article>
  );
}
