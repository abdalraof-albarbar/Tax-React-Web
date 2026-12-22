import { useEffect, useState } from "react";
import type { ApiRecord, ApiRequest } from "../api";
import { listResource } from "../resourceApi";
import type { ResourceName } from "../resources";

type AllRecords = { rows: ApiRecord[]; total: number };
type Loaded = { request: ApiRequest; attempt: number } & ({ data: AllRecords } | { error: string });

const maxPages = 50;

async function loadAll(request: ApiRequest, resource: ResourceName, signal: AbortSignal): Promise<AllRecords> {
  const rows: ApiRecord[] = [];
  let total = 0;
  for (let page = 1; page <= maxPages; page++) {
    const result = await listResource(request, resource, page, signal);
    rows.push(...result.rows);
    total = result.total;
    if (page >= result.lastPage) break;
  }
  return { rows, total };
}

// Reads every page of a list, for the maps and the statistics.
// When rows.length is less than total, the list was longer than maxPages and the page must say so.
export function useAllRecords(request: ApiRequest, resource: ResourceName) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadAll(request, resource, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setLoaded({ request, attempt, data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({ request, attempt, error: error instanceof Error ? error.message : "تعذّر تحميل السجلات." });
      },
    );
    return () => controller.abort();
  }, [request, resource, attempt]);

  const current = loaded?.request === request ? loaded : null;
  return {
    data: current && "data" in current ? current.data : undefined,
    error: current && "error" in current && current.attempt === attempt ? current.error : undefined,
    reload: () => setAttempt((previous) => previous + 1),
  };
}
