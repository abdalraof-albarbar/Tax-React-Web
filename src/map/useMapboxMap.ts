import { useEffect, useState } from "react";
import type { RefObject } from "react";
import type { ReportLocation } from "../reportLocation";
import { mapboxToken } from "./mapPlaces";
import "mapbox-gl/dist/mapbox-gl.css";
import "../styles/map-parts.css";

export type Mapbox = typeof import("mapbox-gl/esm");
export type MapReady = { map: InstanceType<Mapbox["Map"]>; sdk: Mapbox };

type StartView = {
  start?: ReportLocation | null;
  zoom?: number;
  // A map inside a form must not catch the page scroll: it needs Ctrl or two fingers.
  insideForm?: boolean;
};

const loadTimeout = 20000;
const tripoli: ReportLocation = { latitude: 32.8872, longitude: 13.1913 };

// The default style hides most small shops; show all of them once the map is close enough.
function showSmallShops(map: MapReady["map"]) {
  map.setFilter("poi-label", ["<=", ["get", "filterrank"], ["step", ["zoom"], 3, 14, 4, 16, 5]]);
}

// Creates one Mapbox map in the container and removes it with the component.
export function useMapboxMap(container: RefObject<HTMLDivElement | null>, view: StartView = {}) {
  // Only the first values matter; the map moves on its own after that.
  const [firstView] = useState(view);
  const [ready, setReady] = useState<MapReady>();
  const [failure, setFailure] = useState("");
  const [attempt, setAttempt] = useState(0);
  const configured = mapboxToken.startsWith("pk.");

  useEffect(() => {
    const element = container.current;
    if (!configured || !element) return;
    let active = true;
    let map: MapReady["map"] | undefined;
    let observer: ResizeObserver | undefined;
    const start = firstView.start ?? tripoli;
    // The map may still finish after this message, and then the message goes away.
    const timer = window.setTimeout(() => {
      setFailure("استغرق تحميل الخريطة وقتًا طويلًا. تحقّق من اتصال الإنترنت.");
    }, loadTimeout);

    import("mapbox-gl/esm").then((sdk) => {
      if (!active) return;
      const created = new sdk.Map({
        container: element,
        accessToken: mapboxToken,
        style: "mapbox://styles/mapbox/streets-v12",
        language: "ar",
        center: [start.longitude, start.latitude],
        zoom: firstView.zoom ?? 12,
        projection: "mercator",
        maxPitch: 0,
        dragRotate: false,
        cooperativeGestures: firstView.insideForm ?? false,
        locale: {
          "ScrollZoomBlocker.CtrlMessage": "استخدم Ctrl مع التمرير لتكبير الخريطة أو تصغيرها.",
          "ScrollZoomBlocker.CmdMessage": "استخدم ⌘ مع التمرير لتكبير الخريطة أو تصغيرها.",
          "TouchPanBlocker.Message": "استخدم إصبعين لتحريك الخريطة.",
        },
      });
      map = created;
      observer = new ResizeObserver(() => created.resize());
      observer.observe(element);
      created.touchZoomRotate.disableRotation();
      created.once("load", () => {
        if (!active) return;
        window.clearTimeout(timer);
        showSmallShops(created);
        setReady({ map: created, sdk });
      });
      created.on("error", ({ error }) => {
        const status = (error as Error & { status?: number }).status;
        if (!active) return;
        if (status === 401 || status === 403) setFailure("رفض Mapbox تحميل الخريطة. تحقّق من المفتاح والنطاق المسموح.");
        else if (!created.isStyleLoaded()) setFailure("تعذّر تحميل الخريطة من Mapbox. تحقّق من اتصال الإنترنت.");
      });
    }).catch(() => {
      if (active) setFailure("تعذّر تشغيل الخريطة. تحقّق من اتصال الإنترنت ودعم WebGL في المتصفح.");
    });

    return () => {
      active = false;
      window.clearTimeout(timer);
      observer?.disconnect();
      map?.remove();
    };
  }, [container, configured, firstView, attempt]);

  // Removes the map that failed and creates a new one.
  function retry() {
    setFailure("");
    setReady(undefined);
    setAttempt((previous) => previous + 1);
  }

  let error = "";
  if (!configured) error = "تحتاج الخريطة إلى مفتاح Mapbox عام في VITE_MAPBOX_ACCESS_TOKEN.";
  else if (!ready) error = failure;
  return { ready, error, retry: configured ? retry : undefined };
}
