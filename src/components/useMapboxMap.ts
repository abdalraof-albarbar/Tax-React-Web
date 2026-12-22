import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { mapboxToken } from "../mapPlaces";
import "mapbox-gl/dist/mapbox-gl.css";

export type Mapbox = typeof import("mapbox-gl/esm");
export type MapReady = { map: InstanceType<Mapbox["Map"]>; sdk: Mapbox };

const tripoli: [number, number] = [13.1913, 32.8872];

// Creates one full-size Mapbox map in the container and removes it with the component.
export function useMapboxMap(container: RefObject<HTMLDivElement | null>) {
  const [ready, setReady] = useState<MapReady>();
  const [failure, setFailure] = useState("");
  const configured = mapboxToken.startsWith("pk.");

  useEffect(() => {
    const element = container.current;
    if (!configured || !element) return;
    let active = true;
    let map: MapReady["map"] | undefined;
    let observer: ResizeObserver | undefined;
    import("mapbox-gl/esm").then((sdk) => {
      if (!active) return;
      const view = new sdk.Map({
        container: element,
        accessToken: mapboxToken,
        style: "mapbox://styles/mapbox/streets-v12",
        language: "ar",
        center: tripoli,
        zoom: 16,
        projection: "mercator",
        maxPitch: 0,
        dragRotate: false,
        locale: { "NavigationControl.ZoomIn": "تكبير", "NavigationControl.ZoomOut": "تصغير" },
      });
      map = view;
      observer = new ResizeObserver(() => view.resize());
      observer.observe(element);
      view.addControl(new sdk.NavigationControl({ showCompass: false }), "bottom-right");
      view.once("load", () => {
        if (!active) return;
        // The default style hides most small shops; show all of them once the map is close enough.
        view.setFilter("poi-label", ["<=", ["get", "filterrank"], ["step", ["zoom"], 3, 14, 4, 16, 5]]);
        setReady({ map: view, sdk });
      });
      view.on("error", ({ error }) => {
        const status = (error as Error & { status?: number }).status;
        if (!active) return;
        if (status === 401 || status === 403) setFailure("رفض Mapbox تحميل الخريطة. تحقّق من المفتاح والنطاق المسموح.");
        else if (!view.isStyleLoaded()) setFailure("تعذّر تحميل الخريطة من Mapbox. تحقّق من اتصال الإنترنت.");
      });
    }).catch(() => { if (active) setFailure("تعذّر تشغيل الخريطة. تحقّق من اتصال الإنترنت ودعم WebGL في المتصفح."); });
    return () => {
      active = false;
      observer?.disconnect();
      map?.remove();
    };
  }, [container, configured]);

  const error = !configured ? "تحتاج الخريطة إلى مفتاح Mapbox عام في VITE_MAPBOX_ACCESS_TOKEN." : ready ? "" : failure;
  return { ready, error };
}
