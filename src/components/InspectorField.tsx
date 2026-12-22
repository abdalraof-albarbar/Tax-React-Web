import { useEffect, useState } from "react";
import { ApiError } from "../api";
import type { ApiRequest, SignedInUser } from "../api";
import { listAllPages } from "../resourceApi";
import { Field } from "./UI";

type Inspector = { employeeNo: string; name: string };
type LoadState = { key: string; inspectors?: Inspector[]; error?: string };

// Laravel already limits /employees and /users for a supervisor to his own
// inspectors (Employee::visibleTo). The admin gets everyone, so we keep only
// employees whose account is an inspector.
async function loadInspectors(request: ApiRequest, signal: AbortSignal): Promise<Inspector[]> {
  try {
    const [employees, users] = await Promise.all([
      listAllPages(request, "employees", signal),
      listAllPages(request, "users", signal),
    ]);
    const inspectorNames = new Map(users
      .filter((account) => account.role === "inspector")
      .map((account) => [String(account.id), String(account.name ?? "")]));

    return employees
      .filter((employee) => inspectorNames.has(String(employee.user_id)))
      .map((employee) => ({ employeeNo: String(employee.employee_no), name: inspectorNames.get(String(employee.user_id)) ?? "" }));
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      throw new Error("حسابك غير مرتبط بسجل موظف، لذلك لا يمكن تحديد فريقك. تواصل مع الأدمن.", { cause: error });
    }
    throw error;
  }
}

export default function InspectorField({ request, user, name, label, value }: {
  request: ApiRequest;
  user: SignedInUser;
  name: string;
  label: string;
  value: string;
}) {
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${user.id}:${attempt}`;
  const current = loaded?.key === key ? loaded : null;
  const inspectors = current?.inspectors ?? [];
  const missingValue = value && !inspectors.some((inspector) => inspector.employeeNo === value);

  useEffect(() => {
    const controller = new AbortController();
    loadInspectors(request, controller.signal).then(
      (list) => { if (!controller.signal.aborted) setLoaded({ key, inspectors: list }); },
      (error: unknown) => {
        if (!controller.signal.aborted) setLoaded({ key, error: error instanceof Error ? error.message : "تعذّر تحميل المفتشين." });
      },
    );
    return () => controller.abort();
  }, [request, key]);

  return (
    <div>
      <Field label={label}>
        <select name={name} required defaultValue={value} key={current ? "ready" : "loading"} disabled={!current?.inspectors}>
          <option value="">اختر المفتش</option>
          {missingValue && <option value={value}>{`موظف ${value}`}</option>}
          {inspectors.map((inspector) => (
            <option key={inspector.employeeNo} value={inspector.employeeNo}>
              {inspector.name ? `${inspector.name} (${inspector.employeeNo})` : `موظف ${inspector.employeeNo}`}
            </option>
          ))}
        </select>
      </Field>
      {!current && <small role="status">جارٍ تحميل المفتشين…</small>}
      {current?.error && (
        <p className="error" role="alert">{current.error} <button className="text-button" type="button" onClick={() => setAttempt(attempt + 1)}>إعادة المحاولة</button></p>
      )}
      {current?.inspectors?.length === 0 && (
        <p className="error" role="alert">
          {user.role === "supervisor"
            ? "لا يوجد مفتشون في فريقك. اطلب من الأدمن تعيينك مشرفًا مباشرًا لمفتشيك من سجل الموظفين."
            : "لا يوجد مفتشون مسجلون بسجل موظف."}
        </p>
      )}
    </div>
  );
}
