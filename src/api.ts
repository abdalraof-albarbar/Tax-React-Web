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

// The server answers in English. These are the messages the dashboard can trigger.
const serverMessages: [RegExp, string][] = [
  [/not (?:one of your|an active) inspector/i, "المفتش المختار ليس من فريقك أو حسابه موقوف."],
  [/already has an open visit/i, "يوجد لهذا النشاط زيارة مفتوحة بالفعل."],
  [/already has a report/i, "لا يمكن حذف زيارة لها محضر."],
  [/can no longer be edited/i, "لم يعد تعديل هذه الزيارة ممكنًا بعد بدء العمل عليها."],
  [/has no employee record/i, "حسابك غير مرتبط بسجل موظف. تواصل مع الأدمن."],
  [/linked to an employment|Disable the user instead/i, "الحساب مرتبط بملف موظف. أوقف الحساب بدل حذفه."],
  [/still has visits or subordinates/i, "لا يمكن حذف الموظف لأن له زيارات أو مفتشين يتبعونه. أوقف حسابه بدل حذفه."],
  [/still has (?:visits|businesses|employees)/i, "لا يمكن الحذف لوجود سجلات مرتبطة به."],
  [/has already been taken/i, "هذه القيمة مستخدمة من قبل."],
  [/field is required|is required/i, "هذا الحقل مطلوب."],
  [/must be a valid email/i, "اكتب بريدًا إلكترونيًا صحيحًا."],
  [/must be at least (\d+) characters/i, "يجب ألا يقل الطول عن $1 أحرف."],
  [/is invalid|selected .* is invalid/i, "القيمة المختارة غير صالحة."],
  [/must be between/i, "القيمة خارج النطاق المسموح."],
  [/^Forbidden$/i, "ليس لديك صلاحية لتنفيذ هذه العملية."],
];

export function translateServerMessage(message: string) {
  for (const [pattern, arabic] of serverMessages) {
    const match = pattern.exec(message);
    if (match) return arabic.replace("$1", match[1] ?? "");
  }
  return message;
}

function fieldErrorsOf(payload: ApiErrorBody | null): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(payload?.errors ?? {})) {
    const first = Array.isArray(messages) ? messages.find((value) => typeof value === "string") : messages;
    if (typeof first === "string") result[field] = translateServerMessage(first);
  }
  return result;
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

type ApiErrorBody = { message?: unknown; errors?: Record<string, unknown> };

function errorMessage(status: number, payload: ApiErrorBody | null) {
  if (status === 401) return "انتهت صلاحية جلسة الدخول. سجّل الدخول مجددًا.";
  if (status === 429) return "طلبات كثيرة. انتظر قليلًا ثم حاول مجددًا.";
  if (status >= 500) return "تعذّر إكمال الطلب بسبب خطأ في الخادم.";

  if (status === 422 && payload?.errors) {
    const message = Object.values(payload.errors).flat().find((value) => typeof value === "string");
    if (typeof message === "string") return translateServerMessage(message);
  }
  if (typeof payload?.message === "string" && payload.message.trim()) return translateServerMessage(payload.message);
  if (status === 403) return "ليس لديك صلاحية لتنفيذ هذه العملية.";
  if (status === 404) return "السجل أو المسار المطلوب غير موجود.";
  return "تعذّر إكمال الطلب (" + status + ").";
}

export async function requestApi<T = unknown>(
  path: string,
  { method = "GET", body, signal, requireJson = false, responseType }: ApiRequestOptions = {},
  accessToken?: string,
): Promise<T> {
  if (!apiBaseUrl) throw new ApiError(0, "لم يُضبط رابط واجهة API.");
  if (!path.startsWith("/") || path.startsWith("//")) throw new ApiError(0, "مسار الطلب غير صالح.");

  const verb = method.toUpperCase();
  const endpoint = `${verb} ${path.split("?", 1)[0]}`;
  const headers = new Headers({ Accept: "application/json" });
  if (accessToken) headers.set("Authorization", "Bearer " + accessToken);
  if (body !== undefined && !(body instanceof FormData)) headers.set("Content-Type", "application/json");

  let response: Response;
  let content: string;
  try {
    response = await fetch(apiBaseUrl + path, {
      method: verb,
      headers,
      body: body instanceof FormData ? body : JSON.stringify(body),
      credentials: "omit",
      redirect: "error",
      cache: responseType === "blob" ? "no-store" : undefined,
      signal,
    });
    if (response.ok && responseType === "blob") return await response.blob() as T;
    content = await response.text();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "تعذّر الاتصال بالخادم. تحقق من الاتصال ثم حاول مجددًا.");
  }

  if (response.ok && verb === "DELETE" && response.status !== 204) {
    throw new ApiError(response.status, "لم يؤكد الخادم حذف السجل.");
  }
  if (response.ok && (verb === "GET" || requireJson) && !content.trim()) {
    const detail = `أعاد الخادم طلب ${endpoint} بحالة HTTP ${response.status} ورد فارغ.`;
    const guidance = verb === "GET" ? "تحقّق من تنفيذ المسار في Laravel." : "تعذّر تأكيد حفظ السجل.";
    throw new ApiError(response.status, `${detail} ${guidance}`);
  }

  let payload: unknown;
  if (content.trim()) {
    try {
      payload = JSON.parse(content);
    } catch {
      if (response.ok) throw new ApiError(response.status, `أعاد الخادم طلب ${endpoint} بحالة HTTP ${response.status} ومحتوى خارج صيغة JSON.`);
    }
  }
  if (!response.ok) {
    const body = payload as ApiErrorBody | null;
    throw new ApiError(response.status, errorMessage(response.status, body), fieldErrorsOf(body));
  }
  return payload as T;
}

function loginError(status: number, message?: string) {
  switch (status) {
    case 401:
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    case 403:
      return message === "Account disabled" ? "هذا الحساب موقوف." : "هذا الحساب غير مخوّل للدخول إلى لوحة الإدارة.";
    case 404:
      return "مسار تسجيل الدخول غير موجود. تحقق من رابط واجهة API.";
    case 422:
      return "راجع البريد الإلكتروني وكلمة المرور وحاول مجددًا.";
    case 429:
      return "عدد محاولات الدخول كبير. انتظر قليلًا ثم حاول مجددًا.";
    default:
      return "تعذّر تسجيل الدخول. حاول مجددًا لاحقًا.";
  }
}

function activeWebUser(value: unknown): SignedInUser {
  const user = value as Partial<SignedInUser> | null | undefined;
  if (typeof user?.id !== "number" || typeof user.name !== "string" || typeof user.email !== "string") {
    throw new ApiError(200, "استجاب الخادم ببيانات حساب غير متوقعة. تحقق من رابط واجهة API.");
  }
  if (user.is_active === false) throw new ApiError(403, loginError(403, "Account disabled"));
  if (user.role !== "admin" && user.role !== "supervisor") throw new ApiError(403, loginError(403));
  return user as SignedInUser;
}

export async function signIn(email: string, password: string): Promise<LoginResponse> {
  let result: Partial<LoginResponse> | null | undefined;
  try {
    result = await requestApi<Partial<LoginResponse> | null>("/login", { method: "POST", body: { email, password } });
  } catch (error) {
    if (error instanceof ApiError && [401, 403, 404, 422, 429].includes(error.status)) {
      throw new ApiError(error.status, loginError(error.status, error.message));
    }
    throw error;
  }

  const token = result?.access_token;
  if (typeof token !== "string" || !token.trim()) {
    throw new ApiError(200, "استجاب الخادم ببيانات دخول غير متوقعة. تحقق من رابط واجهة API.");
  }
  return { access_token: token, user: activeWebUser(result?.user) };
}

export async function getCurrentUser(accessToken: string, signal: AbortSignal): Promise<SignedInUser> {
  return activeWebUser(await requestApi("/me", { signal }, accessToken));
}
