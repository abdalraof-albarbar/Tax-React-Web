import axios from "axios";
import { errorMessage, fieldErrorsOf } from "./apiMessages";
import type { ApiErrorBody } from "./apiMessages";

export const apiBaseUrl = ("https://database.libyancode.com/api/react").trim().replace(/\/+$/, "");

export type ApiRecord = Record<string, unknown>;

export type ApiRequestOptions = {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  requireJson?: boolean;
  responseType?: "blob";
};

export type ApiRequest = <T = unknown>(path: string, init?: ApiRequestOptions) => Promise<T>;

export class ApiError extends Error {
  readonly status: number;
  // Laravel 422 errors, one Arabic message per field name.
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export type SignedInUser = {
  id: number;
  name: string;
  email: string;
  role: "admin" | "supervisor";
  is_active?: boolean;
  must_change_password?: boolean;
  last_login_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type LoginResponse = {
  access_token: string;
  user: SignedInUser;
};

// One axios client for the whole dashboard. It returns every answer as text and never throws for a status,
// because requestApi below turns bad answers into Arabic messages.
const client = axios.create({
  baseURL: apiBaseUrl,
  headers: { Accept: "application/json" },
  responseType: "text",
  transformResponse: (data: unknown) => data,
  validateStatus: () => true,
  // The fetch adapter can refuse redirects, so the access token is never sent to another address.
  adapter: "fetch",
  fetchOptions: { redirect: "error" },
  withCredentials: false,
});

type Answer = { status: number; ok: boolean; text: string; file?: Blob };

async function send(path: string, options: ApiRequestOptions, accessToken?: string): Promise<Answer> {
  const { method = "GET", body, signal, responseType } = options;
  const wantsFile = responseType === "blob";
  try {
    const { status, data } = await client.request<string | Blob>({
      url: path,
      method,
      data: body,
      signal,
      responseType: wantsFile ? "blob" : "text",
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      fetchOptions: wantsFile ? { redirect: "error", cache: "no-store" } : undefined,
    });
    const ok = status >= 200 && status < 300;
    if (typeof data === "string") return { status, ok, text: data };
    // A refused file request answers with a JSON error, which arrives as a blob too.
    return ok ? { status, ok, text: "", file: data } : { status, ok, text: await data.text() };
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "تعذّر الاتصال بالخادم. تحقق من الاتصال ثم حاول مجددًا.");
  }
}

function parseJson(text: string): { value?: unknown; valid: boolean } {
  if (!text.trim()) return { valid: true };
  try {
    return { value: JSON.parse(text), valid: true };
  } catch {
    return { valid: false };
  }
}

// Sends one request and returns its JSON, or throws an ApiError with an Arabic message.
export async function requestApi<T = unknown>(path: string, options: ApiRequestOptions = {}, accessToken?: string): Promise<T> {
  if (!apiBaseUrl) throw new ApiError(0, "لم يُضبط رابط واجهة API.");
  if (!path.startsWith("/") || path.startsWith("//")) throw new ApiError(0, "مسار الطلب غير صالح.");

  const method = (options.method ?? "GET").toUpperCase();
  const { status, ok, text, file } = await send(path, { ...options, method }, accessToken);
  if (file) return file as T;

  const json = parseJson(text);
  if (!ok) {
    const problem = (json.value ?? null) as ApiErrorBody | null;
    throw new ApiError(status, errorMessage(status, problem), fieldErrorsOf(problem));
  }

  if (method === "DELETE" && status !== 204) throw new ApiError(status, "لم يؤكد الخادم حذف السجل.");

  const answer = `أعاد الخادم طلب ${method} ${path.split("?", 1)[0]} بحالة HTTP ${status}`;
  if (!json.valid) throw new ApiError(status, `${answer} ومحتوى خارج صيغة JSON.`);
  if (!text.trim() && method === "GET") throw new ApiError(status, `${answer} ورد فارغ. تحقّق من تنفيذ المسار في Laravel.`);
  if (!text.trim() && options.requireJson) throw new ApiError(status, `${answer} ورد فارغ. تعذّر تأكيد حفظ السجل.`);
  return json.value as T;
}
