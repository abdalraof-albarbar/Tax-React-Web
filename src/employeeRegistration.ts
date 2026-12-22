import { ApiError } from "./api";
import type { ApiRequest } from "./api";
import { resourcePath, resourceResult } from "./resourceApi";
import { recordId } from "./resources";

export type EmployeeAccountInput = {
  name: string;
  email: string;
  password: string;
  role: "inspector" | "supervisor";
};

export type EmployeeProfileInput = {
  employee_no: string;
  title: string;
  region_id: string;
  supervisor_no: string | null;
  photo_url: string | null;
};

const requestTimeout = 15_000;

function accountId(value: unknown): string {
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) return String(value);
  return typeof value === "string" && /^[1-9]\d{0,17}$/.test(value) ? value : "";
}

export async function registerEmployeeAccount(request: ApiRequest, account: EmployeeAccountInput): Promise<string> {
  const { role, name, email, password } = account;
  const path = role === "supervisor" ? "/registerSupervisor" : "/registerInspector";
  const response = await request(path, {
    method: "POST",
    body: { name, email, password },
    requireJson: true,
    signal: AbortSignal.timeout(requestTimeout),
  });

  let user;
  try {
    user = resourceResult("users", response, `POST ${path}`);
  } catch {
    throw new ApiError(200, "أعاد الخادم نتيجة تسجيل دون رقم حساب صالح.");
  }

  const id = accountId(user.id);
  if (!id || (user.email !== undefined && user.email !== email) || (user.role !== undefined && user.role !== role)) {
    throw new ApiError(200, "تعذّر تأكيد حساب المستخدم الذي أعاده الخادم.");
  }
  return id;
}

export async function checkEmployeeProfile(
  request: ApiRequest,
  employeeNo: string,
  userId?: string,
): Promise<"missing" | "linked" | "occupied"> {
  const path = resourcePath("employees", employeeNo);
  let response: unknown;
  try {
    response = await request(path, { signal: AbortSignal.timeout(requestTimeout) });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return "missing";
    throw error;
  }

  const employee = resourceResult("employees", response, `GET ${path}`);
  const linkedAccount = accountId(employee.user_id);
  if (recordId("employees", employee) !== employeeNo || !linkedAccount) {
    throw new Error("تعذّر التحقق من هوية ملف الموظف الذي أعاده الخادم.");
  }
  return linkedAccount === userId ? "linked" : "occupied";
}

export async function createEmployeeProfile(request: ApiRequest, profile: EmployeeProfileInput, userId: string): Promise<void> {
  const path = resourcePath("employees");
  const response = await request(path, {
    method: "POST",
    body: { ...profile, user_id: userId },
    requireJson: true,
    signal: AbortSignal.timeout(requestTimeout),
  });

  let employee;
  try {
    employee = resourceResult("employees", response, `POST ${path}`);
  } catch {
    throw new ApiError(200, "أعاد الخادم نتيجة حفظ دون رقم وظيفي صالح.");
  }
  if (recordId("employees", employee) !== profile.employee_no || accountId(employee.user_id) !== userId) {
    throw new ApiError(200, "تعذّر تأكيد ربط ملف الموظف بالحساب المطلوب.");
  }
}

export function isUnconfirmedWrite(error: unknown): boolean {
  if (error instanceof ApiError) {
    const { status } = error;
    return status === 0 || status === 408 || (status >= 200 && status < 300) || status >= 500;
  }
  return error instanceof TypeError || (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name));
}
