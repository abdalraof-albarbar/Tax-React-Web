import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "../api";
import type { ApiRequest } from "../api";
import { Field } from "../components/UI";
import { createStaff, updateStaff } from "../staffApi";
import type { StaffData, StaffInput, StaffMember } from "../staffApi";

function text(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}

function readInput(form: FormData, member?: StaffMember): StaffInput {
  const flag = (name: string) => form.has(name) ? text(form, name) === "true" : undefined;
  return {
    name: text(form, "name"),
    email: text(form, "email"),
    password: String(form.get("password") ?? ""),
    role: (member ? member.user.role : text(form, "role")) as StaffInput["role"],
    is_active: flag("is_active"),
    must_change_password: flag("must_change_password"),
    employee_no: text(form, "employee_no"),
    title: text(form, "title"),
    region_id: text(form, "region_id"),
    supervisor_no: text(form, "supervisor_no") || null,
    photo_url: text(form, "photo_url") || null,
  };
}

const roleNames: Record<string, string> = { admin: "أدمن", supervisor: "مشرف", inspector: "مفتش" };

export default function StaffForm({ request, data, member, ownAccount, onBusy, complete, close }: {
  request: ApiRequest;
  data: StaffData;
  member?: StaffMember;
  ownAccount: boolean;
  onBusy: (busy: boolean) => void;
  complete: () => void;
  close: () => void;
}) {
  const user = member?.user;
  const employee = member?.employee;
  const [role, setRole] = useState(String(user?.role ?? ""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pending = useRef(false);
  // An admin account may stay without job details; inspectors and supervisors need them.
  const jobRequired = role !== "admin";
  const supervisors = data.members.filter((other) => other.user.role === "supervisor" && other.employee);
  const value = (record: Record<string, unknown> | undefined, name: string) => String(record?.[name] ?? "");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    onBusy(true);
    setError("");
    setErrors({});
    try {
      const input = readInput(new FormData(event.currentTarget), member);
      if (member) await updateStaff(request, member, input);
      else await createStaff(request, input);
      complete();
    } catch (failure) {
      const fieldErrors = failure instanceof ApiError ? failure.fieldErrors : {};
      setErrors(fieldErrors);
      setError(Object.keys(fieldErrors).length ? "راجع الحقول المحددة بالأحمر."
        : failure instanceof Error ? failure.message : "تعذّر حفظ بيانات الموظف.");
    } finally {
      pending.current = false;
      setSaving(false);
      onBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="staff-form">
      {error && <p className="notice" role="alert">{error}</p>}
      <fieldset className="form-section" disabled={saving}>
        <legend>بيانات الحساب</legend>
        <div className="form-grid">
          <Field label="الاسم الكامل" error={errors.name}>
            <input name="name" required maxLength={255} defaultValue={value(user, "name")} autoComplete="off" />
          </Field>
          <Field label="البريد الإلكتروني" error={errors.email}>
            <input name="email" type="email" dir="ltr" required maxLength={255} defaultValue={value(user, "email")} autoComplete="off" />
          </Field>
          {member ? (
            <Field label="الدور"><input value={roleNames[role] ?? role} readOnly /></Field>
          ) : (
            <Field label="الدور" error={errors.role}>
              <select name="role" required value={role} onChange={(event) => setRole(event.target.value)}>
                <option value="">اختر الدور</option>
                <option value="inspector">مفتش</option>
                <option value="supervisor">مشرف</option>
              </select>
            </Field>
          )}
          <Field label={member ? "كلمة مرور جديدة" : "كلمة المرور"} error={errors.password}
            hint={member ? "اتركها فارغة للإبقاء على كلمة المرور الحالية." : "8 أحرف على الأقل."}>
            <input name="password" type="password" dir="ltr" required={!member} minLength={8} autoComplete="new-password" />
          </Field>
          {member && !ownAccount && (
            <Field label="حالة الحساب" error={errors.is_active}>
              <select name="is_active" defaultValue={user?.is_active === false ? "false" : "true"}>
                <option value="true">نشط</option><option value="false">موقوف</option>
              </select>
            </Field>
          )}
          {member && (
            <Field label="يجب تغيير كلمة المرور عند الدخول" error={errors.must_change_password}>
              <select name="must_change_password" defaultValue={user?.must_change_password ? "true" : "false"}>
                <option value="true">نعم</option><option value="false">لا</option>
              </select>
            </Field>
          )}
        </div>
      </fieldset>

      <fieldset className="form-section" disabled={saving}>
        <legend>البيانات الوظيفية</legend>
        {!jobRequired && !employee && <p className="field-hint">حساب الأدمن لا يحتاج بيانات وظيفية. أكملها فقط عند الحاجة.</p>}
        <div className="form-grid">
          <Field label="الرقم الوظيفي" error={errors.employee_no}
            hint={employee ? "لا يتغير الرقم الوظيفي بعد إنشائه." : undefined}>
            <input name="employee_no" dir="ltr" maxLength={255} required={jobRequired && !employee}
              defaultValue={value(employee, "employee_no")} readOnly={Boolean(employee)} />
          </Field>
          <Field label="المسمى الوظيفي" error={errors.title}>
            <input name="title" maxLength={255} required={jobRequired || Boolean(employee)} defaultValue={value(employee, "title")} />
          </Field>
          <Field label="المنطقة" error={errors.region_id}>
            <select name="region_id" required={jobRequired || Boolean(employee)} defaultValue={value(employee, "region_id")}>
              <option value="">اختر المنطقة</option>
              {data.regions.map((region) => <option key={String(region.region_id)} value={String(region.region_id)}>{String(region.name)}</option>)}
            </select>
          </Field>
          {role === "inspector" && (
            <Field label="المشرف المباشر" error={errors.supervisor_no} hint="المشرف الذي يسند الزيارات لهذا المفتش.">
              <select name="supervisor_no" defaultValue={value(employee, "supervisor_no")}>
                <option value="">بدون مشرف</option>
                {supervisors.map((other) => (
                  <option key={String(other.employee?.employee_no)} value={String(other.employee?.employee_no)}>
                    {`${String(other.user.name)} (${String(other.employee?.employee_no)})`}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="رابط صورة الموظف" error={errors.photo_url}>
            <input name="photo_url" type="text" dir="ltr" maxLength={255} defaultValue={value(employee, "photo_url")} />
          </Field>
        </div>
        {!data.regions.length && <p className="field-error">لا توجد مناطق بعد. أضف منطقة من صفحة المناطق أولًا.</p>}
      </fieldset>

      <div className="modal-actions">
        <button type="submit" className="primary" disabled={saving}>{saving ? "جارٍ الحفظ…" : member ? "حفظ التعديلات" : "إضافة الموظف"}</button>
        <button type="button" disabled={saving} onClick={close}>إلغاء</button>
      </div>
    </form>
  );
}
