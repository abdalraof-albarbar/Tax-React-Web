import { useEffect, useRef, useState } from "react";
import type { ApiRecord, ApiRequest } from "../api";
import { getResource, listAllPages } from "../resourceApi";
import { relations } from "../resourceDisplay";
import type { ColumnDefinition } from "../resources";

// Laravel lists send only ids, so this file asks for the names with extra requests.
// Remove it when the lists send the names: problems/022 in Tax-backend.

type NamedResource = "businesses" | "regions" | "employees";
type Names = Map<string, ApiRecord>;

const namedResources: (string | undefined)[] = ["businesses", "regions", "employees"];

function isNamed(resource: string | undefined): resource is NamedResource {
  return namedResources.includes(resource);
}

function nameKey(resource: NamedResource, id: unknown) {
  return `${resource}/${String(id)}`;
}

// The answer for one record may already hold the business. An employee also needs its user, who has the name.
function hasName(row: ApiRecord, column: ColumnDefinition) {
  const related = row[relations[column.name]] as ApiRecord | null | undefined;
  return column.reference === "employees" ? Boolean(related?.user) : Boolean(related);
}

function missingIds(rows: ApiRecord[], column: ColumnDefinition, resource: NamedResource, names: Names) {
  const unnamed = rows.filter((row) => !hasName(row, column));
  const ids = unnamed.map((row) => row[column.name]).filter((id) => id !== null && id !== undefined);
  const missing = ids.filter((id) => !names.has(nameKey(resource, id)));
  return [...new Set(missing.map(String))];
}

async function loadRegions(request: ApiRequest, names: Names, signal: AbortSignal) {
  const regions = await listAllPages(request, "regions", signal);
  for (const region of regions) names.set(nameKey("regions", region.region_id), region);
}

async function loadEmployees(request: ApiRequest, names: Names, signal: AbortSignal) {
  const [employees, users] = await Promise.all([
    listAllPages(request, "employees", signal),
    listAllPages(request, "users", signal),
  ]);
  const userById = new Map(users.map((user) => [String(user.id), user]));
  for (const employee of employees) {
    const user = userById.get(String(employee.user_id));
    names.set(nameKey("employees", employee.employee_no), { ...employee, user });
  }
}

// There can be thousands of businesses, so only the ones on this page are requested, one by one.
async function loadBusinesses(request: ApiRequest, ids: string[], names: Names, signal: AbortSignal) {
  const results = await Promise.allSettled(ids.map(async (id) => {
    const business = await getResource(request, "businesses", id, signal);
    names.set(nameKey("businesses", id), business);
  }));
  const failed = results.find((result) => result.status === "rejected");
  if (failed) throw failed.reason;
}

async function loadMissing(request: ApiRequest, rows: ApiRecord[], columns: ColumnDefinition[], names: Names, signal: AbortSignal) {
  for (const column of columns) {
    const resource = column.reference;
    if (!isNamed(resource)) continue;

    const ids = missingIds(rows, column, resource, names);
    if (!ids.length) continue;

    if (resource === "regions") await loadRegions(request, names, signal);
    if (resource === "employees") await loadEmployees(request, names, signal);
    if (resource === "businesses") await loadBusinesses(request, ids, names, signal);
  }
}

function addNames(row: ApiRecord, columns: ColumnDefinition[], names: Names): ApiRecord {
  const named = { ...row };
  for (const column of columns) {
    const resource = column.reference;
    if (!isNamed(resource)) continue;

    const record = names.get(nameKey(resource, row[column.name]));
    if (record) named[relations[column.name]] = record;
  }
  return named;
}

// Adds the business, region and employee records to the rows. Until they arrive the table shows the ids.
export function useNamedRows(request: ApiRequest, rows: ApiRecord[] | undefined, columns: ColumnDefinition[]) {
  // Names stay here while the page is open, so going back to a page asks for nothing.
  const known = useRef<Names>(new Map());
  const [names, setNames] = useState<Names>(new Map());
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!rows) return;
    const controller = new AbortController();
    loadMissing(request, rows, columns, known.current, controller.signal)
      .then(
        () => "",
        (failure: unknown) => failure instanceof Error ? failure.message : "تعذّر تحميل الأسماء.",
      )
      .then((message) => {
        if (controller.signal.aborted) return;
        setNames(new Map(known.current));
        setError(message);
      });
    return () => controller.abort();
  }, [request, rows, columns, attempt]);

  return {
    rows: rows?.map((row) => addNames(row, columns, names)),
    error,
    retry: () => setAttempt((previous) => previous + 1),
  };
}
