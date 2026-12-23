import type { ApiRequest } from "../api";
import { useAllRecords } from "../pages/useAllRecords";
import { recordId } from "../resources";
import ReportAttachment from "./ReportAttachment";
import type { ReportAttachmentResource } from "./ReportAttachment";
import "../styles/report-evidence.css";

const titles: Record<ReportAttachmentResource, string> = {
  "report-photos": "الصور",
  "report-documents": "المستندات",
};

// The files of one report. Laravel cannot list them by report yet, so the whole list is read
// and the files of the other reports are left out: problems/023 in Tax-backend.
function EvidenceFiles({ request, resource, reportId }: {
  request: ApiRequest;
  resource: ReportAttachmentResource;
  reportId: string;
}) {
  const { data, error, reload } = useAllRecords(request, resource);
  const files = (data?.rows ?? []).filter((file) => String(file.report_id) === reportId && !file.deleted_at);
  const incomplete = data && data.rows.length < data.total;

  return (
    <section aria-label={titles[resource]}>
      <h3>{titles[resource]}{data && <span className="count">{files.length.toLocaleString("ar-LY")}</span>}</h3>
      {error && (
        <p className="notice" role="alert">{error} <button className="text-button" type="button" onClick={reload}>إعادة المحاولة</button></p>
      )}
      {!data && !error && <p className="muted" role="status">جارٍ التحميل…</p>}
      {incomplete && <p className="notice">القائمة طويلة ولم تُقرأ كاملة، فقد توجد ملفات أخرى لهذا المحضر.</p>}
      {data && !files.length && !incomplete && <p className="muted">لا يوجد شيء مرفق.</p>}
      {files.map((file) => {
        const id = recordId(resource, file);
        return <ReportAttachment key={id} request={request} resource={resource} id={id} />;
      })}
    </section>
  );
}

// What the inspector attached, so the supervisor can look at it before accepting the report.
export default function ReportEvidence({ request, reportId }: { request: ApiRequest; reportId: string }) {
  return (
    <div className="report-evidence no-print">
      <EvidenceFiles request={request} resource="report-photos" reportId={reportId} />
      <EvidenceFiles request={request} resource="report-documents" reportId={reportId} />
    </div>
  );
}
