import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import type { GeoJSONSource, MapMouseEvent } from "mapbox-gl/esm";
import type { ApiRequest, SignedInUser } from "../api";
import MapSearch from "../components/MapSearch";
import ResourceDetails from "../components/ResourceDetails";
import ResourceForm from "../components/ResourceForm";
import { Icon } from "../components/UI";
import { useMapboxMap } from "../components/useMapboxMap";
import type { MapReady } from "../components/useMapboxMap";
import { featureProperty, metersBetween, placeOfFeature, searchable } from "../mapPlaces";
import type { MapPlace } from "../mapPlaces";
import type { ReportLocation } from "../reportLocation";
import { useBusinessPins } from "./useBusinessPins";
import type { BusinessPin } from "./useBusinessPins";
import "../styles/business-map.css";

type Selection = { point: ReportLocation; name: string; pin?: BusinessPin };
type Panel = { kind: "create"; name: string; point: ReportLocation } | { kind: "view"; pin: BusinessPin };

const pinLayer = "registered-businesses";
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const noPins: BusinessPin[] = [];

function addPinLayers(map: MapReady["map"]) {
  map.addSource(pinLayer, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
  map.addLayer({
    id: pinLayer, type: "circle", source: pinLayer,
    paint: { "circle-radius": 9, "circle-color": "#0f766e", "circle-stroke-color": "#ffffff", "circle-stroke-width": 3 },
  });
  map.addLayer({
    id: `${pinLayer}-names`, type: "symbol", source: pinLayer, minzoom: 12,
    layout: { "text-field": ["get", "name"], "text-size": 13, "text-offset": [0, 1.2], "text-anchor": "top" },
    paint: { "text-color": "#115e59", "text-halo-color": "#ffffff", "text-halo-width": 2 },
  });
}

// Moves the map when the popup sits under the floating card or the side panel.
function revealPopup(map: MapReady["map"], popup: HTMLElement, covers: Iterable<Element>) {
  const box = popup.getBoundingClientRect();
  const frame = map.getContainer().getBoundingClientRect();
  const gap = 12;
  for (const cover of covers) {
    const other = cover.getBoundingClientRect();
    if (box.right <= other.left || box.left >= other.right || box.bottom <= other.top || box.top >= other.bottom) continue;
    const below = other.bottom + gap - box.top;
    const above = other.top - gap - box.bottom;
    const toLeft = other.left - gap - box.right;
    const toRight = other.right + gap - box.left;
    const moves: [number, number][] = [];
    if (box.bottom + below <= frame.bottom) moves.push([0, below]);
    if (box.top + above >= frame.top) moves.push([0, above]);
    if (box.left + toLeft >= frame.left) moves.push([toLeft, 0]);
    if (box.right + toRight <= frame.right) moves.push([toRight, 0]);
    const [nearest] = moves.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    if (nearest) map.panBy([-nearest[0], -nearest[1]], { duration: reducedMotion() ? 0 : 300 });
    return;
  }
}

// The map fills the page. The tabs and search float over it, and adding happens in a side panel so the map stays visible.
export default function BusinessMap({ request, user, tabs }: { request: ApiRequest; user: SignedInUser; tabs: ReactNode }) {
  const frame = useRef<HTMLElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [popupNode] = useState(() => document.createElement("div"));
  const { ready, error } = useMapboxMap(container);
  const { data, error: pinsError, reload } = useBusinessPins(request);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [busy, setBusy] = useState(false);
  const canAdd = user.role === "admin";
  const adding = panel?.kind === "create" && panel.point === selection?.point;
  const pins = data?.pins ?? noPins;
  // A place on the map that is already in the register opens as registered.
  const registered = selection?.pin ?? (selection?.name ? pins.find((pin) =>
    searchable(pin.name) === searchable(selection.name) && metersBetween(pin.point, selection.point) < 60) : undefined);

  useEffect(() => {
    if (!ready) return;
    const { map } = ready;
    if (!map.getSource(pinLayer)) addPinLayers(map);
    map.getSource<GeoJSONSource>(pinLayer)?.setData({
      type: "FeatureCollection",
      features: pins.map(({ id, name, point }) => ({
        type: "Feature", properties: { id, name }, geometry: { type: "Point", coordinates: [point.longitude, point.latitude] },
      })),
    });

    const targetAt = ({ point }: MapMouseEvent): Selection | null => {
      const [pinned] = map.queryRenderedFeatures([[point.x - 6, point.y - 6], [point.x + 6, point.y + 6]], { layers: [pinLayer] });
      const pin = pinned && pins.find((item) => item.id === featureProperty(pinned, "id"));
      if (pin) return { point: pin.point, name: pin.name, pin };
      const [feature] = map.queryRenderedFeatures([[point.x - 4, point.y - 4], [point.x + 4, point.y + 4]], { layers: ["poi-label"] });
      const place = feature && placeOfFeature(feature);
      return place ? { point: place.point, name: place.name } : null;
    };
    const click = (event: MapMouseEvent) => setSelection(targetAt(event));
    const rightClick = (event: MapMouseEvent) => {
      event.originalEvent.preventDefault();
      setSelection(targetAt(event) ?? { point: { latitude: event.lngLat.lat, longitude: event.lngLat.lng }, name: "" });
    };
    const hover = (event: MapMouseEvent) => { map.getCanvas().style.cursor = targetAt(event) ? "pointer" : ""; };
    map.on("click", click);
    map.on("contextmenu", rightClick);
    map.on("mousemove", hover);
    return () => {
      map.off("click", click);
      map.off("contextmenu", rightClick);
      map.off("mousemove", hover);
    };
  }, [ready, pins]);

  useEffect(() => {
    if (!ready || !selection) return;
    const { map, sdk } = ready;
    const at: [number, number] = [selection.point.longitude, selection.point.latitude];
    const marker = selection.pin ? null : new sdk.Marker({ color: "#d97706" }).setLngLat(at).addTo(map);
    const popup = new sdk.Popup({ closeButton: false, closeOnClick: false, maxWidth: "300px", className: "business-popup", focusAfterOpen: false,
      offset: { bottom: [0, marker ? -40 : -14], top: [0, 14], left: [16, 0], right: [-16, 0] } })
      .setLngLat(at).setDOMContent(popupNode).addTo(map);
    return () => {
      popup.remove();
      marker?.remove();
    };
  }, [ready, selection, popupNode]);

  // Runs again when the side panel opens, because it can cover the selected place.
  useEffect(() => {
    if (!ready || !selection) return;
    const { map } = ready;
    const reveal = () => {
      const popup = map.getContainer().querySelector<HTMLElement>(".business-popup");
      if (popup && frame.current) revealPopup(map, popup, frame.current.querySelectorAll(".business-map-card, .business-map-panel"));
    };
    if (map.isMoving()) map.once("moveend", reveal);
    else reveal();
    return () => { map.off("moveend", reveal); };
  }, [ready, selection, panel]);

  function show(next: Selection | null, point: ReportLocation, zoom: number) {
    const camera = { center: [point.longitude, point.latitude] as [number, number], zoom };
    if (reducedMotion()) ready?.map.jumpTo(camera);
    else ready?.map.flyTo({ ...camera, offset: [0, 60], duration: 900 });
    setSelection(next);
  }

  function openPlace(place: MapPlace) {
    // A city or a street only moves the map; a shop or a pasted point can be added.
    if (place.kind === "area") show(null, place.point, 14);
    else show({ point: place.point, name: place.kind === "business" ? place.name : "" }, place.point, 17);
  }

  const close = () => { if (!busy) setPanel(null); };

  return (
    <section ref={frame} className="business-map" aria-label="خريطة الشركات">
      <div ref={container} className="business-map-canvas" />
      {(error || !ready) && <p className="business-map-message" role={error ? "alert" : "status"}>{error || "جارٍ تحميل الخريطة…"}</p>}

      <div className="business-map-card">
        {tabs}
        <MapSearch map={ready?.map} pins={pins} onPlace={openPlace}
          onPin={(pin) => show({ point: pin.point, name: pin.name, pin }, pin.point, 17)} />
        <div className="business-map-hint">
          <p>{canAdd ? "اضغط على أي نشاط لإضافته، أو كليك يمين على أي نقطة." : "اضغط على شركة مسجلة لعرض تفاصيلها."}</p>
          {data && <span className="count">{`${pins.length.toLocaleString("ar-LY")} من ${data.total.toLocaleString("ar-LY")} على الخريطة`}</span>}
        </div>
        {data && data.read < data.total && <p className="muted">{`قُرئت أول ${data.read.toLocaleString("ar-LY")} شركة فقط.`}</p>}
        {pinsError && <p className="notice" role="alert">{pinsError} <button className="text-button" onClick={reload}>إعادة المحاولة</button></p>}
      </div>

      {panel && (
        <aside className="business-map-panel" aria-label={panel.kind === "create" ? "إضافة شركة" : "تفاصيل شركة"}
          onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
          <div className="modal-head">
            <h2><span className="modal-icon"><Icon name="companies" /></span>{panel.kind === "create" ? "إضافة شركة" : "تفاصيل شركة"}</h2>
            <button type="button" className="icon-button" onClick={close} aria-label="إغلاق">×</button>
          </div>
          {panel.kind === "create" ? (
            <ResourceForm key={`${panel.name}${panel.point.latitude}${panel.point.longitude}`} request={request} user={user}
              resource="businesses" ownAccount={false} onBusy={setBusy} close={close} initial={{ name: panel.name, ...panel.point }}
              complete={() => { setPanel(null); setSelection(null); reload(); }} />
          ) : <ResourceDetails key={panel.pin.id} request={request} resource="businesses" id={panel.pin.id} initial={panel.pin.row} />}
        </aside>
      )}

      {selection && createPortal(
        <div className="business-popup-body" dir="rtl">
          <strong>{registered?.name || selection.name || "نقطة على الخريطة"}</strong>
          <small>{registered ? `مسجلة برقم ${registered.id}`
            : <bdi dir="ltr">{selection.point.latitude.toFixed(6)}, {selection.point.longitude.toFixed(6)}</bdi>}</small>
          {registered ? <button type="button" disabled={busy} onClick={() => setPanel({ kind: "view", pin: registered })}>عرض التفاصيل</button>
            : adding ? null : canAdd ? <button type="button" className="primary" disabled={busy}
              onClick={() => setPanel({ kind: "create", name: selection.name, point: selection.point })}>
              <Icon name="plus" size={18} /> {selection.name ? "إضافة هذا النشاط" : "إضافة شركة هنا"}
            </button> : <small>غير مسجلة. إضافة الشركات متاحة للأدمن.</small>}
          <button type="button" className="icon-button" aria-label="إغلاق" onClick={() => setSelection(null)}>×</button>
        </div>, popupNode)}
    </section>
  );
}
