import { useRef, useState } from "react";
import type { ApiRecord, ApiRequest, SignedInUser } from "../api";
import ResourceDetails, { ResourceValue } from "../components/ResourceDetails";
import ResourceForm from "../components/ResourceForm";
import { Empty, Icon, Modal, TableSkeleton } from "../components/UI";
import { resourcePath } from "../resourceApi";
import { displayValue } from "../resourceDisplay";
import { recordId, recordLabel, resourceDefinitions } from "../resources";
import type { ResourceName } from "../resources";
import OverviewPagination from "./OverviewPagination";
import { useOverviewResource } from "./useOverviewResource";

const icons: Partial<Record<ResourceName, string>> = {
  regions: "regions", businesses: "companies", "activity-types": "companies", visits: "tasks",
};

type Dialog = { kind: "create" } | { kind: "edit" | "delete"; row: ApiRecord } | { kind: "view"; id: string; row?: ApiRecord };

export default function ResourcePanel({ resource, request, user, query, initialId }: {
  resource: ResourceName;
  request: ApiRequest;
  user: SignedInUser;
  query: string;
  initialId?: string;
}) {
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog | null>(() => initialId ? { kind: "view", id: initialId } : null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const removing = useRef(false);
  const { data, error, loading, reload } = useOverviewResource(request, resource, page);
  const definition = resourceDefinitions[resource];
  const icon = icons[resource] ?? "reports";
  const isAdmin = user.role === "admin";
  const canCreate = definition.access !== "read" && (isAdmin || definition.access === undefined);
  const canEdit = definition.access !== "read" && (isAdmin || definition.access !== "admin");
  const canDelete = canCreate;
  const search = query.trim().toLocaleLowerCase("ar-LY");
  const rows = (data?.rows ?? []).filter((row) => definition.columns.some((column) =>
    displayValue(row, column).toLocaleLowerCase("ar-LY").includes(search)
    || String(row[column.name] ?? "").toLocaleLowerCase("ar-LY").includes(search)));

  function ownAccount(row: ApiRecord) {
    return resource === "users" && recordId(resource, row) === String(user.id);
  }

  function complete() {
    setDialog(null);
    reload();
  }

  async function remove(row: ApiRecord) {
    if (removing.current) return;
    removing.current = true;
    setBusy(true);
    setDeleteError("");
    try {
      await request(resourcePath(resource, recordId(resource, row)), { method: "DELETE" });
      if (data?.rows.length === 1 && page > 1) setPage(page - 1);
      complete();
    } catch (failure) {
      setDeleteError(failure instanceof Error ? failure.message : "تعذّر حذف السجل.");
    } finally {
      removing.current = false;
      setBusy(false);
    }
  }

  const close = () => { if (!busy) setDialog(null); };

  return (
    <>
      <section className="panel">
      <div className="toolbar resource-toolbar">
        <div>
          <h2>{definition.title}{data && <span className="count">{data.total.toLocaleString("ar-LY")}</span>}</h2>
          {!canCreate && !canEdit && <p className="muted">العرض فقط</p>}
          {search && data && <p className="muted">البحث في الصفحة الحالية</p>}
        </div>
        {canCreate && <button className="primary" onClick={() => setDialog({ kind: "create" })}>
          <Icon name="plus" /> إضافة {definition.singular}
        </button>}
      </div>
      {loading && <TableSkeleton columns={Math.min(definition.columns.length, 6)} />}
      {error && <p className="notice" role="alert">{error} <button className="text-button" onClick={reload}>إعادة المحاولة</button></p>}
      {data && (rows.length ? (
        <div className="table-wrap records">
          <table>
            <thead><tr>{definition.columns.map((column) => <th key={column.name} scope="col">{column.label}</th>)}<th scope="col"><span className="sr-only">الإجراءات</span></th></tr></thead>
            <tbody>
              {rows.map((row) => {
                const id = recordId(resource, row);
                const label = recordLabel(resource, row);
                return (
                  <tr key={id}>
                    {definition.columns.map((column) => <td key={column.name} data-label={column.label}
                      className={column.name === "name" ? "cell-text cell-lead" : column.reference ? "cell-text" : undefined}><ResourceValue row={row} column={column}
                      resource={resource} openAttachment={() => setDialog({ kind: "view", id, row })} /></td>)}
                    <td><div className="row-actions">
                      <button className="icon-button" aria-label={`تفاصيل ${label}`} title="التفاصيل" onClick={() => setDialog({ kind: "view", id, row })}><Icon name="eye" size={18} /></button>
                      {canEdit && <button className="icon-button" aria-label={`تعديل ${label}`} title="تعديل" onClick={() => setDialog({ kind: "edit", row })}><Icon name="edit" size={18} /></button>}
                      {canDelete && !ownAccount(row) && <button className="icon-button danger" aria-label={`حذف ${label}`} title="حذف" onClick={() => {
                        setDeleteError("");
                        setDialog({ kind: "delete", row });
                      }}><Icon name="trash" size={18} /></button>}
                    </div></td>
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
        <Modal icon={icon} title={`تفاصيل ${definition.singular}`} close={close}>
          <ResourceDetails request={request} resource={resource} id={dialog.id} initial={dialog.row} />
        </Modal>
      )}
      {(dialog?.kind === "edit" || dialog?.kind === "create") && (
        <Modal icon={icon} title={`${dialog.kind === "edit" ? "تعديل" : "إضافة"} ${definition.singular}`} close={close}>
          <ResourceForm request={request} user={user} resource={resource} row={dialog.kind === "edit" ? dialog.row : undefined}
            ownAccount={dialog.kind === "edit" && ownAccount(dialog.row)} onBusy={setBusy} close={close} complete={complete} />
        </Modal>
      )}
      {dialog?.kind === "delete" && (
        <Modal title={`حذف ${definition.singular}`} close={close}>
          {deleteError && <p className="notice" role="alert">{deleteError}</p>}
          <p>هل تريد حذف <bdi>{recordLabel(resource, dialog.row)}</bdi>؟</p>
          <div className="modal-actions">
            <button className="danger" disabled={busy} onClick={() => { void remove(dialog.row); }}>{busy ? "جارٍ الحذف…" : "تأكيد الحذف"}</button>
            <button disabled={busy} onClick={close}>إلغاء</button>
          </div>
        </Modal>
      )}
    </>
  );
}
