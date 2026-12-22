import { useEffect, useRef, useState } from "react";
import type { ReportLocation } from "../reportLocation";
import "mapbox-gl/dist/mapbox-gl.css";
import "../styles/report-map.css";

type Mapbox = typeof import("mapbox-gl/esm");
type MapInstance = InstanceType<Mapbox["Map"]>;
export type ReportMapPoint = ReportLocation & { id: string; label: string };

type Props = {
  points: ReportMapPoint[];
  selectedId?: string;
  onSelect: (id: string) => void;
};

type MapResult = { attempt: number } & ({ error: string } | { map: MapInstance; sdk: Mapbox });

const accessToken = (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ?? "").trim();
const libyaCenter: [number, number] = [17.25, 27.15];

export default function ReportMap({ points, selectedId, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const markerElements = useRef(new Map<string, HTMLButtonElement>());
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<MapResult>();
  const configured = accessToken.startsWith("pk.");
  const current = result?.attempt === attempt ? result : undefined;
  const instance = current && "map" in current ? current : undefined;

  useEffect(() => {
    const container = containerRef.current;
    if (!configured || !container) return;

    let active = true;
    let map: MapInstance | undefined;
    let sizeObserver: ResizeObserver | undefined;
    let loaded = false;
    let failed = false;
    const timeout = window.setTimeout(() => fail("استغرق تحميل الخريطة وقتًا طويلًا."), 20000);

    function fail(error: string) {
      if (!active || failed) return;
      failed = true;
      window.clearTimeout(timeout);
      setResult({ attempt, error });
    }

    import("mapbox-gl/esm").then((sdk) => {
      if (!active || failed) return;
      const view = new sdk.Map({
        container,
        accessToken,
        style: "mapbox://styles/mapbox/streets-v12",
        language: "ar",
        center: libyaCenter,
        zoom: 5,
        projection: "mercator",
        renderWorldCopies: false,
        cooperativeGestures: true,
        maxPitch: 0,
        locale: {
          "Map.Title": "خريطة مواقع المعاينة",
          "NavigationControl.ZoomIn": "تكبير",
          "NavigationControl.ZoomOut": "تصغير",
          "ScrollZoomBlocker.CtrlMessage": "استخدم Ctrl مع التمرير لتكبير الخريطة أو تصغيرها.",
          "ScrollZoomBlocker.CmdMessage": "استخدم ⌘ مع التمرير لتكبير الخريطة أو تصغيرها.",
          "TouchPanBlocker.Message": "استخدم إصبعين لتحريك الخريطة.",
        },
      });
      map = view;
      sizeObserver = new ResizeObserver(() => view.resize());
      sizeObserver.observe(container);
      view.addControl(new sdk.NavigationControl({ showCompass: false }), "top-left");
      view.on("error", ({ error }) => {
        const status = (error as Error & { status?: number }).status;
        if (status === 401 || status === 403) fail("رفض Mapbox تحميل الخريطة. تحقّق من المفتاح والنطاق المسموح.");
        else if (!loaded && !view.isStyleLoaded()) fail("تعذّر تحميل الخريطة من Mapbox.");
      });
      view.once("load", () => {
        if (!active || failed) return;
        loaded = true;
        window.clearTimeout(timeout);
        setResult({ attempt, map: view, sdk });
      });
    }).catch(() => fail("تعذّر تشغيل الخريطة. تحقّق من اتصال الإنترنت ودعم WebGL في المتصفح."));

    return () => {
      active = false;
      window.clearTimeout(timeout);
      sizeObserver?.disconnect();
      map?.remove();
    };
  }, [attempt, configured]);

  useEffect(() => {
    if (!instance) return;
    const { map, sdk } = instance;
    const elements = markerElements.current;
    const markers = points.map((point) => {
      const pin = document.createElement("button");
      pin.type = "button";
      pin.className = "report-map-marker";
      pin.title = point.label;
      pin.setAttribute("aria-label", `عرض موقع ${point.label}`);
      pin.addEventListener("click", () => onSelect(point.id));
      elements.set(point.id, pin);
      return new sdk.Marker({ element: pin }).setLngLat([point.longitude, point.latitude]).addTo(map);
    });

    return () => {
      markers.forEach((marker) => marker.remove());
      elements.clear();
    };
  }, [instance, points, onSelect]);

  useEffect(() => {
    if (!instance) return;
    const { map, sdk } = instance;
    const selected = points.find((point) => point.id === selectedId);
    markerElements.current.forEach((pin, id) => pin.setAttribute("aria-pressed", String(id === selectedId)));

    if (selected || points.length === 1) {
      const point = selected ?? points[0];
      map.easeTo({ center: [point.longitude, point.latitude], zoom: Math.max(14, map.getZoom()), duration: 350 });
    } else if (points.length) {
      const bounds = new sdk.LngLatBounds();
      points.forEach((point) => bounds.extend([point.longitude, point.latitude]));
      map.fitBounds(bounds, { padding: 44, maxZoom: 14, duration: 0 });
    }
  }, [instance, points, selectedId, onSelect]);

  const error = !configured ? "تحتاج خريطة Mapbox إلى مفتاح عام في إعدادات الواجهة."
    : current && "error" in current ? current.error : "";

  return (
    <div className="report-map-surface">
      <div key={attempt} ref={containerRef} className="report-map-canvas" aria-hidden={Boolean(error)} />
      {error ? (
        <div className="report-map-message" role="alert">
          <p>{error}</p>
          {configured && <button type="button" onClick={() => setAttempt((previous) => previous + 1)}>إعادة تحميل الخريطة</button>}
        </div>
      ) : !instance && <p className="report-map-message" role="status">جارٍ تحميل الخريطة…</p>}
    </div>
  );
}
