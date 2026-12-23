import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import type { MapMouseEvent, MapTouchEvent } from "mapbox-gl/esm";
import type { ApiRequest, SignedInUser } from "../api";
import ResourceDetails from "../components/ResourceDetails";
import ResourceForm from "../components/ResourceForm";
import { Icon } from "../components/UI";
import { currentPosition } from "../map/currentPosition";
import { fitPins } from "../map/fitPins";
import MapControls from "../map/MapControls";
import MapMessage from "../map/MapMessage";
import { mapCovers } from "../map/mapCovers";
import { metersBetween, placeOfFeature, searchable } from "../map/mapPlaces";
import type { MapPlace } from "../map/mapPlaces";
import MapSearch from "../map/MapSearch";
import { moveDuration } from "../map/moveDuration";
import { onLongPress } from "../map/onLongPress";
import { clusterAt, openCluster, pinAt } from "../map/pinLayers";
import StatusChips from "../map/StatusChips";
import { useMapboxMap } from "../map/useMapboxMap";
import { useMapPins } from "../map/useMapPins";
import { useMapPopup } from "../map/useMapPopup";
import type { ReportLocation } from "../reportLocation";
import BusinessPopup from "./BusinessPopup";
import { useBusinessPins } from "./useBusinessPins";
import type { BusinessPin } from "./useBusinessPins";
import "../styles/business-map.css";

type Selection = { point: ReportLocation; name: string; pin?: BusinessPin };
type Panel = { kind: "create"; name: string; point: ReportLocation } | { kind: "view"; pin: BusinessPin };

const sameBusinessMeters = 60;

// A shop drawn on the map may already be in the register. It can also be another branch with the same name,
// so the popup only points to the registered one and still allows adding.
function findSameName(selection: Selection | null, pins: BusinessPin[]) {
  if (!selection?.name || selection.pin) return undefined;
  return pins.find((pin) => searchable(pin.name) === searchable(selection.name)
    && metersBetween(pin.point, selection.point) < sameBusinessMeters);
}

// The map fills the page. The tabs and search float over it, and adding happens in a side panel so the map stays visible.
export default function BusinessMap({ request, user, tabs }: { request: ApiRequest; user: SignedInUser; tabs: ReactNode }) {
  const frame = useRef<HTMLElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [popupNode] = useState(() => document.createElement("div"));
  const { ready, error, retry } = useMapboxMap(container);
  const { pins, read, total, error: pinsError, reload } = useBusinessPins(request);
  const [status, setStatus] = useState("");
  const [selection, setSelection] = useState<Selection | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");

  const canAdd = user.role === "admin";
  const adding = panel?.kind === "create" && panel.point === selection?.point;
  const registered = selection?.pin;
  const sameName = findSameName(selection, pins);
  const shownPins = useMemo(() => pins.filter((pin) => !status || pin.status === status), [pins, status]);

  useMapPins(ready, frame, shownPins, registered?.id ?? "");
  useMapPopup({ ready, frame, node: popupNode, point: selection?.point, withMarker: !registered, panel });

  useEffect(() => {
    if (!ready) return;
    const { map } = ready;

    // What is under the pointer: a registered company, or a shop drawn by Mapbox.
    const targetAt = ({ point }: MapMouseEvent): Selection | null => {
      const pin = pinAt(map, point, shownPins);
      if (pin) return { point: pin.point, name: pin.name, pin };
      const [feature] = map.queryRenderedFeatures([[point.x - 4, point.y - 4], [point.x + 4, point.y + 4]], { layers: ["poi-label"] });
      const place = feature && placeOfFeature(feature);
      return place ? { point: place.point, name: place.name } : null;
    };
    const click = (event: MapMouseEvent) => {
      const cluster = clusterAt(map, event.point);
      if (cluster) openCluster(map, cluster, moveDuration(500));
      else setSelection(targetAt(event));
    };
    // Right click and long press always take the exact point, even beside a shop or a pin.
    const pickPoint = (event: MapMouseEvent | MapTouchEvent) => {
      const point = { latitude: event.lngLat.lat, longitude: event.lngLat.lng };
      setSelection({ point, name: "" });
    };
    const rightClick = (event: MapMouseEvent) => {
      event.originalEvent.preventDefault();
      pickPoint(event);
    };
    const hover = (event: MapMouseEvent) => {
      const clickable = clusterAt(map, event.point) || targetAt(event);
      map.getCanvas().style.cursor = clickable ? "pointer" : "";
    };

    const stopLongPress = onLongPress(map, pickPoint);
    map.on("click", click);
    map.on("contextmenu", rightClick);
    map.on("mousemove", hover);
    return () => {
      stopLongPress();
      map.off("click", click);
      map.off("contextmenu", rightClick);
      map.off("mousemove", hover);
    };
  }, [ready, shownPins]);

  function show(next: Selection | null, point: ReportLocation, zoom: number) {
    ready?.map.flyTo({ center: [point.longitude, point.latitude], zoom, offset: [0, 60], duration: moveDuration(900) });
    setSelection(next);
  }

  function openPin(pin: BusinessPin) {
    setStatus("");
    show({ point: pin.point, name: pin.name, pin }, pin.point, 17);
  }

  function openPlace(place: MapPlace) {
    // A city or a street only moves the map; a shop or a pasted point can be added.
    if (place.kind === "area") show(null, place.point, 14);
    else show({ point: place.point, name: place.kind === "business" ? place.name : "" }, place.point, 17);
  }

  async function goToMyPosition() {
    setLocating(true);
    setLocateError("");
    try {
      const point = await currentPosition();
      show({ point, name: "" }, point, 17);
    } catch (failure) {
      setLocateError(failure instanceof Error ? failure.message : "تعذّر تحديد موقعك.");
    } finally {
      setLocating(false);
    }
  }

  function showAll() {
    if (!ready) return;
    setSelection(null);
    fitPins(ready, shownPins, mapCovers(frame.current), moveDuration(700));
  }

  function changeStatus(next: string) {
    setStatus(next);
    setSelection(null);
  }

  function closePanel() {
    if (!busy) setPanel(null);
  }

  function finishAdding() {
    setPanel(null);
    setSelection(null);
    reload();
  }

  const panelTitle = panel?.kind === "create" ? "إضافة شركة" : "تفاصيل شركة";

  return (
    <section ref={frame} className="full-map" aria-label="خريطة الشركات">
      <div ref={container} className="full-map-canvas" />
      <MapMessage loading={!ready} error={error} onRetry={retry} />

      <div className="full-map-card" data-map-cover>
        {tabs}
        <MapSearch map={ready?.map} pins={pins} onPlace={openPlace} onPin={openPin} />
        <StatusChips statuses={pins.map((pin) => pin.status ?? "")} value={status} onChange={changeStatus} />
        <div className="full-map-hint">
          {canAdd ? (
            <p>
              اضغط على أي نشاط لإضافته، أو <span className="mouse-only">كليك يمين</span>
              <span className="touch-only">اضغط مطوّلًا</span> على أي نقطة.
            </p>
          ) : <p>اضغط على شركة مسجلة لعرض تفاصيلها.</p>}
          {total !== undefined && (
            <span className="count">{pins.length.toLocaleString("ar-LY")} من {total.toLocaleString("ar-LY")} على الخريطة</span>
          )}
        </div>
        {total !== undefined && read < total && <p className="muted">{`قُرئت أول ${read.toLocaleString("ar-LY")} شركة فقط.`}</p>}
        {pinsError && <p className="notice" role="alert">{pinsError} <button className="text-button" onClick={reload}>إعادة المحاولة</button></p>}
        {locateError && <p className="notice" role="alert">{locateError}</p>}
      </div>

      <MapControls map={ready?.map} onShowAll={showAll}
        onLocate={() => { void goToMyPosition(); }} locating={locating} />

      {panel && (
        <aside className="business-map-panel" data-map-cover aria-label={panelTitle}
          onKeyDown={(event) => { if (event.key === "Escape") closePanel(); }}>
          <div className="modal-head">
            <h2><span className="modal-icon"><Icon name="companies" /></span>{panelTitle}</h2>
            <button type="button" className="icon-button" onClick={closePanel} aria-label="إغلاق">×</button>
          </div>
          {panel.kind === "create" ? (
            <ResourceForm key={`${panel.name}${panel.point.latitude}${panel.point.longitude}`} request={request} user={user}
              resource="businesses" ownAccount={false} onBusy={setBusy} close={closePanel} initial={{ name: panel.name, ...panel.point }}
              complete={finishAdding} />
          ) : <ResourceDetails key={panel.pin.id} request={request} user={user} resource="businesses" id={panel.pin.id} initial={panel.pin.row} />}
        </aside>
      )}

      {selection && createPortal(
        <BusinessPopup name={selection.name} point={selection.point} registered={registered} sameName={sameName} canAdd={canAdd} adding={adding} busy={busy}
          onView={(pin) => setPanel({ kind: "view", pin })}
          onAdd={() => setPanel({ kind: "create", name: selection.name, point: selection.point })}
          onClose={() => setSelection(null)} />,
        popupNode,
      )}
    </section>
  );
}
