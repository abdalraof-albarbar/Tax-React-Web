import { useState } from "react";
import type { ApiRequest } from "../api";
import { Badge, Empty, Icon } from "../components/UI";
import { recordId } from "../resources";
import type { Page } from "../types";
import LiveReportMap from "./LiveReportMap";
import OverviewPagination from "./OverviewPagination";
import { useOverviewResource } from "./useOverviewResource";

type Props = {
  page: "dashboard" | "statistics" | "map";
  request: ApiRequest;
  query: string;
  navigate: (page: Page) => void;
};

type ResourceState = ReturnType<typeof useOverviewResource>;

function LoadNotice({ state }: { state: ResourceState }) {
  if (state.loading) return <p className="notice" role="status">جارٍ تحميل البيانات…</p>;
  if (!state.error) return null;
  return (
    <div className="notice" role="alert">
      {state.error} <button className="text-button" onClick={state.reload}>إعادة المحاولة</button>
    </div>
  );
}

function DashboardOverview({ request, navigate }: Pick<Props, "request" | "navigate">) {
  const businesses = useOverviewResource(request, "businesses");
  const visits = useOverviewResource(request, "visits");
  const reports = useOverviewResource(request, "reports");
  const employees = useOverviewResource(request, "employees");
  const metrics = [
    { label: "الشركات والأنشطة", icon: "companies", color: "teal", state: businesses },
    { label: "الجولات الميدانية", icon: "tasks", color: "blue", state: visits },
    { label: "المحاضر", icon: "reports", color: "orange", state: reports },
    { label: "الموظفون", icon: "inspectors", color: "purple", state: employees },
  ];
  const reportRows = reports.data?.rows.slice(0, 4) ?? [];

  return (
    <>
      <div className="stats">
        {metrics.map(({ label, icon, color, state }) => (
          <div key={label} className="stat">
            <span className={`stat-icon ${color}`}><Icon name={icon} size={23} /></span>
            <p>{label}</p>
            <strong>{state.data?.total.toLocaleString("ar-LY") ?? "—"}</strong>
            {state.loading && <small role="status">جارٍ التحميل…</small>}
            {state.error && (
              <>
                <small>تعذّر تحميل الإجمالي</small>
                <button className="text-button" aria-label={`إعادة تحميل إجمالي ${label}`} onClick={state.reload}>
                  إعادة المحاولة
                </button>
              </>
            )}
          </div>
        ))}
      </div>
      <section className="panel">
        <div className="toolbar">
          <h3>المحاضر الواردة</h3>
          <button className="text-button" onClick={() => navigate("reports")}>عرض كل المحاضر ←</button>
        </div>
        <LoadNotice state={reports} />
        {reports.data && (
          <div className="table-wrap">
            {reportRows.length ? (
              <table>
                <thead>
                  <tr><th>رقم المحضر</th><th>رقم الجولة</th><th>وقت المعاينة</th><th>الحالة</th></tr>
                </thead>
                <tbody>
                  {reportRows.map((report) => (
                    <tr key={recordId("reports", report)}>
                      <td>{recordId("reports", report)}</td>
                      <td>{String(report.visit_id ?? "—")}</td>
                      <td dir="ltr">{String(report.report_time ?? "—").replace("T", " ")}</td>
                      <td><Badge>{String(report.status ?? "—")}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <Empty />}
          </div>
        )}
      </section>
    </>
  );
}

function StatusDistribution({ request, resource, title }: {
  request: ApiRequest;
  resource: "visits" | "reports";
  title: string;
}) {
  const [page, setPage] = useState(1);
  const state = useOverviewResource(request, resource, page);
  const { data } = state;
  const counts = new Map<string, number>();
  for (const row of data?.rows ?? []) {
    const status = typeof row.status === "string" && row.status.trim() ? row.status : "حالة غير محددة";
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }

  return (
    <section className="panel">
      <div className="toolbar">
        <h3>{title}</h3>
        {data && <span className="muted">الإجمالي {data.total.toLocaleString("ar-LY")}</span>}
      </div>
      <LoadNotice state={state} />
      {data && (
        <>
          {counts.size ? (
            <div className="violation-list">
              {[...counts].map(([status, count]) => (
                <div key={status}>
                  <span>{status}</span>
                  <progress aria-label={status} value={count} max={data.rows.length} />
                  <strong>{count.toLocaleString("ar-LY")}</strong>
                </div>
              ))}
            </div>
          ) : <Empty />}
          {data.lastPage > 1 && (
            <p className="chart-note">توزيع الحالات في الصفحة الحالية.</p>
          )}
          <OverviewPagination label={title} page={data.page} lastPage={data.lastPage} onChange={setPage} />
        </>
      )}
    </section>
  );
}

export default function LiveOverview({ page, request, query, navigate }: Props) {
  if (page === "map") return <LiveReportMap request={request} query={query} />;
  if (page === "dashboard") return <DashboardOverview request={request} navigate={navigate} />;
  return (
    <>
      <StatusDistribution request={request} resource="visits" title="توزيع حالات الجولات" />
      <StatusDistribution request={request} resource="reports" title="توزيع حالات المحاضر" />
    </>
  );
}
