import { useEffect, useState } from "react";
import type { ApiRecord, ApiRequest } from "../api";
import { parseReportLocation } from "../reportLocation";
import type { ReportLocation } from "../reportLocation";
import { listResource } from "../resourceApi";
import { recordId, recordLabel } from "../resources";

export type BusinessPin = { id: string; name: string; point: ReportLocation; row: ApiRecord };
type Pins = { pins: BusinessPin[]; read: number; total: number };
type Loaded = { request: ApiRequest; attempt: number } & ({ data: Pins } | { error: string });

const maxPages = 50;

async function loadPins(request: ApiRequest, signal: AbortSignal): Promise<Pins> {
  const rows: ApiRecord[] = [];
  let total = 0;
  for (let page = 1; page <= maxPages; page++) {
    const result = await listResource(request, "businesses", page, signal);
    rows.push(...result.rows);
    total = result.total;
    if (page >= result.lastPage) break;
  }
  const pins = rows.flatMap((row) => {
    const point = parseReportLocation(row.location) ?? parseReportLocation(row);
    return point ? [{ id: recordId("businesses", row), name: recordLabel("businesses", row), point, row }] : [];
  });
  return { pins, read: rows.length, total };
}

// Registered companies that have a location, ready to draw on the map.
export function useBusinessPins(request: ApiRequest) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadPins(request, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setLoaded({ request, attempt, data }); },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({ request, attempt, error: error instanceof Error ? error.message : "تعذّر تحميل الشركات." });
      },
    );
    return () => controller.abort();
  }, [request, attempt]);

  const current = loaded?.request === request ? loaded : null;
  return {
    data: current && "data" in current ? current.data : undefined,
    error: current && "error" in current && current.attempt === attempt ? current.error : undefined,
    reload: () => setAttempt((previous) => previous + 1),
  };
}
