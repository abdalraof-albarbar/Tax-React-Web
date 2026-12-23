import { useMemo, useState } from "react";
import type { ApiRecord, ApiRequest, SignedInUser } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import NamesNotice from "../components/NamesNotice";
import ResourceDetails, { ResourceValue } from "../components/ResourceDetails";
import ResourceForm from "../components/ResourceForm";
import RowActions from "../components/RowActions";
import SearchField from "../components/SearchField";
import { Empty, Icon, Modal, TableSkeleton } from "../components/UI";
import { resourcePath } from "../resourceApi";
import { displayValue } from "../resourceDisplay";
import { recordId, recordLabel, resourceDefinitions, tableColumns } from "../resources";
import type { ResourceName } from "../resources";
import { canAssignVisit, canCancelVisit, canDeleteVisit, canEditVisit, canReviewVisit } from "../visitStatus";
import { cellClass } from "./cellClass";
import OverviewPagination from "./OverviewPagination";
import { useNamedRows } from "./useNamedRows";
import { useOverviewResource } from "./useOverviewResource";
import VisitActionDialog from "./VisitActionDialog";
import type { VisitAction } from "./VisitActionDialog";

const icons: Partial<Record<ResourceName, string>> = {
  regions: "regions",
  businesses: "companies",
  "activity-types": "companies",
  visits: "tasks",
};

type Dialog =
  | { kind: "create" }
  | { kind: "edit" | "delete"; row: ApiRecord }
  | { kind: "visit"; action: VisitAction; row: ApiRecord }
  | { kind: "view"; id: string; row?: ApiRecord };

export default function ResourcePanel({ resource, request, user, initialId }: {
  resource: ResourceName;
  request: ApiRequest;
  user: SignedInUser;
  initialId?: string;
}) {
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(() => initialId ? { kind: "view", id: initialId } : null);
  const [busy, setBusy] = useState(false);
  const { data, error, loading, reload } = useOverviewResource(request, resource, page);
  const definition = resourceDefinitions[resource];
  const isAdmin = user.role === "admin";
  const columns = useMemo(() => tableColumns(resource, isAdmin), [resource, isAdmin]);
  const named = useNamedRows(request, data?.rows, columns);
  const icon = icons[resource] ?? "reports";
  const isVisits = resource === "visits";
  const canWrite = isAdmin || definition.access === "team";
  const search = query.trim().toLocaleLowerCase("ar-LY");
  const rows = (named.rows ?? []).filter((row) => columns.some((column) =>
    displayValue(row, column).toLocaleLowerCase("ar-LY").includes(search)
    || String(row[column.name] ?? "").toLocaleLowerCase("ar-LY").includes(search)));

  function ownAccount(row: ApiRecord) {
    return resource === "users" && recordId(resource, row) === String(user.id);
  }

  function canEdit(row: ApiRecord) {
    if (!canWrite || definition.noEdit || row.deleted_at) return false;
    return !isVisits || canEditVisit(row);
  }

  function canCancel(row: ApiRecord) {
    return isVisits && canWrite && canCancelVisit(row);
  }

  function canAssign(row: ApiRecord) {
    return isVisits && canWrite && canAssignVisit(row);
  }

  function canReview(row: ApiRecord) {
    return isVisits && canWrite && canReviewVisit(row);
  }

  // The admin deletes. A supervisor deletes only photos and documents of reports, and cancels a visit instead.
  // The admin still sees a deleted photo in the list, with its date.
  function canDelete(row: ApiRecord) {
    const mayDelete = isAdmin || definition.supervisorDeletes;
    if (!mayDelete || row.deleted_at || ownAccount(row)) return false;
    return !isVisits || canDeleteVisit(row);
  }

  function complete() {
    setDialog(null);
    reload();
  }

  async function remove(row: ApiRecord) {
    await request(resourcePath(resource, recordId(resource, row)), { method: "DELETE" });
    if (data?.rows.length === 1 && page > 1) setPage(page - 1);
    complete();
  }

  function detailsActions(row: ApiRecord) {
    const openAction = (action: VisitAction) => setDialog({ kind: "visit", action, row });
    if (!canReview(row) && !canAssign(row) && !canEdit(row) && !canCancel(row)) return null;
    return (
      <div className="modal-actions">
        {canReview(row) && (
          <>
            <button className="primary" onClick={() => openAction("approve")}>
              <Icon name="check" size={18} /> اعتماد المحضر
            </button>
            <button onClick={() => openAction("reject")}>إرجاع للتصحيح</button>
          </>
        )}
        {canAssign(row) && (
          <button className="primary" onClick={() => openAction("assign")}>
            <Icon name="inspectors" size={18} /> تعيين مفتش
          </button>
        )}
        {canEdit(row) && (
          <button className={canAssign(row) ? undefined : "primary"} onClick={() => setDialog({ kind: "edit", row })}>
            <Icon name="edit" size={18} /> تعديل
          </button>
        )}
        {canCancel(row) && (
          <button onClick={() => openAction("cancel")}>
            <Icon name="cancel" size={18} /> إلغاء الزيارة
          </button>
        )}
      </div>
    );
  }

  const close = () => { if (!busy) setDialog(null); };

  return (
    <>
      <section className="panel">
      <div className="toolbar resource-toolbar">
        <div>
          <h1>{definition.title}{data && <span className="count">{data.total.toLocaleString("ar-LY")}</span>}</h1>
          {!canWrite && !definition.supervisorDeletes && <p className="muted">العرض فقط</p>}
          {search && data && <p className="muted">البحث في الصفحة الحالية</p>}
        </div>
        <SearchField value={query} onChange={setQuery} />
        {canWrite && <button className="primary" onClick={() => setDialog({ kind: "create" })}>
          <Icon name="plus" /> إضافة {definition.singular}
        </button>}
      </div>
      {loading && <TableSkeleton columns={Math.min(columns.length, 6)} />}
      {error && <p className="notice" role="alert">{error} <button className="text-button" onClick={reload}>إعادة المحاولة</button></p>}
      <NamesNotice error={named.error} onRetry={named.retry} />
      {data && (rows.length ? (
        <div className="table-wrap records">
          <table>
            <thead>
              <tr>
                {columns.map((column) => <th key={column.name} scope="col">{column.label}</th>)}
                <th scope="col"><span className="sr-only">الإجراءات</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const id = recordId(resource, row);
                const label = recordLabel(resource, row);
                const openDetails = () => setDialog({ kind: "view", id, row });
                const openEdit = () => setDialog({ kind: "edit", row });
                const openCancel = () => setDialog({ kind: "visit", action: "cancel", row });
                const openAssign = () => setDialog({ kind: "visit", action: "assign", row });
                const openDelete = () => setDialog({ kind: "delete", row });
                return (
                  <tr key={id}>
                    {columns.map((column) => (
                      <td key={column.name} data-label={column.label} className={cellClass(resource, column)}>
                        <ResourceValue row={row} column={column} resource={resource} openAttachment={openDetails} />
                      </td>
                    ))}
                    <td>
                      <RowActions
                        label={label}
                        onView={openDetails}
                        onReview={canReview(row) ? openDetails : undefined}
                        onAssign={canAssign(row) ? openAssign : undefined}
                        onEdit={canEdit(row) ? openEdit : undefined}
                        onCancel={canCancel(row) ? openCancel : undefined}
                        onDelete={canDelete(row) ? openDelete : undefined}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <Empty />)}
      {data && <OverviewPagination label={`صفحات ${definition.title}`} page={data.page} lastPage={data.lastPage} onChange={setPage} />}
      </section>
      {dialog?.kind === "view" && (
        <Modal icon={icon} title={dialog.row ? recordLabel(resource, dialog.row) : `${definition.singular} ${dialog.id}`} close={close}>
          <ResourceDetails request={request} user={user} resource={resource} id={dialog.id} initial={dialog.row}
            actions={detailsActions} />
        </Modal>
      )}
      {(dialog?.kind === "edit" || dialog?.kind === "create") && (
        <Modal icon={icon} title={`${dialog.kind === "edit" ? "تعديل" : "إضافة"} ${definition.singular}`} close={close}>
          <ResourceForm request={request} user={user} resource={resource} row={dialog.kind === "edit" ? dialog.row : undefined}
            ownAccount={dialog.kind === "edit" && ownAccount(dialog.row)} onBusy={setBusy} close={close} complete={complete} />
        </Modal>
      )}
      {dialog?.kind === "visit" && (
        <VisitActionDialog action={dialog.action} visit={dialog.row} request={request} close={close} complete={complete} />
      )}
      {dialog?.kind === "delete" && (
        <ConfirmDialog title={`حذف ${definition.singular}`} confirmLabel="تأكيد الحذف" busyLabel="جارٍ الحذف…"
          action={() => remove(dialog.row)} close={close}>
          <p>هل تريد حذف <bdi>{recordLabel(resource, dialog.row)}</bdi>؟</p>
        </ConfirmDialog>
      )}
    </>
  );
}
