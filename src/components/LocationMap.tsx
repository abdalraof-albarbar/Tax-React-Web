import { useEffect, useRef, useState } from "react";
import { currentPosition } from "../map/currentPosition";
import MapControls from "../map/MapControls";
import MapMessage from "../map/MapMessage";
import type { MapPlace } from "../map/mapPlaces";
import MapSearch from "../map/MapSearch";
import { moveDuration } from "../map/moveDuration";
import { useMapboxMap } from "../map/useMapboxMap";
import type { Mapbox } from "../map/useMapboxMap";
import type { ReportLocation } from "../reportLocation";
import { mainColor } from "../statusTone";
import "../styles/location-map.css";

type Props = {
  initial: ReportLocation | null;
  choose: (point: ReportLocation) => void;
  close: () => void;
};

// A large map over the form. Nothing changes in the form until the user confirms the point.
export default function LocationMap({ initial, choose, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const marker = useRef<InstanceType<Mapbox["Marker"]> | null>(null);
  const [point, setPoint] = useState(initial);
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");
  const { ready, error, retry } = useMapboxMap(container, { start: initial, zoom: initial ? 16 : 12 });

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (!ready) return;
    const { map } = ready;
    const click = ({ lngLat }: { lngLat: { lat: number; lng: number } }) => setPoint({ latitude: lngLat.lat, longitude: lngLat.lng });
    map.on("click", click);
    return () => { map.off("click", click); };
  }, [ready]);

  // Keeps one draggable pin on the chosen point.
  useEffect(() => {
    if (!ready || !point) return;
    if (!marker.current) {
      const pin = new ready.sdk.Marker({ color: mainColor, draggable: true });
      pin.on("dragend", () => {
        const { lat, lng } = pin.getLngLat();
        setPoint({ latitude: lat, longitude: lng });
      });
      marker.current = pin;
    }
    marker.current.setLngLat([point.longitude, point.latitude]).addTo(ready.map);
  }, [ready, point]);

  function moveTo(target: ReportLocation, zoom: number) {
    ready?.map.flyTo({ center: [target.longitude, target.latitude], zoom, duration: moveDuration(700) });
  }

  function openPlace(place: MapPlace) {
    // A city or a street only moves the map, so the exact place is still picked by hand.
    if (place.kind === "area") {
      moveTo(place.point, 14);
      return;
    }
    setPoint(place.point);
    moveTo(place.point, 17);
  }

  async function goToMyPosition() {
    setLocating(true);
    setLocateError("");
    try {
      const position = await currentPosition();
      setPoint(position);
      moveTo(position, 17);
    } catch (failure) {
      setLocateError(failure instanceof Error ? failure.message : "تعذّر تحديد موقعك.");
    } finally {
      setLocating(false);
    }
  }

  return (
    <dialog ref={dialog} className="location-map-dialog" aria-label="اختيار الموقع من الخريطة"
      onCancel={(event) => {
        // The form is in another dialog under this one, and it must stay open.
        event.preventDefault();
        event.stopPropagation();
        close();
      }}>
      <div className="location-map-head">
        <MapSearch map={ready?.map} onPlace={openPlace} />
        <button type="button" className="icon-button" aria-label="إغلاق الخريطة" onClick={close}>×</button>
      </div>

      <div className="location-map-body">
        <div ref={container} className="location-map-canvas" />
        <MapMessage loading={!ready} error={error} onRetry={retry} />
        <MapControls map={ready?.map} onLocate={() => { void goToMyPosition(); }} locating={locating} />
      </div>

      <div className="location-map-foot">
        {locateError && <p className="notice" role="alert">{locateError}</p>}
        <p role="status">
          {point ? <bdi dir="ltr">{point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}</bdi> : "اضغط على مكان النشاط في الخريطة."}
        </p>
        <button type="button" onClick={close}>إلغاء</button>
        <button type="button" className="primary" disabled={!point} onClick={() => { if (point) choose(point); }}>تأكيد الموقع</button>
      </div>
    </dialog>
  );
}
