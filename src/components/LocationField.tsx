import { useEffect, useRef, useState } from "react";
import { googleMapsLink, parseLocationText } from "../locationLink";
import { mapboxToken as accessToken } from "../mapPlaces";
import type { ReportLocation } from "../reportLocation";
import { Field, Icon } from "./UI";
import "mapbox-gl/dist/mapbox-gl.css";
import "../styles/location-field.css";

type Mapbox = typeof import("mapbox-gl/esm");
type MapInstance = InstanceType<Mapbox["Map"]>;
type Loaded = { map: MapInstance; sdk: Mapbox } | { error: string };

const libyaCenter: [number, number] = [17.25, 27.15];
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pointOf(latitude: string, longitude: string): ReportLocation | null {
  if (!latitude.trim() || !longitude.trim()) return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { latitude: lat, longitude: lng } : null;
}

// Picks a point three ways: click or drag on the map, paste a Google Maps link, or type the numbers.
// The two inputs are named latitude and longitude, so the form sends them like any other field.
function LocationPicker({ label, initial, error }: {
  label: string;
  initial: ReportLocation | null;
  error?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<InstanceType<Mapbox["Marker"]> | null>(null);
  const [latitude, setLatitude] = useState(initial ? initial.latitude.toFixed(6) : "");
  const [longitude, setLongitude] = useState(initial ? initial.longitude.toFixed(6) : "");
  const [linkText, setLinkText] = useState("");
  const [linkError, setLinkError] = useState("");
  const [loaded, setLoaded] = useState<Loaded>();
  const point = pointOf(latitude, longitude);
  const instance = loaded && "map" in loaded ? loaded : undefined;

  function choose(next: ReportLocation | null) {
    setLatitude(next ? next.latitude.toFixed(6) : "");
    setLongitude(next ? next.longitude.toFixed(6) : "");
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!accessToken.startsWith("pk.") || !container) return;
    let active = true;
    let map: MapInstance | undefined;
    import("mapbox-gl/esm").then((sdk) => {
      if (!active) return;
      const view = new sdk.Map({
        container,
        accessToken,
        style: "mapbox://styles/mapbox/streets-v12",
        language: "ar",
        center: initial ? [initial.longitude, initial.latitude] : libyaCenter,
        zoom: initial ? 15 : 5,
        maxPitch: 0,
        cooperativeGestures: true,
        locale: {
          "NavigationControl.ZoomIn": "تكبير",
          "NavigationControl.ZoomOut": "تصغير",
          "ScrollZoomBlocker.CtrlMessage": "استخدم Ctrl مع التمرير لتكبير الخريطة أو تصغيرها.",
          "TouchPanBlocker.Message": "استخدم إصبعين لتحريك الخريطة.",
        },
      });
      map = view;
      view.addControl(new sdk.NavigationControl({ showCompass: false }), "top-left");
      view.on("click", (event) => choose({ latitude: event.lngLat.lat, longitude: event.lngLat.lng }));
      view.once("load", () => { if (active) setLoaded({ map: view, sdk }); });
      view.on("error", ({ error: failure }) => {
        const status = (failure as Error & { status?: number }).status;
        if (active && (status === 401 || status === 403)) setLoaded({ error: "رفض Mapbox تحميل الخريطة. تحقّق من المفتاح." });
      });
    }).catch(() => { if (active) setLoaded({ error: "تعذّر تشغيل الخريطة. يمكنك لصق الرابط أو كتابة الإحداثيات." }); });
    return () => {
      active = false;
      map?.remove();
    };
  // The map is created once; later moves go through the marker effect below.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!instance) return;
    const { map, sdk } = instance;
    if (!point) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const marker = new sdk.Marker({ color: "#0f766e", draggable: true });
      marker.on("dragend", () => {
        const { lat, lng } = marker.getLngLat();
        choose({ latitude: lat, longitude: lng });
      });
      markerRef.current = marker.setLngLat([point.longitude, point.latitude]).addTo(map);
    } else {
      markerRef.current.setLngLat([point.longitude, point.latitude]);
    }
    const camera = { center: [point.longitude, point.latitude] as [number, number], zoom: Math.max(map.getZoom(), 14) };
    if (reducedMotion()) map.jumpTo(camera);
    else map.easeTo({ ...camera, duration: 400 });
  }, [instance, point?.latitude, point?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  function applyLink() {
    const result = parseLocationText(linkText);
    if ("error" in result) {
      setLinkError(result.error);
      return;
    }
    setLinkError("");
    setLinkText("");
    choose(result.point);
  }

  const mapMessage = !accessToken.startsWith("pk.") ? "لم يُضبط مفتاح Mapbox. يمكنك لصق الرابط أو كتابة الإحداثيات."
    : loaded && "error" in loaded ? loaded.error : !instance ? "جارٍ تحميل الخريطة…" : "";

  return (
    <fieldset className="location-field">
      <legend>{label}</legend>
      <div className="location-link">
        <Field label="رابط Google Maps أو الإحداثيات" error={linkError}
          hint="مثال: https://www.google.com/maps/@32.8872,13.1913,15z أو 32.8872, 13.1913">
          <input type="text" dir="ltr" value={linkText} placeholder="https://www.google.com/maps/…"
            onChange={(event) => setLinkText(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); applyLink(); } }} />
        </Field>
        <button type="button" onClick={applyLink}><Icon name="link" size={18} /> استخدام الرابط</button>
      </div>

      <div className="location-map">
        <div ref={containerRef} className="location-map-canvas" aria-label="خريطة اختيار الموقع. انقر لتحديد موقع النشاط أو اسحب الدبوس." />
        {mapMessage && <p className="location-map-message" role="status">{mapMessage}</p>}
      </div>
      <p className="field-hint">انقر على الخريطة لتحديد موقع النشاط، أو اسحب الدبوس لتعديله.</p>

      <div className="location-coordinates">
        <Field label="خط العرض" error={error}>
          <input name="latitude" type="number" dir="ltr" step="any" min={-90} max={90} value={latitude}
            onChange={(event) => setLatitude(event.target.value)} />
        </Field>
        <Field label="خط الطول">
          <input name="longitude" type="number" dir="ltr" step="any" min={-180} max={180} value={longitude}
            onChange={(event) => setLongitude(event.target.value)} />
        </Field>
        <div className="location-actions">
          {point && <a className="text-button" href={googleMapsLink(point)} target="_blank" rel="noreferrer">فتح في Google Maps</a>}
          {point && <button type="button" className="text-button danger" onClick={() => choose(null)}>إزالة الموقع</button>}
        </div>
      </div>
    </fieldset>
  );
}

// A point already chosen on the companies map is shown as text; the user goes back to the map to change it.
export default function LocationField({ chosen, ...props }: {
  label: string;
  initial: ReportLocation | null;
  error?: string;
  chosen?: boolean;
}) {
  if (!chosen || !props.initial) return <LocationPicker {...props} />;
  const latitude = props.initial.latitude.toFixed(6);
  const longitude = props.initial.longitude.toFixed(6);
  return (
    <div className="location-chosen">
      <Icon name="pin" />
      <span>{props.label} <bdi dir="ltr">{latitude}, {longitude}</bdi></span>
      <input type="hidden" name="latitude" value={latitude} />
      <input type="hidden" name="longitude" value={longitude} />
      {props.error && <small className="field-error" role="alert">{props.error}</small>}
    </div>
  );
}
