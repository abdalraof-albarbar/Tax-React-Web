import { useEffect, useState } from "react";
import type { ApiRecord, ApiRequest } from "../api";
import { readAllPages } from "../resourceApi";
import type { ResourceName } from "../resources";

type AllRecords = { rows: ApiRecord[]; total: number };
type Loaded = { request: ApiRequest; attempt: number } & ({ data: AllRecords } | { error: string });

// Reads every page of a list, for the maps and the statistics.
// When rows.length is less than total, the list was too long to read whole and the page must say so.
export function useAllRecords(request: ApiRequest, resource: ResourceName) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    readAllPages(request, resource, controller.signal).then(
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
