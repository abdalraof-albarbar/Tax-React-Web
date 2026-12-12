import type { ApiRecord } from "./api";
import { formatReportLocation } from "./reportLocation";
import { recordLabel } from "./resources";
import type { ColumnDefinition } from "./resources";

const roles: Record<string, string> = { admin: "أدمن", supervisor: "مشرف", inspector: "مفتش" };
const relations: Record<string, string> = {
  user_id: "user", region_id: "region", supervisor_no: "supervisor", tax_number: "business",
  employee_no: "employee", visit_id: "visit", report_id: "report",
};

export function displayValue(row: ApiRecord, column: ColumnDefinition) {
  const value = row[column.name];
  if (column.kind === "location") return formatReportLocation(value) || formatReportLocation(row);
  if (value === null || value === undefined || value === "") return "";
  const text = String(value);
  if (column.kind === "boolean") return value === true || value === 1 || text === "true" || text === "1" ? "نعم" : "لا";
  if (column.kind === "role") return roles[text] ?? text;
  if (column.kind === "date") return text.slice(0, 10);
  if (column.kind === "datetime") {
    if (/(?:Z|[+-]\d\d:\d\d)$/.test(text)) {
      const date = new Date(text);
      if (!Number.isNaN(date.getTime())) return date.toLocaleString("ar-LY", { timeZone: "Africa/Tripoli" });
    }
    return text.replace("T", " ");
  }
  const related = row[relations[column.name]];
  if (column.reference && related && typeof related === "object" && !Array.isArray(related)) {
    return recordLabel(column.reference, related as ApiRecord);
  }
  return text;
}
