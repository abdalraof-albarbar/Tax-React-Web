import { useEffect, useState } from "react";
import { ApiError } from "../api";
import type { ApiRequest } from "../api";
import { listAllPages } from "../resourceApi";

export type Member = { employeeNo: string; name: string; role: string; supervisorNo: string };
type LoadState = { request: ApiRequest; attempt: number; team?: Member[]; error?: string };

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

// The supervisors and inspectors who can be chosen for a visit.
export function useTeam(request: ApiRequest) {
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadTeam(request, controller.signal).then(
      (team) => { if (!controller.signal.aborted) setLoaded({ request, attempt, team }); },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({ request, attempt, error: error instanceof Error ? error.message : "تعذّر تحميل المفتشين." });
      },
    );
    return () => controller.abort();
  }, [request, attempt]);

  const current = loaded?.request === request && loaded.attempt === attempt ? loaded : null;
  return {
    team: current?.team,
    error: current?.error,
    loading: !current,
    reload: () => setAttempt((previous) => previous + 1),
  };
}
