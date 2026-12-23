import { useMemo } from "react";
import type { ApiRecord, ApiRequest, SignedInUser } from "../api";
import NamesNotice from "../components/NamesNotice";
import { Badge, Empty, Icon } from "../components/UI";
import { displayValue } from "../resourceDisplay";
import { recordId } from "../resources";
import type { ColumnDefinition } from "../resources";
import type { Page } from "../types";
import { statusColor } from "../statusTone";
import { useAllRecords } from "./useAllRecords";
import { useNamedRows } from "./useNamedRows";
import { useOverviewResource } from "./useOverviewResource";
import "../styles/overview-loading.css";

type RecentResource = "visits" | "reports";

// The two columns between the number and the status.
const recentColumns: Record<RecentResource, ColumnDefinition[]> = {
  visits: [
    { name: "tax_number", label: "النشاط", reference: "businesses" },
    { name: "visit_date", label: "تاريخ الجولة", kind: "date" },
  ],
  reports: [
    { name: "visit_id", label: "رقم الجولة" },
    { name: "report_time", label: "وقت المعاينة", kind: "datetime" },
  ],
};

type Props = {
  page: "dashboard" | "statistics";
  request: ApiRequest;
  navigate: (page: Page) => void;
  role: SignedInUser["role"];
  openRecord: (resource: RecentResource, id: string) => void;
};

type ResourceState = ReturnType<typeof useOverviewResource>;
type Metric = { label: string; icon: string; color: string; state: ResourceState; page: Page };

function LoadNotice({ state }: { state: Pick<ResourceState, "loading" | "error" | "reload"> }) {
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
  const metrics: Metric[] = [
    { label: "الشركات والأنشطة", icon: "companies", color: "teal", state: businesses, page: "companies" },
    { label: isAdmin ? "الجولات الميدانية" : "جولات الفريق", icon: "tasks", color: "blue", state: visits, page: "tasks" },
    { label: isAdmin ? "المحاضر" : "محاضر الفريق", icon: "reports", color: "orange", state: reports, page: "reports" },
    ...(isAdmin ? [{ label: "الموظفون", icon: "inspectors", color: "purple", state: employees, page: "inspectors" as const }] : []),
  ];

  return (
    <>
      <div className={isAdmin ? "stats" : "stats overview-team-stats"}>
        {metrics.map(({ label, icon, color, state, page }) => (
          <div key={label} className="stat">
            <span className={`stat-icon ${color}`}><Icon name={icon} size={23} /></span>
            <p><button type="button" className="stat-link" onClick={() => navigate(page)}>{label}</button></p>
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
  const pageRows = loading ? undefined : state.data?.rows;
  const latest = useMemo(() => pageRows?.slice(-4).reverse(), [pageRows]);
  const columns = recentColumns[resource];
  const { rows = [], error: namesError, retry: retryNames } = useNamedRows(request, latest, columns);
  const isVisit = resource === "visits";
  const noun = isVisit ? "الجولات" : "المحاضر";
  const singular = isVisit ? "الجولة" : "المحضر";

  return (
    <section className="panel" aria-busy={loading}>
      <div className="toolbar">
        <h2>آخر {noun}</h2>
        <button type="button" className="text-button" onClick={openList}>عرض {noun} ←</button>
      </div>
      <NamesNotice error={namesError} onRetry={retryNames} />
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
                <th scope="col">رقم {singular}</th>
                {columns.map((column) => <th key={column.name} scope="col">{column.label}</th>)}
                <th scope="col">الحالة</th>
                <th scope="col"><span className="sr-only">التفاصيل</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const id = recordId(resource, row);
                return (
                  <tr key={id}>
                    <td data-label={`رقم ${singular}`}><bdi>{id}</bdi></td>
                    {columns.map((column) => (
                      <td key={column.name} data-label={column.label}><bdi>{displayValue(row, column) || "—"}</bdi></td>
                    ))}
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

function countStatuses(rows: ApiRecord[]) {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const status = typeof row.status === "string" && row.status.trim() ? row.status : "حالة غير محددة";
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  return [...counts].sort((first, second) => second[1] - first[1]);
}

function StatusDistribution({ request, resource, title }: {
  request: ApiRequest;
  resource: "visits" | "reports";
  title: string;
}) {
  const { data, error, reload } = useAllRecords(request, resource);
  const counts = countStatuses(data?.rows ?? []);
  const read = data?.rows.length ?? 0;

  return (
    <section className="panel">
      <div className="toolbar">
        <h3>{title}</h3>
        {data && <span className="muted">الإجمالي {data.total.toLocaleString("ar-LY")}</span>}
      </div>
      <LoadNotice state={{ loading: !data && !error, error, reload }} />
      {data && !counts.length && <Empty />}
      {counts.length > 0 && (
        <div className="violation-list">
          {counts.map(([status, count]) => (
            <div key={status}>
              <span>{status}</span>
              <progress aria-label={status} value={count} max={read} style={{ color: statusColor(status) }} />
              <strong>{count.toLocaleString("ar-LY")}</strong>
              <small>{Math.round((count / read) * 100).toLocaleString("ar-LY")}٪</small>
            </div>
          ))}
        </div>
      )}
      {data && read < data.total && (
        <p className="chart-note">{`الأرقام محسوبة من أول ${read.toLocaleString("ar-LY")} سجل فقط.`}</p>
      )}
    </section>
  );
}

export default function LiveOverview({ page, request, navigate, role, openRecord }: Props) {
  if (page === "dashboard") return <DashboardOverview request={request} navigate={navigate} role={role} openRecord={openRecord} />;
  return (
    <div className="overview-records statistics">
      <StatusDistribution request={request} resource="visits" title="توزيع حالات الجولات" />
      <StatusDistribution request={request} resource="reports" title="توزيع حالات المحاضر" />
    </div>
  );
}
