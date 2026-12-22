import { useEffect, useState } from "react";
import type { ApiRequest } from "../api";
import { resourcePath } from "../resourceApi";
import "../styles/report-attachment.css";

export type ReportAttachmentResource = "report-photos" | "report-documents";

const extensions = new Map([
  ["application/pdf", "pdf"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
]);

type FileResult = {
  request: ApiRequest;
  attempt: number;
} & ({ url: string; extension: string } | { error: string });

export default function ReportAttachment({ request, resource, id }: {
  request: ApiRequest;
  resource: ReportAttachmentResource;
  id: string;
}) {
  const [attempt, setAttempt] = useState(1);
  const [result, setResult] = useState<FileResult | null>(null);
  const current = result?.request === request && result.attempt === attempt ? result : null;

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";

    request<Blob>(`${resourcePath(resource, id)}/file`, { responseType: "blob", signal: controller.signal }).then((file) => {
      if (controller.signal.aborted) return;
      if (!file.size) throw new Error("أعاد الخادم ملفًا فارغًا.");
      const extension = extensions.get(file.type.split(";", 1)[0]);
      if (!extension) throw new Error("صيغة هذا المرفق غير مدعومة.");

      objectUrl = URL.createObjectURL(file);
      setResult({ request, attempt, url: objectUrl, extension });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setResult({ request, attempt, error: error instanceof Error ? error.message : "تعذّر تحميل المرفق." });
      }
    });

    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attempt, id, request, resource]);

  if (!current) return <p role="status">جارٍ تحميل المرفق…</p>;
  if ("error" in current) {
    return (
      <p className="notice" role="alert">
        {current.error}{" "}
        <button className="text-button" type="button" onClick={() => setAttempt((previous) => previous + 1)}>إعادة المحاولة</button>
      </p>
    );
  }

  const filename = `${resource === "report-photos" ? "report-photo" : "report-document"}-${id}.${current.extension}`;
  return (
    <section className="report-attachment" aria-label="معاينة المرفق">
      {current.extension === "pdf" ? (
        <iframe src={current.url} title="معاينة مستند PDF" referrerPolicy="no-referrer" />
      ) : (
        <img src={current.url} alt="مرفق المحضر" />
      )}
      <a href={current.url} download={filename}>تنزيل الملف</a>
    </section>
  );
}
