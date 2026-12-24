import { useMemo } from "react";
import type { ApiRecord, ApiRequest } from "../api";
import { businessStateLabel } from "../businessState";
import type { MapPin } from "../map/pinLayers";
import { parseReportLocation } from "../reportLocation";
import { recordId, recordLabel } from "../resources";
import { useAllRecords } from "./useAllRecords";

export type BusinessPin = MapPin & { row: ApiRecord };

function toPin(row: ApiRecord): BusinessPin | null {
  const point = parseReportLocation(row.location) ?? parseReportLocation(row);
  if (!point) return null;
  return {
    id: recordId("businesses", row),
    name: recordLabel("businesses", row),
    status: businessStateLabel(row.is_active),
    point,
    row,
  };
}

// Registered companies that have a location, ready to draw on the map.
export function useBusinessPins(request: ApiRequest) {
  const { data, error, reload } = useAllRecords(request, "businesses");
  const rows = data?.rows;
  const pins = useMemo(() => (rows ?? []).map(toPin).filter((pin) => pin !== null), [rows]);
  return { pins, read: rows?.length ?? 0, total: data?.total, error, reload };
}
