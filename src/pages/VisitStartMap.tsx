import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { MapMouseEvent } from "mapbox-gl/esm";
import type { ApiRecord, ApiRequest } from "../api";
import { Icon } from "../components/UI";
import { googleMapsLink } from "../locationLink";
import { fitPins } from "../map/fitPins";
import MapControls from "../map/MapControls";
import MapMessage from "../map/MapMessage";
import { mapCovers } from "../map/mapCovers";
import { moveDuration } from "../map/moveDuration";
import { clusterAt, openCluster, pinAt } from "../map/pinLayers";
import { useMapboxMap } from "../map/useMapboxMap";
import { useMapPins } from "../map/useMapPins";
import { useMapPopup } from "../map/useMapPopup";
import { parseReportLocation } from "../reportLocation";
import type { ReportLocation } from "../reportLocation";
import { recordId, recordLabel } from "../resources";
import { displayValue } from "../resourceDisplay";
import { visitStatusLabel } from "../visitStatus";
import { startedVisitsLimit, useStartedVisits } from "./useStartedVisits";
import "../styles/visit-map.css";

type Visit = { id: string; name: string; status: string; time: string; point: ReportLocation | null };
type VisitPin = Visit & { point: ReportLocation };

function toVisit(row: ApiRecord): Visit {
  const id = recordId("visits", row);
  const business = row.business as ApiRecord | null | undefined;
  return {
    id,
    name: business ? recordLabel("businesses", business) : `زيارة ${id}`,
    status: visitStatusLabel(row.status),
    time: displayValue(row, { name: "started_at", label: "وقت البدء", kind: "datetime" }),
    point: parseReportLocation(row),
  };
}

function hasPoint(visit: Visit): visit is VisitPin {
  return visit.point !== null;
}

// The place where the inspector started each visit, on a map that fills the page.
export default function VisitStartMap({ request, openVisit }: { request: ApiRequest; openVisit: (id: string) => void }) {
  const frame = useRef<HTMLElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [popupNode] = useState(() => document.createElement("div"));
  const { ready, error, retry } = useMapboxMap(container);
  const { data, error: loadError, reload } = useStartedVisits(request);
  const [text, setText] = useState("");
  const [selectedId, setSelectedId] = useState("");

  const rows = data?.visits;
  const visits = useMemo(() => (rows ?? []).map(toVisit), [rows]);
  const shown = useMemo(() => {
    const wanted = text.trim().toLowerCase();
    return visits.filter((visit) => {
      return `${visit.name} ${visit.id} ${visit.status} ${visit.time}`.toLowerCase().includes(wanted);
    });
  }, [visits, text]);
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

  function openFromList(visit: Visit) {
    // Without a location there is nothing to show on the map, so the visit itself opens.
    if (!hasPoint(visit)) {
      openVisit(visit.id);
      return;
    }
    setSelectedId(visit.id);
    ready?.map.flyTo({ center: [visit.point.longitude, visit.point.latitude], zoom: 16, duration: moveDuration(900) });
  }

  function showAll() {
    if (!ready) return;
    setSelectedId("");
    fitPins(ready, pins, mapCovers(frame.current), moveDuration(700));
  }

  return (
    <section ref={frame} className="full-map visit-map" aria-label="خريطة الزيارات">
      <div ref={container} className="full-map-canvas" />
      <MapMessage loading={!ready} error={error} onRetry={retry} />

      <div className="full-map-card" data-map-cover>
        <div className="visit-map-title">
          <h1>أماكن بدء الزيارات</h1>
          {data && (
            <span className="count">{pins.length.toLocaleString("ar-LY")} من {shown.length.toLocaleString("ar-LY")} على الخريطة</span>
          )}
        </div>
        <label className="search">
          <Icon name="search" />
          <input aria-label="البحث في الزيارات" placeholder="ابحث باسم النشاط أو الحالة…" value={text}
            onChange={(event) => setText(event.target.value)} />
        </label>
        {!data && !loadError && <p className="muted" role="status">جارٍ تحميل الزيارات…</p>}
        {data && data.total > startedVisitsLimit && (
          <p className="muted">{`آخر ${startedVisitsLimit.toLocaleString("ar-LY")} زيارة بدأها المفتشون.`}</p>
        )}
        {data && data.failures.length > 0 && (
          <p className="notice" role="alert">
            {`زيارات لم تُحمّل: ${data.failures.length.toLocaleString("ar-LY")}. ${data.failures[0]}`}{" "}
            <button className="text-button" onClick={reload}>إعادة المحاولة</button>
          </p>
        )}
        {loadError && (
          <p className="notice" role="alert">{loadError} <button className="text-button" onClick={reload}>إعادة المحاولة</button></p>
        )}
        {data && !shown.length && <p className="muted" role="status">لا توجد زيارات مطابقة.</p>}
      </div>

      {shown.length > 0 && (
        <div className="visit-map-list" data-map-cover role="group" aria-label="الزيارات المعروضة">
          {shown.map((visit) => (
            <button type="button" key={visit.id} aria-pressed={selected?.id === visit.id} onClick={() => openFromList(visit)}>
              <strong>{visit.name}</strong>
              <small>{visit.status}</small>
              <small>{visit.point ? visit.time : "بلا موقع. اضغط لعرض الزيارة."}</small>
            </button>
          ))}
        </div>
      )}

      <MapControls map={ready?.map} onShowAll={showAll} />

      {selected && createPortal(
        <div className="map-popup-body" dir="rtl">
          <strong>{selected.name}</strong>
          <small>{selected.status}</small>
          <small>{selected.time}</small>
          <button type="button" className="primary" onClick={() => openVisit(selected.id)}>
            <Icon name="eye" size={18} /> عرض الزيارة
          </button>
          <a className="text-button" href={googleMapsLink(selected.point)} target="_blank" rel="noreferrer">فتح في Google Maps</a>
          <button type="button" className="icon-button" aria-label="إغلاق" onClick={() => setSelectedId("")}>×</button>
        </div>,
        popupNode,
      )}
    </section>
  );
}
