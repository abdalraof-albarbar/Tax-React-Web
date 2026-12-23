import type { ApiRecord } from "./api";

// The values of the visit_status enum in the database, with the words shown to the user.
export const visitStatusLabels: Record<string, string> = {
  scheduled: "مجدولة",
  assigned: "مسندة لمفتش",
  started: "قيد التنفيذ",
  review_requested: "بانتظار المراجعة",
  not_correct: "معادة للتصحيح",
  submitted: "معتمدة",
  cancelled: "ملغاة",
};

// The normal way of a visit, from first to last. A returned or cancelled visit leaves this way.
export const visitPath = ["scheduled", "assigned", "started", "review_requested", "submitted"];

export function visitStatusLabel(status: unknown) {
  const value = String(status ?? "");
  return visitStatusLabels[value] ?? value;
}

function hasStatus(visit: ApiRecord, statuses: string[]) {
  return statuses.includes(String(visit.status));
}

// The rules below follow VisitController in Laravel, which has the last word.
export function canEditVisit(visit: ApiRecord) {
  return hasStatus(visit, ["scheduled", "assigned"]);
}

export function canCancelVisit(visit: ApiRecord) {
  return hasStatus(visit, ["scheduled", "assigned", "started"]);
}

// The inspector is chosen once. A visit that has one cannot be given to another.
export function canAssignVisit(visit: ApiRecord) {
  return hasStatus(visit, ["scheduled"]);
}

// Approve the report, or return it to the inspector.
export function canReviewVisit(visit: ApiRecord) {
  return hasStatus(visit, ["review_requested"]);
}

export function canDeleteVisit(visit: ApiRecord) {
  return !hasStatus(visit, ["review_requested", "submitted"]);
}
