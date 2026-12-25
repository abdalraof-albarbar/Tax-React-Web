import { lazy, Suspense, useRef, useState } from "react";
import type { ClipboardEvent, KeyboardEvent } from "react";
import { googleMapsLink, parseLocationText } from "../locationLink";
import type { ReportLocation } from "../reportLocation";
import { Field, Icon } from "./UI";
import "../styles/location-field.css";

const LocationMap = lazy(() => import("./LocationMap"));

type Props = {
  label: string;
  initial: ReportLocation | null;
  error?: string;
  // The point was already picked on the companies map, so it is only shown here.
  chosen?: boolean;
};

// Two ways to set the location: paste a Google Maps link, or pick the point on a large map.
// A location is required: the inspector must be within 50 meters of it to start a visit. So it can be changed, not removed.
// The hidden inputs are named latitude and longitude, so the form sends them like any other field.
export default function LocationField({ label, initial, error, chosen = false }: Props) {
  const linkInput = useRef<HTMLInputElement>(null);
  const [point, setPoint] = useState(initial);
  const [link, setLink] = useState("");
  const [linkError, setLinkError] = useState("");
  const [mapOpen, setMapOpen] = useState(false);
  const latitude = point ? point.latitude.toFixed(6) : "";
  const longitude = point ? point.longitude.toFixed(6) : "";

  // The browser refuses to save the form while the link has an error.
  function showLinkError(message: string) {
    setLinkError(message);
    linkInput.current?.setCustomValidity(message);
  }

  function changeLink(text: string) {
    setLink(text);
    showLinkError("");
  }

  function choose(next: ReportLocation) {
    setPoint(next);
    changeLink("");
  }

  function readLink(text: string) {
    if (!text.trim()) return;
    const result = parseLocationText(text);
    if ("point" in result) choose(result.point);
    else showLinkError(result.error);
  }

  function pasteLink(event: ClipboardEvent<HTMLInputElement>) {
    event.preventDefault();
    const text = event.clipboardData.getData("text");
    changeLink(text);
    readLink(text);
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key !== "Enter") return;
    // Enter reads the link instead of saving the form.
    event.preventDefault();
    readLink(link);
  }

  return (
    <fieldset className="location-field">
      <legend>{label}</legend>
      <input type="hidden" name="latitude" value={latitude} />
      <input type="hidden" name="longitude" value={longitude} />

      <div className={point ? "location-chosen" : "location-chosen empty-location"}>
        <Icon name="pin" />
        {point ? <bdi dir="ltr">{latitude}, {longitude}</bdi> : <span>لم يُحدد الموقع بعد</span>}
        {point && <a className="text-button" href={googleMapsLink(point)} target="_blank" rel="noreferrer">فتح في Google Maps</a>}
      </div>
      {error && <small className="field-error" role="alert">{error}</small>}

      {!chosen && (
        <div className="location-ways">
          <Field label="رابط Google Maps أو الإحداثيات" error={linkError}>
            <input ref={linkInput} dir="ltr" required={!point} placeholder="https://www.google.com/maps/…" value={link}
              onChange={(event) => changeLink(event.target.value)}
              onPaste={pasteLink} onKeyDown={handleKey} onBlur={() => readLink(link)} />
          </Field>
          <button type="button" onClick={() => setMapOpen(true)}>
            <Icon name="map" size={18} /> {point ? "تغيير من الخريطة" : "اختيار من الخريطة"}
          </button>
        </div>
      )}

      {mapOpen && (
        <Suspense fallback={<p className="muted" role="status">جارٍ تحميل الخريطة…</p>}>
          <LocationMap initial={point} close={() => setMapOpen(false)} choose={(next) => {
            choose(next);
            setMapOpen(false);
          }} />
        </Suspense>
      )}
    </fieldset>
  );
}
