import { useEffect, useRef, useState } from "react";
import type { ApiRequest, SignedInUser } from "../api";
import { displayValue } from "../resourceDisplay";
import { deleteStaff, loadStaff } from "../staffApi";
import type { StaffData, StaffMember } from "../staffApi";
import EmployeePhoto from "../components/EmployeePhoto";
import RowActions from "../components/RowActions";
import SearchField from "../components/SearchField";
import { Badge, Empty, Icon, Modal, TableSkeleton } from "../components/UI";
import StaffForm from "./StaffForm";
import "../styles/staff.css";

type Dialog = { kind: "create" } | { kind: "edit" | "delete" | "view"; member: StaffMember };
type RoleFilter = "" | "admin" | "supervisor" | "inspector";
type Loaded = { attempt: number; data?: StaffData; error?: string };

const roleNames: Record<string, string> = { admin: "أدمن", supervisor: "مشرف", inspector: "مفتش" };
const filters: { id: RoleFilter; label: string }[] = [
  { id: "", label: "الكل" }, { id: "supervisor", label: "المشرفون" }, { id: "inspector", label: "المفتشون" }, { id: "admin", label: "الأدمن" },
];

function textOf(value: unknown) {
  return value === null || value === undefined ? "" : String(value);
}

export default function StaffPanel({ request, user }: { request: ApiRequest; user: SignedInUser }) {
  const isAdmin = user.role === "admin";
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [loaded, setLoaded] = useState<Loaded>();
  const [filter, setFilter] = useState<RoleFilter>("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const removing = useRef(false);
  const current = loaded?.attempt === attempt ? loaded : undefined;
  const data = current?.data;

  useEffect(() => {
    const controller = new AbortController();
    loadStaff(request, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setLoaded({ attempt, data: result }); },
      (failure: unknown) => {
        if (!controller.signal.aborted) setLoaded({ attempt, error: failure instanceof Error ? failure.message : "تعذّر تحميل الموظفين." });
      },
    );
    return () => controller.abort();
  }, [request, attempt]);

  const regionName = (id: unknown) => textOf(data?.regions.find((region) => textOf(region.region_id) === textOf(id))?.name);
  const supervisorName = (employeeNo: unknown) => {
    const found = data?.members.find((other) => other.employee && textOf(other.employee.employee_no) === textOf(employeeNo));
    return found ? textOf(found.user.name) : textOf(employeeNo);
  };

  const search = query.trim().toLocaleLowerCase("ar-LY");
  const members = (data?.members ?? []).filter((member) => (!filter || member.user.role === filter)
    && [member.user.name, member.user.email, member.employee?.employee_no, member.employee?.title]
      .some((value) => textOf(value).toLocaleLowerCase("ar-LY").includes(search)));

  function complete() {
    setDialog(null);
    setAttempt((previous) => previous + 1);
  }

  async function remove(member: StaffMember) {
    if (removing.current) return;
    removing.current = true;
    setBusy(true);
    setDeleteError("");
    try {
      await deleteStaff(request, member);
      complete();
    } catch (failure) {
      setDeleteError(failure instanceof Error ? failure.message : "تعذّر حذف الموظف.");
    } finally {
      removing.current = false;
      setBusy(false);
    }
  }

  function openDelete(member: StaffMember) {
    setDeleteError("");
    setDialog({ kind: "delete", member });
  }

  const close = () => { if (!busy) setDialog(null); };
  const own = (member: StaffMember) => textOf(member.user.id) === String(user.id);

  return (
    <>
      <section className="panel">
        <div className="toolbar resource-toolbar">
          <div>
            <h1>{isAdmin ? "الموظفون والحسابات" : "فريقي"}{data && <span className="count">{data.members.length.toLocaleString("ar-LY")}</span>}</h1>
            {!isAdmin && <p className="muted">المفتشون الذين تشرف عليهم. للعرض فقط.</p>}
          </div>
          <SearchField value={query} onChange={setQuery} />
          {isAdmin && <button className="primary" onClick={() => setDialog({ kind: "create" })}><Icon name="plus" /> إضافة موظف</button>}
        </div>
        {isAdmin && (
          <div className="filter-chips" role="group" aria-label="تصفية حسب الدور">
            {filters.map((item) => (
              <button key={item.id || "all"} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>{item.label}</button>
            ))}
          </div>
        )}
        {!current && <TableSkeleton columns={6} />}
        {current?.error && (
          <p className="notice" role="alert">{current.error} <button className="text-button" onClick={() => setAttempt(attempt + 1)}>إعادة المحاولة</button></p>
        )}
        {data && (members.length ? (
          <div className="table-wrap records">
            <table>
              <thead>
                <tr>
                  <th scope="col">الموظف</th><th scope="col">الدور</th><th scope="col">الرقم الوظيفي</th>
                  <th scope="col">المسمى والمنطقة</th><th scope="col">المشرف المباشر</th><th scope="col">الحساب</th>
                  <th scope="col"><span className="sr-only">الإجراءات</span></th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const { user: account, employee } = member;
                  const name = textOf(account.name);
                  return (
                    <tr key={textOf(account.id)}>
                      <td className="cell-lead">
                        <div className="person-cell">
                          <span className="avatar soft" aria-hidden="true">{name.slice(0, 1)}</span>
                          <div><strong>{name}</strong><small dir="ltr">{textOf(account.email)}</small></div>
                        </div>
                      </td>
                      <td data-label="الدور"><span className={`role-tag ${textOf(account.role)}`}>{roleNames[textOf(account.role)] ?? textOf(account.role)}</span></td>
                      <td data-label="الرقم الوظيفي">{employee ? <bdi>{textOf(employee.employee_no)}</bdi> : <span className="muted">بلا ملف وظيفي</span>}</td>
                      <td data-label="المسمى والمنطقة">{employee ? <><strong>{textOf(employee.title)}</strong><small>{regionName(employee.region_id)}</small></> : "—"}</td>
                      <td data-label="المشرف المباشر">{employee?.supervisor_no ? supervisorName(employee.supervisor_no) : "—"}</td>
                      <td data-label="الحساب"><Badge>{account.is_active === false ? "موقوف" : "نشط"}</Badge></td>
                      <td>
                        <RowActions
                          label={name}
                          onView={() => setDialog({ kind: "view", member })}
                          onEdit={isAdmin ? () => setDialog({ kind: "edit", member }) : undefined}
                          onDelete={isAdmin && !own(member) ? () => openDelete(member) : undefined}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <Empty />)}
      </section>

      {dialog?.kind === "view" && (
        <Modal icon="inspectors" title={`بيانات ${textOf(dialog.member.user.name)}`} close={close}>
          {Boolean(dialog.member.employee?.photo_url) && (
            <EmployeePhoto request={request} employeeNo={textOf(dialog.member.employee?.employee_no)} name={textOf(dialog.member.user.name)} />
          )}
          <dl className="details resource-details">
            {[
              ["البريد الإلكتروني", textOf(dialog.member.user.email)],
              ["الدور", roleNames[textOf(dialog.member.user.role)] ?? ""],
              ["الحساب", dialog.member.user.is_active === false ? "موقوف" : "نشط"],
              ["آخر تسجيل دخول", displayValue(dialog.member.user, { name: "last_login_at", label: "", kind: "datetime" }) || "لم يسجّل الدخول بعد"],
              ["الرقم الوظيفي", textOf(dialog.member.employee?.employee_no) || "—"],
              ["المسمى الوظيفي", textOf(dialog.member.employee?.title) || "—"],
              ["المنطقة", regionName(dialog.member.employee?.region_id) || "—"],
              ["المشرف المباشر", dialog.member.employee?.supervisor_no ? supervisorName(dialog.member.employee.supervisor_no) : "—"],
            ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>)}
          </dl>
        </Modal>
      )}
      {data && (dialog?.kind === "create" || dialog?.kind === "edit") && (
        <Modal icon="inspectors" title={dialog.kind === "edit" ? "تعديل بيانات الموظف" : "إضافة موظف"} close={close}>
          <StaffForm request={request} data={data} member={dialog.kind === "edit" ? dialog.member : undefined}
            ownAccount={dialog.kind === "edit" && own(dialog.member)} onBusy={setBusy} complete={complete} close={close} />
        </Modal>
      )}
      {dialog?.kind === "delete" && (
        <Modal title="حذف موظف" close={close}>
          {deleteError && <p className="notice" role="alert">{deleteError}</p>}
          <p>سيُحذف حساب <bdi>{textOf(dialog.member.user.name)}</bdi> وبياناته الوظيفية. إذا كانت له زيارات، أوقف حسابه بدل حذفه.</p>
          <div className="modal-actions">
            <button className="danger" disabled={busy} onClick={() => { void remove(dialog.member); }}>{busy ? "جارٍ الحذف…" : "تأكيد الحذف"}</button>
            <button disabled={busy} onClick={close}>إلغاء</button>
          </div>
        </Modal>
      )}
    </>
  );
}
