import { useState } from "react";
import type { ApiRequest } from "../api";
import { Badge, Empty, Icon } from "../components/UI";
import { parseReportLocation } from "../reportLocation";
import type { ReportLocation } from "../reportLocation";
import { recordId } from "../resources";
import OverviewPagination from "./OverviewPagination";
import { useOverviewResource } from "./useOverviewResource";

function MapFrame({ location, label }: { location: ReportLocation; label: string }) {
  const { latitude, longitude } = location;
  const bounds = [
    Math.max(-180, longitude - 0.025),
    Math.max(-90, latitude - 0.018),
    Math.min(180, longitude + 0.025),
    Math.min(90, latitude + 0.018),
  ];
  const params = new URLSearchParams({
    bbox: bounds.join(","),
    layer: "mapnik",
    marker: `${latitude},${longitude}`,
  });
  return (
    <>
      <iframe
        title={`موقع ${label}`}
        src={`https://www.openstreetmap.org/export/embed.html?${params}`}
        loading="lazy"
        referrerPolicy="no-referrer"
      />
      <div className="map-caption">
        <strong>{label}</strong>
        <span dir="ltr">{latitude.toFixed(6)}, {longitude.toFixed(6)}</span>
        <a
          href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=15/${latitude}/${longitude}`}
          target="_blank"
          rel="noreferrer"
        >
          فتح الخريطة ↗
        </a>
      </div>
    </>
  );
}

export default function LiveReportMap({ request, query }: { request: ApiRequest; query: string }) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState("");
  const { data, loading, error, reload } = useOverviewResource(request, "reports", page);
  const term = query.trim().toLowerCase();
  const list = (data?.rows ?? []).flatMap((report) => {
    const id = recordId("reports", report);
    const label = `المحضر ${id}`;
    const status = typeof report.status === "string" ? report.status : "";
    const time = typeof report.report_time === "string" ? report.report_time.replace("T", " ") : "";
    if (!id || !`${label} ${status} ${time}`.toLowerCase().includes(term)) return [];
    const location = parseReportLocation(report.location) ?? parseReportLocation(report);
    return [{ id, label, status, time, location }];
  });
  const report = list.find((item) => item.id === selected);

  return (
    <>
      <div className="section-heading">
        <div>
          <h2>مواقع المحاضر الميدانية</h2>
          <p>اختر محضرًا لعرض إحداثيات المعاينة المسجّلة فيه.</p>
        </div>
      </div>
      <section className="panel">
        <div className="toolbar">
          <h3>المحاضر</h3>
          {data && <span className="muted">البحث في الصفحة الحالية</span>}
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
                      </div>
                    </button>
                  ))}
                </div>
                <div className="map-frame">
                  {report?.location ? (
                    <MapFrame location={report.location} label={report.label} />
                  ) : (
                    <p className="notice">{report ? "إحداثيات هذا المحضر غير متاحة للعرض." : "اختر محضرًا لعرض موقعه."}</p>
                  )}
                </div>
              </div>
            ) : <Empty />}
            <OverviewPagination
              label="صفحات المحاضر على الخريطة"
              page={data.page}
              lastPage={data.lastPage}
              onChange={(next) => {
                setSelected("");
                setPage(next);
              }}
            />
          </>
        )}
      </section>
    </>
  );
}
