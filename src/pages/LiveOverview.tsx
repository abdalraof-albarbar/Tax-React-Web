import { useState } from "react";
import type { ApiRequest, SignedInUser } from "../api";
import { Badge, Empty, Icon } from "../components/UI";
import { recordId } from "../resources";
import type { Page } from "../types";
import LiveReportMap from "./LiveReportMap";
import OverviewPagination from "./OverviewPagination";
import { useOverviewResource } from "./useOverviewResource";
import "../styles/overview-loading.css";

type RecentResource = "visits" | "reports";

type Props = {
  page: "dashboard" | "statistics" | "map";
  request: ApiRequest;
  query: string;
  navigate: (page: Page) => void;
  role: SignedInUser["role"];
  openRecord: (resource: RecentResource, id: string) => void;
};

type ResourceState = ReturnType<typeof useOverviewResource>;

function LoadNotice({ state }: { state: ResourceState }) {
  if (state.loading) return (
    <div className="overview-skeleton-rows" role="status" aria-label="جارٍ تحميل البيانات">
      <span className="overview-skeleton" />
      <span className="overview-skeleton" />
    </div>
  );
  if (!state.error) return null;
  return (
    <div className="notice" role="alert">
      {state.error} <button className="text-button" onClick={state.reload}>إعادة المحاولة</button>
    </div>
  );
}

function DashboardOverview({ request, navigate, role, openRecord }: Pick<Props, "request" | "navigate" | "role" | "openRecord">) {
  const businesses = useOverviewResource(request, "businesses");
  const visits = useOverviewResource(request, "visits");
  const reports = useOverviewResource(request, "reports");
  const isAdmin = role === "admin";
  const employees = useOverviewResource(request, isAdmin ? "employees" : null);
  const metrics = [
    { label: "الشركات والأنشطة", icon: "companies", color: "teal", state: businesses },
    { label: isAdmin ? "الجولات الميدانية" : "جولات الفريق", icon: "tasks", color: "blue", state: visits },
    { label: isAdmin ? "المحاضر" : "محاضر الفريق", icon: "reports", color: "orange", state: reports },
    ...(isAdmin ? [{ label: "الموظفون", icon: "inspectors", color: "purple", state: employees }] : []),
  ];

  return (
    <>
      <div className={isAdmin ? "stats" : "stats overview-team-stats"}>
        {metrics.map(({ label, icon, color, state }) => (
          <div key={label} className="stat">
            <span className={`stat-icon ${color}`}><Icon name={icon} size={23} /></span>
            <p>{label}</p>
            {state.loading ? (
              <span role="status" aria-label={`جارٍ تحميل إجمالي ${label}`} className="overview-skeleton overview-skeleton-total" />
            ) : <strong>{state.data?.total.toLocaleString("ar-LY") ?? "—"}</strong>}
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
      <div className="overview-records">
        <RecentRecords resource="visits" request={request} firstPage={visits} openRecord={openRecord} openList={() => navigate("tasks")} />
        <RecentRecords resource="reports" request={request} firstPage={reports} openRecord={openRecord} openList={() => navigate("reports")} />
      </div>
    </>
  );
}

function RecentRecords({ resource, request, firstPage, openRecord, openList }: {
  resource: RecentResource;
  request: ApiRequest;
  firstPage: ResourceState;
  openRecord: Props["openRecord"];
  openList: () => void;
}) {
  const lastPage = firstPage.data?.lastPage ?? 1;
  const finalPage = useOverviewResource(request, lastPage > 1 ? resource : null, lastPage);
  const state = lastPage > 1 ? finalPage : firstPage;
  const loading = firstPage.loading || state.loading;
  const invalidPage = state.data && (state.data.page !== lastPage || state.data.lastPage !== lastPage);
  // Laravel lists both resources by ascending database ID, with the latest IDs on the last page.
  const rows = state.data?.rows.slice(-4).reverse() ?? [];
  const isVisit = resource === "visits";
  const noun = isVisit ? "الجولات" : "المحاضر";
  const singular = isVisit ? "الجولة" : "المحضر";

  return (
    <section className="panel" aria-busy={loading}>
      <div className="toolbar">
        <h3>آخر {noun} حسب رقم السجل</h3>
        <button type="button" className="text-button" onClick={openList}>عرض {noun} ←</button>
      </div>
      {loading ? (
        <div className="overview-skeleton-rows" role="status" aria-label={`جارٍ تحميل ${noun}`}>
          <span className="overview-skeleton" /><span className="overview-skeleton" /><span className="overview-skeleton" />
        </div>
      ) : invalidPage ? (
        <div className="notice" role="alert">
          تغيّرت صفحات {noun} أثناء التحميل. <button type="button" className="text-button" onClick={() => { firstPage.reload(); finalPage.reload(); }}>إعادة المحاولة</button>
        </div>
      ) : state.error ? <LoadNotice state={state} /> : rows.length ? (
        <div className="table-wrap records">
          <table>
            <thead>
              <tr>
                <th>رقم {singular}</th><th>{isVisit ? "الرقم الضريبي" : "رقم الجولة"}</th>
                <th>{isVisit ? "تاريخ الجولة" : "وقت المعاينة"}</th>
                <th>الحالة</th>
                <th><span className="sr-only">التفاصيل</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const id = recordId(resource, row);
                const relatedId = isVisit ? row.tax_number : row.visit_id;
                const date = isVisit ? row.visit_date : row.report_time;
                return (
                  <tr key={id}>
                    <td data-label={`رقم ${singular}`}><bdi>{id}</bdi></td>
                    <td data-label={isVisit ? "الرقم الضريبي" : "رقم الجولة"}><bdi>{String(relatedId ?? "—")}</bdi></td>
                    <td data-label={isVisit ? "تاريخ الجولة" : "وقت المعاينة"}><bdi dir="ltr">{String(date ?? "—").replace("T", " ")}</bdi></td>
                    <td data-label="الحالة"><Badge>{String(row.status ?? "—")}</Badge></td>
                    <td><button type="button" className="text-button" aria-label={`تفاصيل ${singular} ${id}`} onClick={() => openRecord(resource, id)}>التفاصيل</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <Empty />}
    </section>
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

export default function LiveOverview({ page, request, query, navigate, role, openRecord }: Props) {
  if (page === "map") return <LiveReportMap request={request} query={query} />;
  if (page === "dashboard") return <DashboardOverview request={request} navigate={navigate} role={role} openRecord={openRecord} />;
  return (
    <div className="overview-records statistics">
      <StatusDistribution request={request} resource="visits" title="توزيع حالات الجولات" />
      <StatusDistribution request={request} resource="reports" title="توزيع حالات المحاضر" />
    </div>
  );
}
