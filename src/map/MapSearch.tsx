import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import type { Map as MapboxMap } from "mapbox-gl/esm";
import { looksLikeLocation, parseLocationText } from "../locationLink";
import { placesOnMap, searchable, searchMapbox } from "./mapPlaces";
import type { MapPlace } from "./mapPlaces";
import type { BusinessPin } from "../pages/useBusinessPins";
import { Icon } from "../components/UI";

const noPins: BusinessPin[] = [];

type Found = { query: string; view: number; onMap: MapPlace[]; mapbox: MapPlace[]; error?: string };

function Results({ title, places, choose }: { title: string; places: MapPlace[]; choose: (place: MapPlace) => void }) {
  if (!places.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      {places.map((place) => (
        <button type="button" key={`${place.name}${place.point.latitude}${place.point.longitude}`} onClick={() => choose(place)}>
          <Icon name={place.kind === "business" ? "companies" : "pin"} size={18} />
          <span><strong>{place.name}</strong>{place.detail && <small>{place.detail}</small>}</span>
        </button>
      ))}
    </section>
  );
}

// Looks in three places: registered companies, the places drawn on the map, and Mapbox search.
export default function MapSearch({ map, pins = noPins, onPlace, onPin }: {
  map: MapboxMap | undefined;
  pins?: BusinessPin[];
  onPlace: (place: MapPlace) => void;
  onPin?: (pin: BusinessPin) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<Found | null>(null);
  // Counts the map moves, because the results belong to the part of the map that was visible.
  const [view, setView] = useState(0);
  const query = text.trim();
  const isLocation = looksLikeLocation(query);
  const active = open && query.length >= 2;
  const current = found?.query === query && found.view === view ? found : null;

  useEffect(() => {
    if (!map) return;
    const moved = () => setView((previous) => previous + 1);
    map.on("moveend", moved);
    return () => { map.off("moveend", moved); };
  }, [map]);

  useEffect(() => {
    if (!map || !active || isLocation) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      const onMap = placesOnMap(map, query);
      const { lat, lng } = map.getCenter();
      searchMapbox(query, { latitude: lat, longitude: lng }, controller.signal).then(
        (mapbox) => { if (!controller.signal.aborted) setFound({ query, view, onMap, mapbox }); },
        (error: unknown) => {
          if (controller.signal.aborted) return;
          setFound({ query, view, onMap, mapbox: [], error: error instanceof Error ? error.message : "تعذّر البحث." });
        },
      );
    }, 400);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [map, query, view, active, isLocation]);

  const location = active && isLocation ? parseLocationText(query) : null;
  const locationPlace: MapPlace | null = location && "point" in location ? {
    name: "الذهاب إلى هذه النقطة",
    detail: `${location.point.latitude.toFixed(6)}, ${location.point.longitude.toFixed(6)}`,
    point: location.point,
    kind: "point",
  } : null;
  const registered = active && !isLocation
    ? pins.filter((pin) => searchable(pin.name).includes(searchable(query)) || pin.id.includes(query)).slice(0, 5) : [];
  const empty = current && !current.error && !registered.length && !current.onMap.length && !current.mapbox.length;

  function choose(place: MapPlace) {
    setOpen(false);
    onPlace(place);
  }

  function handleKey(event: KeyboardEvent) {
    const inInput = event.target instanceof HTMLInputElement;
    // The search can be inside a form or a dialog: Enter must not save it, and Escape closes only the results.
    if (event.key === "Enter" && inInput) {
      event.preventDefault();
      if (locationPlace) choose(locationPlace);
    }
    if (event.key === "Escape" && active) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div className="map-search" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={handleKey}>
      <label className="search">
        <Icon name="search" />
        <input type="text" aria-label="البحث في الخريطة" placeholder="ابحث عن نشاط أو منطقة، أو الصق رابطًا…" value={text}
          onFocus={() => setOpen(true)} onChange={(event) => { setText(event.target.value); setOpen(true); }} />
      </label>
      {active && (
        <div className="map-search-results">
          {location && "error" in location && <p role="alert">{location.error}</p>}
          {locationPlace && <Results title="موقع محدد" choose={choose} places={[locationPlace]} />}
          {registered.length > 0 && <section>
            <h3>شركات مسجلة</h3>
            {registered.map((pin) => <button type="button" key={pin.id} onClick={() => { setOpen(false); onPin?.(pin); }}>
              <Icon name="check" size={18} /><span><strong>{pin.name}</strong><small>{pin.id}</small></span>
            </button>)}
          </section>}
          {current && <Results title="أنشطة قريبة على الخريطة" places={current.onMap} choose={choose} />}
          {current && <Results title="أماكن في ليبيا" places={current.mapbox} choose={choose} />}
          {current?.error && <p role="alert">{current.error}</p>}
          {!isLocation && !map && <p role="status">البحث عن الأماكن يحتاج الخريطة، وهي لم تُحمّل بعد.</p>}
          {!isLocation && map && !current && <p role="status">جارٍ البحث…</p>}
          {empty && <p role="status">لا توجد نتائج. حرّك الخريطة وقرّبها من المنطقة ثم ابحث، أو اضغط كليك يمين على الموقع.</p>}
        </div>
      )}
    </div>
  );
}
