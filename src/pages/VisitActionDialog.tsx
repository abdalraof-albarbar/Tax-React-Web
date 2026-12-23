import type { ApiRecord, ApiRequest } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import MemberOptions from "../components/MemberOptions";
import { Field } from "../components/UI";
import { resourcePath } from "../resourceApi";
import { recordId, recordLabel } from "../resources";
import { useTeam } from "./useTeam";

export type VisitAction = "assign" | "approve" | "reject" | "cancel";

type Props = {
  action: VisitAction;
  visit: ApiRecord;
  request: ApiRequest;
  close: () => void;
  complete: () => void;
};

// The steps that change the status of a visit. Each one is its own route in Laravel: /visits/{id}/{action}.
export default function VisitActionDialog({ action, visit, request, close, complete }: Props) {
  const name = <bdi>{recordLabel("visits", visit)}</bdi>;

  async function send(body?: Record<string, string>) {
    await request(`${resourcePath("visits", recordId("visits", visit))}/${action}`, { method: "POST", body });
    complete();
  }

  async function reject(form: FormData) {
    // "required" on the field accepts a reason made only of spaces.
    const reason = String(form.get("reason")).trim();
    if (!reason) throw new Error("اكتب سبب الإرجاع.");
    await send({ reason });
  }

  if (action === "assign") {
    return (
      <ConfirmDialog title="تعيين مفتش" confirmLabel="تعيين المفتش" busyLabel="جارٍ التعيين…" tone="primary" close={close}
        action={(form) => send({ employee_no: String(form.get("employee_no")) })}>
        <p>اختر من سيقوم بـ{name}. لا يمكن تغيير المفتش بعد تعيينه.</p>
        <InspectorField request={request} supervisorNo={String(visit.supervisor_no)} />
      </ConfirmDialog>
    );
  }

  if (action === "approve") {
    return (
      <ConfirmDialog title="اعتماد المحضر" confirmLabel="اعتماد المحضر" busyLabel="جارٍ الاعتماد…" tone="primary" close={close}
        action={() => send()}>
        <p>هل راجعت محضر {name} وصوره؟ بعد الاعتماد تنتهي الزيارة، ولا يمكن إرجاع المحضر أو حذفه.</p>
      </ConfirmDialog>
    );
  }

  if (action === "reject") {
    return (
      <ConfirmDialog title="إرجاع المحضر للتصحيح" confirmLabel="إرجاع للمفتش" busyLabel="جارٍ الإرجاع…" tone="primary" close={close}
        action={reject}>
        <Field label="سبب الإرجاع" hint="يقرأ المفتش هذا السبب ليعرف ما الذي يصححه.">
          <textarea name="reason" rows={4} required maxLength={1000} />
        </Field>
      </ConfirmDialog>
    );
  }

  return (
    <ConfirmDialog title="إلغاء زيارة" confirmLabel="إلغاء الزيارة" busyLabel="جارٍ الإلغاء…" close={close} action={() => send()}>
      <p>هل تريد إلغاء {name}؟ ستبقى في القائمة كزيارة ملغاة، ولا يمكن إعادة فتحها.</p>
    </ConfirmDialog>
  );
}

// The active inspectors who work under the supervisor of the visit.
function InspectorField({ request, supervisorNo }: { request: ApiRequest; supervisorNo: string }) {
  const { team, error, loading, reload } = useTeam(request);
  const inspectors = team?.filter((member) => member.role === "inspector" && member.supervisorNo === supervisorNo) ?? [];
  const nobody = team && !inspectors.length;

  return (
    <>
      <Field label="المفتش" hint={nobody ? "لا يوجد مفتشون نشطون في هذا الفريق." : undefined}>
        <select name="employee_no" required defaultValue="">
          <option value="">{loading ? "جارٍ تحميل المفتشين…" : "اختر المفتش"}</option>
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
