import { useState } from "react";
import type { ApiRequest, SignedInUser } from "../api";
import { useTeam } from "../pages/useTeam";
import MemberOptions from "./MemberOptions";
import { Field } from "./UI";

// Who owns the new visit and who does it. The admin chooses the supervisor first, then one of that supervisor's
// inspectors. A supervisor only chooses the inspector, because Laravel knows who is signed in.
export default function VisitTeamField({ request, user, errors }: {
  request: ApiRequest;
  user: SignedInUser;
  errors: Record<string, string>;
}) {
  const { team, error, loading, reload } = useTeam(request);
  const [supervisorNo, setSupervisorNo] = useState("");
  const isAdmin = user.role === "admin";
  const supervisors = team?.filter((member) => member.role === "supervisor") ?? [];
  const allInspectors = team?.filter((member) => member.role === "inspector") ?? [];
  const inspectors = isAdmin ? allInspectors.filter((member) => member.supervisorNo === supervisorNo) : allInspectors;
  const waitingForSupervisor = isAdmin && !supervisorNo;

  let inspectorPlaceholder = "بدون مفتش حاليًا";
  if (waitingForSupervisor) inspectorPlaceholder = "اختر المشرف أولًا";
  if (loading) inspectorPlaceholder = "جارٍ تحميل المفتشين…";

  let inspectorHint = "بدون مفتش تبقى الزيارة مجدولة.";
  if (team && !waitingForSupervisor && !inspectors.length) inspectorHint = "لا يوجد مفتشون نشطون في هذا الفريق.";

  return (
    <>
      {isAdmin && (
        <Field label="المشرف المسؤول" error={errors.supervisor_no}>
          <select name="supervisor_no" required disabled={!team} value={supervisorNo}
            onChange={(event) => setSupervisorNo(event.target.value)}>
            <option value="">{loading ? "جارٍ تحميل المشرفين…" : "اختر المشرف"}</option>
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
      {error && (
        <p className="error" role="alert">
          {error} <button className="text-button" type="button" onClick={reload}>إعادة المحاولة</button>
        </p>
      )}
    </>
  );
}
