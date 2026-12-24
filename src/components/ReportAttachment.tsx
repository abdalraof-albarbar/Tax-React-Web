import type { ApiRequest } from "../api";
import { resourcePath } from "../resourceApi";
import { usePrivateFile } from "./usePrivateFile";
import "../styles/report-attachment.css";

export type ReportAttachmentResource = "report-photos" | "report-documents";

export default function ReportAttachment({ request, resource, id }: {
  request: ApiRequest;
  resource: ReportAttachmentResource;
  id: string;
}) {
  const { file, error, retry } = usePrivateFile(request, `${resourcePath(resource, id)}/file`);

  if (error) {
    return (
      <p className="notice" role="alert">
        {error} <button className="text-button" type="button" onClick={retry}>إعادة المحاولة</button>
      </p>
    );
  }
  if (!file) return <p role="status">جارٍ تحميل المرفق…</p>;

  const filename = `${resource === "report-photos" ? "report-photo" : "report-document"}-${id}.${file.extension}`;
  return (
    <section className="report-attachment" aria-label="معاينة المرفق">
      {file.extension === "pdf" ? (
        <iframe src={file.url} title="معاينة مستند PDF" referrerPolicy="no-referrer" />
      ) : (
        <img src={file.url} alt="مرفق المحضر" />
      )}
      <a href={file.url} download={filename}>تنزيل الملف</a>
    </section>
  );
}
