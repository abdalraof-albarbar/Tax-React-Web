import type { ApiRecord } from "./api";
import { formatReportLocation } from "./reportLocation";
import { recordLabel } from "./resources";
import type { ColumnDefinition } from "./resources";
import { visitStatusLabel } from "./visitStatus";

const roles: Record<string, string> = { admin: "أدمن", supervisor: "مشرف", inspector: "مفتش" };
// The relation in the Laravel answer that belongs to each id column.
export const relations: Record<string, string> = {
  user_id: "user", region_id: "region", supervisor_no: "supervisor", tax_number: "business",
  employee_no: "employee", visit_id: "visit", report_id: "report", activity_type_id: "activity_type",
};

export function displayValue(row: ApiRecord, column: ColumnDefinition) {
  const value = row[column.name];
  if (column.kind === "location") return formatReportLocation(value) || formatReportLocation(row);
  if (column.reference) {
    const related = row[relations[column.name]];
    if (related && typeof related === "object" && !Array.isArray(related)) {
      return recordLabel(column.reference, related as ApiRecord);
    }
    if (column.reference === "activity-types") {
      const legacyName = typeof related === "string" && related.trim() ? related : row.type;
      if (typeof legacyName === "string" && legacyName.trim()) return legacyName;
    }
  }
  if (value === null || value === undefined || value === "") return "";
  const text = String(value);
  if (column.kind === "visit-status") return visitStatusLabel(text);
  if (column.kind === "boolean") {
    const { yes, no } = column.booleanLabels ?? { yes: "نعم", no: "لا" };
    return value === true || value === 1 || text === "true" || text === "1" ? yes : no;
  }
  if (column.kind === "role") return roles[text] ?? text;
  if (column.kind === "date") return text.slice(0, 10);
  if (column.kind === "datetime") {
    if (/(?:Z|[+-]\d\d:\d\d)$/.test(text)) {
      const date = new Date(text);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString("ar-LY", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Tripoli" });
    }
    // Without seconds: 2026-12-10 10:30
    return text.replace("T", " ").slice(0, 16);
  }
  return text;
}
