import { ApiError } from "./api";
import type { ApiRecord, ApiRequest } from "./api";
import { createEmployeeProfile, isUnconfirmedWrite, registerEmployeeAccount } from "./employeeRegistration";
import { listAllPages, resourcePath } from "./resourceApi";

// Laravel keeps an account (users) and its job details (employees) in two tables.
// The dashboard shows them as one staff member and saves both in one action.
export type StaffMember = { user: ApiRecord; employee?: ApiRecord };
export type StaffData = { members: StaffMember[]; regions: ApiRecord[] };

export type StaffInput = {
  name: string;
  email: string;
  password: string;
  role: "inspector" | "supervisor";
  is_active?: boolean;
  must_change_password?: boolean;
  employee_no: string;
  title: string;
  region_id: string;
  supervisor_no: string | null;
};

export async function loadStaff(request: ApiRequest, signal: AbortSignal): Promise<StaffData> {
  const [users, employees, regions] = await Promise.all([
    listAllPages(request, "users", signal),
    listAllPages(request, "employees", signal),
    listAllPages(request, "regions", signal),
  ]);
  const byUser = new Map(employees.map((employee) => [String(employee.user_id), employee]));
  return { members: users.map((user) => ({ user, employee: byUser.get(String(user.id)) })), regions };
}

function changed(before: ApiRecord | undefined, after: Record<string, unknown>) {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(after)) {
    if (value === undefined) continue;
    if (before && String(before[key] ?? "") === String(value ?? "")) continue;
    result[key] = value;
  }
  return result;
}

export async function createStaff(request: ApiRequest, input: StaffInput) {
  const userId = await registerEmployeeAccount(request, input);
  const profile = { employee_no: input.employee_no, title: input.title, region_id: input.region_id,
    supervisor_no: input.role === "inspector" ? input.supervisor_no : null };
  try {
    await createEmployeeProfile(request, profile, userId);
  } catch (error) {
    if (isUnconfirmedWrite(error)) {
      throw new Error("أُنشئ الحساب، ولم يتأكد حفظ البيانات الوظيفية. حدّث القائمة وأكمل الملف من زر التعديل.", { cause: error });
    }
    // The job details were refused, so remove the half-made account and show the field errors.
    await request(resourcePath("users", userId), { method: "DELETE" }).catch(() => undefined);
    throw error;
  }
}

export async function updateStaff(request: ApiRequest, member: StaffMember, input: StaffInput) {
  const account = changed(member.user, {
    name: input.name,
    email: input.email,
    is_active: input.is_active,
    must_change_password: input.must_change_password,
  });
  if (input.password) account.password = input.password;
  if (Object.keys(account).length) {
    await request(resourcePath("users", String(member.user.id)), { method: "PATCH", body: account, requireJson: true });
  }

  const job = { title: input.title, region_id: input.region_id,
    supervisor_no: member.user.role === "inspector" ? input.supervisor_no : undefined };
  if (member.employee) {
    const jobChanges = changed(member.employee, job);
    if (Object.keys(jobChanges).length) {
      await request(resourcePath("employees", String(member.employee.employee_no)), { method: "PATCH", body: jobChanges, requireJson: true });
    }
  } else if (input.employee_no) {
    await createEmployeeProfile(request, { ...job, employee_no: input.employee_no, supervisor_no: job.supervisor_no ?? null }, String(member.user.id));
  }
}

export function employeePhotoPath(employeeNo: string) {
  return `${resourcePath("employees", employeeNo)}/photo`;
}

// Saves the photo of an employee, in place of the old one. The employee must exist first.
export async function uploadEmployeePhoto(request: ApiRequest, employeeNo: string, photo: File) {
  const body = new FormData();
  body.set("photo", photo);
  await request(employeePhotoPath(employeeNo), { method: "POST", body, requireJson: true });
}

// The server refuses to delete an account that still has job details, so those go first.
export async function deleteStaff(request: ApiRequest, member: StaffMember) {
  if (member.employee) {
    await request(resourcePath("employees", String(member.employee.employee_no)), { method: "DELETE" });
  }
  try {
    await request(resourcePath("users", String(member.user.id)), { method: "DELETE" });
  } catch (error) {
    if (member.employee && error instanceof ApiError) {
      throw new Error(`حُذفت البيانات الوظيفية ولم يُحذف الحساب: ${error.message}`, { cause: error });
    }
    throw error;
  }
}
