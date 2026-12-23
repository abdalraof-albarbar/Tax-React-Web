import { useEffect, useState } from "react";
import { ApiError } from "../api";
import type { ApiRequest, SignedInUser } from "../api";
import { listAllPages } from "../resourceApi";
import { Field } from "./UI";

type Member = { employeeNo: string; name: string; role: string; supervisorNo: string };
type LoadState = { key: string; team?: Member[]; error?: string };

// Only employees with an active account: Laravel refuses the others.
// For a supervisor, Laravel already limits both lists to his own inspectors.
async function loadTeam(request: ApiRequest, signal: AbortSignal): Promise<Member[]> {
  try {
    const [employees, users] = await Promise.all([
      listAllPages(request, "employees", signal),
      listAllPages(request, "users", signal),
    ]);
    const activeUsers = users.filter((account) => account.is_active !== false);
    const userById = new Map(activeUsers.map((account) => [String(account.id), account]));

    const team: Member[] = [];
    for (const employee of employees) {
      const account = userById.get(String(employee.user_id));
      if (!account) continue;
      team.push({
        employeeNo: String(employee.employee_no),
        name: String(account.name ?? ""),
        role: String(account.role),
        supervisorNo: String(employee.supervisor_no ?? ""),
      });
    }
    return team;
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) {
      throw new Error("حسابك غير مرتبط بسجل موظف، لذلك لا يمكن تحديد فريقك. تواصل مع الأدمن.", { cause: error });
    }
    throw error;
  }
}

function MemberOptions({ members }: { members: Member[] }) {
  return members.map((member) => (
    <option key={member.employeeNo} value={member.employeeNo}>{`${member.name} (${member.employeeNo})`}</option>
  ));
}

// Who owns the new visit and who does it. The admin chooses the supervisor first, then one of that supervisor's
// inspectors. A supervisor only chooses the inspector, because Laravel knows who is signed in.
export default function VisitTeamField({ request, user, errors }: {
  request: ApiRequest;
  user: SignedInUser;
  errors: Record<string, string>;
}) {
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [supervisorNo, setSupervisorNo] = useState("");
  const isAdmin = user.role === "admin";
  const key = `${user.id}:${attempt}`;
  const current = loaded?.key === key ? loaded : null;
  const team = current?.team;
  const supervisors = team?.filter((member) => member.role === "supervisor") ?? [];
  const allInspectors = team?.filter((member) => member.role === "inspector") ?? [];
  const inspectors = isAdmin ? allInspectors.filter((member) => member.supervisorNo === supervisorNo) : allInspectors;
  const waitingForSupervisor = isAdmin && !supervisorNo;

  useEffect(() => {
    const controller = new AbortController();
    loadTeam(request, controller.signal).then(
      (members) => { if (!controller.signal.aborted) setLoaded({ key, team: members }); },
      (error: unknown) => {
        if (!controller.signal.aborted) setLoaded({ key, error: error instanceof Error ? error.message : "تعذّر تحميل المفتشين." });
      },
    );
    return () => controller.abort();
  }, [request, key]);

  let inspectorPlaceholder = "بدون مفتش حاليًا";
  if (waitingForSupervisor) inspectorPlaceholder = "اختر المشرف أولًا";
  if (!current) inspectorPlaceholder = "جارٍ تحميل المفتشين…";

  let inspectorHint = "بدون مفتش تبقى الزيارة مجدولة.";
  if (team && !waitingForSupervisor && !inspectors.length) inspectorHint = "لا يوجد مفتشون نشطون في هذا الفريق.";

  return (
    <>
      {isAdmin && (
        <Field label="المشرف المسؤول" error={errors.supervisor_no}>
          <select name="supervisor_no" required disabled={!team} value={supervisorNo}
            onChange={(event) => setSupervisorNo(event.target.value)}>
            <option value="">{current ? "اختر المشرف" : "جارٍ تحميل المشرفين…"}</option>
            <MemberOptions members={supervisors} />
          </select>
        </Field>
      )}
      {/* The key empties the choice when the supervisor changes. */}
      <Field key={supervisorNo} label="المفتش" error={errors.employee_no} hint={inspectorHint}>
        <select name="employee_no" defaultValue="" disabled={!team || waitingForSupervisor}>
          <option value="">{inspectorPlaceholder}</option>
          <MemberOptions members={inspectors} />
        </select>
      </Field>
      {current?.error && (
        <p className="error" role="alert">
          {current.error} <button className="text-button" type="button" onClick={() => setAttempt(attempt + 1)}>إعادة المحاولة</button>
        </p>
      )}
    </>
  );
}
