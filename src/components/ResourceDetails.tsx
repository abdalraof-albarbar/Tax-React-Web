import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import QRCode from "qrcode";
import { apiBaseUrl } from "../api";
import type { ApiRecord, ApiRequest, SignedInUser } from "../api";
import { googleMapsLink } from "../locationLink";
import { parseReportLocation } from "../reportLocation";
import { useNamedRows } from "../pages/useNamedRows";
import { getResource } from "../resourceApi";
import { displayValue } from "../resourceDisplay";
import { detailsColumns, recordId } from "../resources";
import type { ColumnDefinition, ResourceName } from "../resources";
import NamesNotice from "./NamesNotice";
import ReportAttachment from "./ReportAttachment";
import { Badge } from "./UI";
import type { ReportAttachmentResource } from "./ReportAttachment";
import ReportEvidence from "./ReportEvidence";
import VisitSteps from "./VisitSteps";

function privateFileColumn(resource: ResourceName, column: ColumnDefinition) {
  return (resource === "report-photos" && column.name === "photo_url")
    || (resource === "report-documents" && column.name === "document_url");
}

function attachmentUrl(value: string) {
  try {
    const absolute = /^[a-z][a-z\d+.-]*:/i.test(value);
    const origin = new URL(apiBaseUrl, window.location.origin).origin;
    const url = absolute ? new URL(value) : new URL(
      value.startsWith("/") || value.startsWith("storage/") ? value : `storage/${value}`, `${origin}/`,
    );
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
      && (!value.startsWith("/") || url.origin === origin) ? url.href : null;
  } catch {
    return null;
  }
}

export function ResourceValue({ row, column, resource, openAttachment, showCoordinates = false }: {
  row: ApiRecord;
  column: ColumnDefinition;
  resource: ResourceName;
  openAttachment?: () => void;
  showCoordinates?: boolean;
}) {
  if (privateFileColumn(resource, column)) {
    return openAttachment ? <button className="text-button" type="button" onClick={openAttachment}>معاينة</button> : null;
  }
  if (column.kind === "location") {
    const point = parseReportLocation(row[column.name]) ?? parseReportLocation(row);
    return point
      ? <a href={googleMapsLink(point)} target="_blank" rel="noreferrer" title={displayValue(row, column)}>
          {showCoordinates ? <bdi>{displayValue(row, column)}</bdi> : "على الخريطة"}
        </a>
      : <span className="muted">غير محدد</span>;
  }
  const value = displayValue(row, column);
  const isStatus = column.name === "status" || column.name === "risk_level";
  if (value && isStatus) return <Badge>{value}</Badge>;
  const href = value && column.kind === "link" ? attachmentUrl(value) : null;
  if (href) return <a href={href} target="_blank" rel="noreferrer">فتح الملف</a>;
  if (!value && column.emptyLabel) return <span className="muted">{column.emptyLabel}</span>;
  return <bdi>{value || "—"}</bdi>;
}

// A visit brings the number of its report, when it has one.
function reportIdOf(resource: ResourceName, data: ApiRecord) {
  if (resource === "reports") return recordId("reports", data);
  if (resource !== "visits" || !data.report) return "";
  return recordId("reports", data.report as ApiRecord);
}

function ReportQr({ value }: { value: string }) {
  const [image, setImage] = useState("");
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, { width: 145, margin: 1 }).then((url) => {
      if (active) setImage(url);
    }).catch(() => {});
    return () => { active = false; };
  }, [value]);
  return image ? <img className="qr" src={image} alt="رمز QR للمحضر" /> : null;
}

export default function ResourceDetails({ request, user, resource, id, initial, actions }: {
  request: ApiRequest;
  user: SignedInUser;
  resource: ResourceName;
  id: string;
  initial?: ApiRecord;
  // The buttons under the details. They get the newest record, so they follow its status.
  actions?: (record: ApiRecord) => ReactNode;
}) {
  const [record, setRecord] = useState(initial);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const isAdmin = user.role === "admin";
  const columns = useMemo(() => detailsColumns(resource, isAdmin), [resource, isAdmin]);
  const records = useMemo(() => record && [record], [record]);
  const named = useNamedRows(request, records, columns);
  const data = named.rows?.[0];
  // The extra details, such as notes, take no room when they are empty.
  const shownColumns = columns.filter((column) => {
    if (privateFileColumn(resource, column)) return false;
    return !column.detailsOnly || (data !== undefined && displayValue(data, column) !== "");
  });
  const reportId = data ? reportIdOf(resource, data) : "";
  const attachment: ReportAttachmentResource | null = resource === "report-photos" || resource === "report-documents" ? resource : null;

  useEffect(() => {
    const controller = new AbortController();
    getResource(request, resource, id, controller.signal).then((row) => {
      if (!controller.signal.aborted) setRecord(row);
    }, (failure: unknown) => {
      if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "تعذّر تحميل التفاصيل.");
    });
    return () => controller.abort();
  }, [request, resource, id, attempt]);

  return (
    <>
      {error && (
        <p className="notice no-print" role="alert">{error}{" "}
          <button className="text-button" onClick={() => { setError(""); setAttempt(attempt + 1); }}>إعادة المحاولة</button>
        </p>
      )}
      <NamesNotice error={named.error} onRetry={named.retry} />
      {!data && !error && <p role="status">جارٍ تحميل التفاصيل…</p>}
      {data && (
        <article className={resource === "reports" ? "print-report" : ""}>
          {resource === "reports" && (
            <div className="report-brand">
              <h3>محضر المعاينة <bdi>{recordId(resource, data)}</bdi></h3>
              {typeof data.qr_code === "string" && data.qr_code && <ReportQr key={data.qr_code} value={data.qr_code} />}
            </div>
          )}
          {resource === "visits" && <VisitSteps visit={data} />}
          <dl className="details resource-details">
            {shownColumns.map((column) => (
              <div key={column.name}><dt>{column.label}</dt><dd><ResourceValue row={data} column={column} resource={resource} showCoordinates={resource === "visits"} /></dd></div>
            ))}
          </dl>
          {reportId && <ReportEvidence key={reportId} request={request} reportId={reportId} />}
          {attachment && <ReportAttachment key={`${attachment}:${id}`} request={request} resource={attachment} id={id} />}
        </article>
      )}
      {data && resource === "reports" && <button className="no-print" onClick={() => window.print()}>طباعة / حفظ PDF</button>}
      {data && actions?.(data)}
    </>
  );
}
