"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Cadence } from "@/config/playbook";
import { periodKey } from "@/lib/playbook";
import { readJson, writeJson } from "./storage";

type MapT = Record<string, boolean>;
type Ctx = {
  person: string;
  done: (stepId: string, cadence: Cadence) => boolean;
  toggle: (stepId: string, cadence: Cadence) => void;
  setMany: (cadence: Cadence, ids: string[], value: boolean) => void;
};

const ProgressCtx = createContext<Ctx | null>(null);

function storeKey(person: string, period: string) {
  return `playbook:progress:${person || "anon"}:${period}`;
}

async function syncKv(person: string, period: string, map: MapT) {
  if (!person) return;
  try {
    await fetch("/api/playbook/progress", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ person, period, steps: map }),
    });
  } catch {
    /* offline / no KV */
  }
}

export function ProgressProvider({ person, children }: { person: string; children: ReactNode }) {
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    reload();
  }, [person, reload]);

  const api = useMemo<Ctx>(() => {
    void tick;
    return {
      person,
      done(stepId, cadence) {
        const period = periodKey(cadence);
        const map = readJson<MapT>(storeKey(person, period), {});
        return Boolean(map[stepId]);
      },
      toggle(stepId, cadence) {
        const period = periodKey(cadence);
        const key = storeKey(person, period);
        const map = readJson<MapT>(key, {});
        map[stepId] = !map[stepId];
        writeJson(key, map);
        void syncKv(person, period, map);
        reload();
      },
      setMany(cadence, ids, value) {
        const period = periodKey(cadence);
        const key = storeKey(person, period);
        const map = readJson<MapT>(key, {});
        for (const id of ids) map[id] = value;
        writeJson(key, map);
        void syncKv(person, period, map);
        reload();
      },
    };
  }, [person, tick, reload]);

  return <ProgressCtx.Provider value={api}>{children}</ProgressCtx.Provider>;
}

export function useProgress() {
  const ctx = useContext(ProgressCtx);
  if (!ctx) throw new Error("useProgress outside provider");
  return ctx;
}
