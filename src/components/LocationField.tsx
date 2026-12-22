import { useEffect, useRef, useState } from "react";
import { googleMapsLink } from "../locationLink";
import MapControls from "../map/MapControls";
import type { MapPlace } from "../map/mapPlaces";
import MapSearch from "../map/MapSearch";
import { moveDuration } from "../map/moveDuration";
import { useMapboxMap } from "../map/useMapboxMap";
import type { Mapbox } from "../map/useMapboxMap";
import type { ReportLocation } from "../reportLocation";
import { Field, Icon } from "./UI";
import "../styles/location-field.css";

function pointOf(latitude: string, longitude: string): ReportLocation | null {
  if (!latitude.trim() || !longitude.trim()) return null;
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { latitude: lat, longitude: lng } : null;
}

// Picks a point three ways: search or paste a Google Maps link, click or drag on the map, or type the numbers.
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
  const { ready, error: mapError } = useMapboxMap(containerRef, {
    start: initial,
    zoom: initial ? 15 : 11,
    insideForm: true,
  });
  const point = pointOf(latitude, longitude);

  function choose(next: ReportLocation | null) {
    setLatitude(next ? next.latitude.toFixed(6) : "");
    setLongitude(next ? next.longitude.toFixed(6) : "");
  }

  function openPlace(place: MapPlace) {
    // A city or a street only moves the map, so the exact place is still picked by hand.
    if (place.kind !== "area") {
      choose(place.point);
      return;
    }
    ready?.map.flyTo({ center: [place.point.longitude, place.point.latitude], zoom: 14, duration: moveDuration(700) });
  }

  useEffect(() => {
    if (!ready) return;
    const { map } = ready;
    const click = ({ lngLat }: { lngLat: { lat: number; lng: number } }) => choose({ latitude: lngLat.lat, longitude: lngLat.lng });
    map.on("click", click);
    return () => { map.off("click", click); };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const { map, sdk } = ready;
    if (!point) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    const position: [number, number] = [point.longitude, point.latitude];
    if (markerRef.current) {
      markerRef.current.setLngLat(position);
    } else {
      const marker = new sdk.Marker({ color: "#0f766e", draggable: true });
      marker.on("dragend", () => {
        const { lat, lng } = marker.getLngLat();
        choose({ latitude: lat, longitude: lng });
      });
      markerRef.current = marker.setLngLat(position).addTo(map);
    }
    map.easeTo({ center: position, zoom: Math.max(map.getZoom(), 14), duration: moveDuration(400) });
  }, [ready, point?.latitude, point?.longitude]); // eslint-disable-line react-hooks/exhaustive-deps

  const mapMessage = mapError ? `${mapError} يمكنك لصق الرابط أو كتابة الإحداثيات.` : ready ? "" : "جارٍ تحميل الخريطة…";

  return (
    <fieldset className="location-field">
      <legend>{label}</legend>
      <MapSearch map={ready?.map} onPlace={openPlace} />

      <div className="location-map">
        <div ref={containerRef} className="location-map-canvas" aria-label="خريطة اختيار الموقع. انقر لتحديد موقع النشاط أو اسحب الدبوس." />
        {mapMessage && <p className="location-map-message" role="status">{mapMessage}</p>}
        <MapControls map={ready?.map} />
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
