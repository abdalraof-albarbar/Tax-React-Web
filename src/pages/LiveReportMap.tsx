import { useMemo, useState } from "react";
import type { ApiRequest } from "../api";
import ReportMap from "../components/ReportMap";
import { Badge, Empty, Icon } from "../components/UI";
import { parseReportLocation } from "../reportLocation";
import { recordId } from "../resources";
import OverviewPagination from "./OverviewPagination";
import { useOverviewResource } from "./useOverviewResource";

export default function LiveReportMap({ request, query }: { request: ApiRequest; query: string }) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const { data, loading, error, reload } = useOverviewResource(request, "reports", page);
  const term = query.trim().toLowerCase();
  const rows = data?.rows;
  const reports = useMemo(() => (rows ?? []).map((report) => {
    const id = recordId("reports", report);
    const label = `المحضر ${id}`;
    const status = typeof report.status === "string" ? report.status : "";
    const time = typeof report.report_time === "string" ? report.report_time.replace("T", " ") : "";
    const location = parseReportLocation(report.location) ?? parseReportLocation(report);
    return { id, label, status, time, location };
  }), [rows]);
  const statusOptions = [...new Set(reports.map((item) => item.status).filter(Boolean))].sort();
  const list = useMemo(() => reports.filter(({ label, status, time }) => (
    (!statusFilter || status === statusFilter) && `${label} ${status} ${time}`.toLowerCase().includes(term)
  )), [reports, statusFilter, term]);
  const points = useMemo(() => list.flatMap(({ id, label, location }) => (
    location ? [{ id, label, ...location }] : []
  )), [list]);
  const report = list.find((item) => item.id === selected);

  return (
    <>
      <div className="section-heading">
        <div>
          <h2>مواقع المحاضر الميدانية</h2>
          <p>اختر محضرًا من القائمة أو من العلامات على الخريطة.</p>
        </div>
      </div>
      <section className="panel">
        <div className="toolbar">
          <h3>المحاضر</h3>
          {data && (
            <label className="checkbox">
              حالة المحضر
              <select value={statusFilter} onChange={(event) => {
                setSelected("");
                setStatusFilter(event.target.value);
              }}>
                <option value="">كل الحالات</option>
                {statusOptions.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          )}
        </div>
        {loading && <p className="notice" role="status">جارٍ تحميل المحاضر…</p>}
        {error && (
          <div className="notice" role="alert">
            {error} <button className="text-button" onClick={reload}>إعادة المحاولة</button>
          </div>
        )}
        {data && (
          <>
            {list.length ? (
              <div className="map-layout">
                <div className="map-list" aria-label="المحاضر المعروضة">
                  {list.map((item) => (
                    <button
                      type="button"
                      className={`map-company ${selected === item.id ? "selected" : ""}`}
                      key={item.id}
                      aria-pressed={selected === item.id}
                      onClick={() => setSelected(item.id)}
                    >
                      <Icon name="reports" />
                      <div>
                        <strong>{item.label}</strong>
                        {item.time && <small dir="ltr">{item.time}</small>}
                        {item.status && <Badge>{item.status}</Badge>}
                        {!item.location && <small>الموقع غير متاح</small>}
                      </div>
                    </button>
                  ))}
                </div>
                <div className="report-map-content">
                  {points.length ? (
                    <ReportMap points={points} selectedId={report?.id} onSelect={setSelected} />
                  ) : <p className="report-map-placeholder">لا تتوفر إحداثيات معاينة للمحاضر المعروضة.</p>}
                  <div className="report-map-summary" aria-live="polite">
                    {report ? (
                      <>
                        <strong>{report.label}</strong>
                        {report.location ? (
                          <span dir="ltr">{report.location.latitude.toFixed(6)}, {report.location.longitude.toFixed(6)}</span>
                        ) : <span>إحداثيات المعاينة غير متاحة.</span>}
                      </>
                    ) : <span>المواقع في الصفحة الحالية <strong>{points.length.toLocaleString("ar-LY")}</strong></span>}
                  </div>
                </div>
              </div>
            ) : <Empty />}
            <OverviewPagination
              label="صفحات المحاضر على الخريطة"
              page={data.page}
              lastPage={data.lastPage}
              onChange={(next) => {
                setSelected("");
                setStatusFilter("");
                setPage(next);
              }}
            />
          </>
        )}
      </section>
    </>
  );
}
