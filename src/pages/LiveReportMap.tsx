import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { MapMouseEvent } from "mapbox-gl/esm";
import type { ApiRecord, ApiRequest } from "../api";
import { Badge, Icon } from "../components/UI";
import { googleMapsLink } from "../locationLink";
import { fitPins } from "../map/fitPins";
import MapControls from "../map/MapControls";
import { mapCovers } from "../map/mapCovers";
import { moveDuration } from "../map/moveDuration";
import { clusterAt, openCluster, pinAt } from "../map/pinLayers";
import type { MapPin } from "../map/pinLayers";
import StatusChips from "../map/StatusChips";
import { useMapboxMap } from "../map/useMapboxMap";
import { useMapPins } from "../map/useMapPins";
import { useMapPopup } from "../map/useMapPopup";
import { parseReportLocation } from "../reportLocation";
import type { ReportLocation } from "../reportLocation";
import { recordId } from "../resources";
import { useAllRecords } from "./useAllRecords";
import "../styles/report-map.css";

type Report = { id: string; name: string; status: string; time: string; point: ReportLocation | null };
type ReportPin = Report & MapPin;

function toReport(row: ApiRecord): Report {
  const id = recordId("reports", row);
  return {
    id,
    name: `المحضر ${id}`,
    status: typeof row.status === "string" ? row.status : "",
    time: typeof row.report_time === "string" ? row.report_time.replace("T", " ").slice(0, 16) : "",
    point: parseReportLocation(row.location) ?? parseReportLocation(row),
  };
}

function hasPoint(report: Report): report is ReportPin {
  return report.point !== null;
}

// The place of every inspection report, on a map that fills the page.
export default function LiveReportMap({ request, openReport }: { request: ApiRequest; openReport: (id: string) => void }) {
  const frame = useRef<HTMLElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [popupNode] = useState(() => document.createElement("div"));
  const { ready, error } = useMapboxMap(container);
  const { data, error: loadError, reload } = useAllRecords(request, "reports");
  const [text, setText] = useState("");
  const [status, setStatus] = useState("");
  const [selectedId, setSelectedId] = useState("");

  const rows = data?.rows;
  const reports = useMemo(() => (rows ?? []).map(toReport), [rows]);
  const shown = useMemo(() => {
    const wanted = text.trim().toLowerCase();
    return reports.filter((report) => {
      const matchesStatus = !status || report.status === status;
      const matchesText = `${report.name} ${report.status} ${report.time}`.toLowerCase().includes(wanted);
      return matchesStatus && matchesText;
    });
  }, [reports, status, text]);
  const pins = useMemo(() => shown.filter(hasPoint), [shown]);
  const selected = pins.find((pin) => pin.id === selectedId);

  useMapPins(ready, frame, pins, selected?.id ?? "");
  useMapPopup({ ready, frame, node: popupNode, point: selected?.point, withMarker: false });

  useEffect(() => {
    if (!ready) return;
    const { map } = ready;
    const click = (event: MapMouseEvent) => {
      const cluster = clusterAt(map, event.point);
      if (cluster) openCluster(map, cluster, moveDuration(500));
      else setSelectedId(pinAt(map, event.point, pins)?.id ?? "");
    };
    const hover = (event: MapMouseEvent) => {
      const clickable = clusterAt(map, event.point) || pinAt(map, event.point, pins);
      map.getCanvas().style.cursor = clickable ? "pointer" : "";
    };
    map.on("click", click);
    map.on("mousemove", hover);
    return () => {
      map.off("click", click);
      map.off("mousemove", hover);
    };
  }, [ready, pins]);

  function openFromList(report: Report) {
    // Without a location there is nothing to show on the map, so the report itself opens.
    if (!hasPoint(report)) {
      openReport(report.id);
      return;
    }
    setSelectedId(report.id);
    ready?.map.flyTo({ center: [report.point.longitude, report.point.latitude], zoom: 16, duration: moveDuration(900) });
  }

  function showAll() {
    if (!ready) return;
    setSelectedId("");
    fitPins(ready, pins, mapCovers(frame.current), moveDuration(700));
  }

  return (
    <section ref={frame} className="full-map report-map" aria-label="خريطة المحاضر">
      <div ref={container} className="full-map-canvas" />
      {(error || !ready) && <p className="full-map-message" role={error ? "alert" : "status"}>{error || "جارٍ تحميل الخريطة…"}</p>}

      <div className="full-map-card" data-map-cover>
        <div className="report-map-title">
          <h1>مواقع المحاضر</h1>
          {data && (
            <span className="count">{pins.length.toLocaleString("ar-LY")} من {shown.length.toLocaleString("ar-LY")} على الخريطة</span>
          )}
        </div>
        <label className="search">
          <Icon name="search" />
          <input aria-label="البحث في المحاضر" placeholder="ابحث برقم المحضر أو التاريخ…" value={text}
            onChange={(event) => setText(event.target.value)} />
        </label>
        <StatusChips statuses={reports.map((report) => report.status)} value={status} onChange={setStatus} />
        {!data && !loadError && <p className="muted" role="status">جارٍ تحميل المحاضر…</p>}
        {data && data.rows.length < data.total && (
          <p className="muted">{`قُرئت أول ${data.rows.length.toLocaleString("ar-LY")} محضر فقط.`}</p>
        )}
        {loadError && (
          <p className="notice" role="alert">{loadError} <button className="text-button" onClick={reload}>إعادة المحاولة</button></p>
        )}
        {data && !shown.length && <p className="muted" role="status">لا توجد محاضر مطابقة.</p>}
      </div>

      {shown.length > 0 && (
        <div className="report-map-list" data-map-cover role="group" aria-label="المحاضر المعروضة">
          {shown.map((report) => (
            <button type="button" key={report.id} aria-pressed={selected?.id === report.id} onClick={() => openFromList(report)}>
              <span>
                <strong>{report.name}</strong>
                {report.status && <Badge>{report.status}</Badge>}
              </span>
              {report.time && <small><bdi dir="ltr">{report.time}</bdi></small>}
              {!report.point && <small>بلا موقع. اضغط لعرض المحضر.</small>}
            </button>
          ))}
        </div>
      )}

      <MapControls map={ready?.map} onShowAll={showAll} />

      {selected && createPortal(
        <div className="map-popup-body" dir="rtl">
          <strong>{selected.name}</strong>
          <div className="map-popup-line">
            <small><bdi dir="ltr">{selected.time}</bdi></small>
            {selected.status && <Badge>{selected.status}</Badge>}
          </div>
          <button type="button" className="primary" onClick={() => openReport(selected.id)}>
            <Icon name="eye" size={18} /> عرض المحضر
          </button>
          <a className="text-button" href={googleMapsLink(selected.point)} target="_blank" rel="noreferrer">فتح في Google Maps</a>
          <button type="button" className="icon-button" aria-label="إغلاق" onClick={() => setSelectedId("")}>×</button>
        </div>,
        popupNode,
      )}
    </section>
  );
}
