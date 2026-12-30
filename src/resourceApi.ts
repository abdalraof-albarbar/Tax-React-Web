import type { ApiRecord, ApiRequest } from "./api";
import { recordId, resourceDefinitions } from "./resources";
import type { ResourceName } from "./resources";

export type ResourcePage = { rows: ApiRecord[]; page: number; lastPage: number; total: number };

const paginationKeys = ["current_page", "last_page", "total"] as const;

export function resourcePath(resource: ResourceName, id?: string) {
  return `/${resource}${id === undefined ? "" : `/${encodeURIComponent(id)}`}`;
}

function isRecord(value: unknown): value is ApiRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasKey(row: ApiRecord, key: string) {
  const value = row[key];
  return typeof value === "number" || (typeof value === "string" && value !== "");
}

export function listResource(request: ApiRequest, resource: ResourceName, page: number, signal?: AbortSignal) {
  return listPage(request, resourcePath(resource), resourceDefinitions[resource].key, page, signal);
}

// Reads one page of any list. Every record must have its key.
export async function listPage(request: ApiRequest, path: string, key: string, page: number, signal?: AbortSignal): Promise<ResourcePage> {
  const result = await request(`${path}?page=${page}`, { signal });
  const envelope = isRecord(result) ? result : undefined;
  const rows = Array.isArray(result) ? result : envelope?.data;

  if (!Array.isArray(rows)) throw new Error(`رد GET ${path} يحتاج مصفوفة سجلات أو حقل data يحتوي القائمة.`);
  if (!rows.every((row: unknown) => isRecord(row) && hasKey(row, key))) {
    throw new Error(`رد GET ${path} يحتوي سجلًا بلا مفتاح صالح في الحقل ${key}.`);
  }

  const pagination = isRecord(envelope?.meta) ? envelope.meta : envelope;
  if (!pagination || !paginationKeys.some((key) => key in pagination)) {
    return { rows, page: 1, lastPage: 1, total: rows.length };
  }

  const { current_page: current, last_page: last, total } = pagination;
  if (typeof current !== "number" || !Number.isSafeInteger(current) || current < 1
    || typeof last !== "number" || !Number.isSafeInteger(last) || last < 1
    || typeof total !== "number" || !Number.isSafeInteger(total) || total < rows.length) {
    throw new Error(`رد GET ${path} يحتوي معلومات ترقيم غير صالحة.`);
  }
  return { rows, page: current, lastPage: last, total };
}

const maxPages = 50;

// Reads a list page after page. When rows.length is less than total, the list was longer than maxPages.
export async function readAllPages(request: ApiRequest, resource: ResourceName, signal?: AbortSignal) {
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

export async function listAllPages(request: ApiRequest, resource: ResourceName, signal?: AbortSignal) {
  const { rows } = await readAllPages(request, resource, signal);
  return rows;
}

export async function getResource(request: ApiRequest, resource: ResourceName, id: string, signal: AbortSignal) {
  const path = resourcePath(resource, id);
  const result = await request(path, { signal });
  return resourceResult(resource, result, `GET ${path}`);
}

export function resourceResult(resource: ResourceName, result: unknown, endpoint: string): ApiRecord {
  if (isRecord(result)) {
    if (recordId(resource, result)) return result;
    if (isRecord(result.data) && recordId(resource, result.data)) return result.data;
  }
  throw new Error(`رد ${endpoint} يحتاج إلى حقل ${resourceDefinitions[resource].key} لتأكيد السجل.`);
}
