import { useEffect, useState } from "react";
import type { ApiRecord, ApiRequest } from "../api";
import { getResource, readAllPages } from "../resourceApi";
import { recordId } from "../resources";

// Laravel sends the start point only in the answer for one visit, so each visit on the map costs a request.
// The limit keeps the page far from 60 requests a minute: problems/023 in Tax-backend.
export const startedVisitsLimit = 20;

type StartedVisits = { visits: ApiRecord[]; total: number };
type Loaded = { request: ApiRequest; attempt: number } & ({ data: StartedVisits } | { error: string });

async function loadStartedVisits(request: ApiRequest, signal: AbortSignal): Promise<StartedVisits> {
  const { rows } = await readAllPages(request, "visits", signal);
  const started = rows.filter((visit) => visit.started_at);
  started.sort((first, second) => String(second.started_at).localeCompare(String(first.started_at)));

  const latest = started.slice(0, startedVisitsLimit);
  const visits = await Promise.all(latest.map((visit) => getResource(request, "visits", recordId("visits", visit), signal)));
  return { visits, total: started.length };
}

// The latest visits that an inspector started, newest first, each with its start point and its business.
export function useStartedVisits(request: ApiRequest) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadStartedVisits(request, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setLoaded({ request, attempt, data }); },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({ request, attempt, error: error instanceof Error ? error.message : "تعذّر تحميل الزيارات." });
      },
    );
    return () => controller.abort();
  }, [request, attempt]);

  const current = loaded?.request === request && loaded.attempt === attempt ? loaded : null;
  return {
    data: current && "data" in current ? current.data : undefined,
    error: current && "error" in current ? current.error : undefined,
    reload: () => setAttempt((previous) => previous + 1),
  };
}
