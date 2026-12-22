import axios from "axios";
import type { GeoJSONFeature, Map as MapboxMap } from "mapbox-gl/esm";
import type { ReportLocation } from "../reportLocation";

export const mapboxToken = (import.meta.env.VITE_MAPBOX_ACCESS_TOKEN ?? "").trim();

// business: a shop or office; area: a city or street; point: coordinates typed by the user.
export type MapPlace = { name: string; detail: string; point: ReportLocation; kind: "business" | "area" | "point" };

// أ إ آ, ة and ى are often typed as ا, ه and ي, so both sides are compared without the difference.
export function searchable(text: string) {
  return text.toLocaleLowerCase("ar-LY").replace(/[\u064B-\u065F\u0640]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").trim();
}

export function metersBetween(a: ReportLocation, b: ReportLocation) {
  const radians = Math.PI / 180;
  const x = (b.longitude - a.longitude) * radians * Math.cos(((a.latitude + b.latitude) / 2) * radians);
  const y = (b.latitude - a.latitude) * radians;
  return Math.hypot(x, y) * 6371000;
}

// mapbox-gl leaves these two fields untyped unless @types/geojson is installed.
type PointFeature = { properties: Record<string, unknown> | null; geometry: { type: string; coordinates: [number, number] } };

export function featureProperty(feature: GeoJSONFeature, name: string) {
  return String((feature as unknown as PointFeature).properties?.[name] ?? "").trim();
}

// A shop, bank or office drawn on the Mapbox map. Places without a name are skipped.
export function placeOfFeature(feature: GeoJSONFeature): MapPlace | null {
  const { geometry } = feature as unknown as PointFeature;
  const name = featureProperty(feature, "name_ar") || featureProperty(feature, "name");
  if (!name || geometry.type !== "Point") return null;
  const [longitude, latitude] = geometry.coordinates;
  return { name, detail: "على الخريطة", point: { latitude, longitude }, kind: "business" };
}

// Searches the places in the part of the map that is already loaded.
export function placesOnMap(map: MapboxMap, query: string, limit = 6): MapPlace[] {
  const wanted = searchable(query);
  const { lat, lng } = map.getCenter();
  const center = { latitude: lat, longitude: lng };
  const found = new Map<string, MapPlace>();
  for (const feature of map.querySourceFeatures("composite", { sourceLayer: "poi_label" })) {
    const place = placeOfFeature(feature);
    if (!place || !searchable(place.name).includes(wanted)) continue;
    // Neighbouring tiles repeat the same place.
    found.set(`${place.name}|${place.point.latitude.toFixed(3)}|${place.point.longitude.toFixed(3)}`, place);
  }
  return [...found.values()]
    .sort((a, b) => metersBetween(center, a.point) - metersBetween(center, b.point))
    .slice(0, limit);
}

type SearchFeature = {
  geometry: { coordinates: [number, number] };
  properties: { name: string; name_preferred?: string; place_formatted?: string; feature_type: string };
};

// Mapbox search: cities, streets and known places in Libya, nearest to the map centre first.
export async function searchMapbox(query: string, near: ReportLocation, signal: AbortSignal): Promise<MapPlace[]> {
  const { status, data } = await axios.get<{ features: SearchFeature[] }>("https://api.mapbox.com/search/searchbox/v1/forward", {
    signal,
    validateStatus: () => true,
    params: {
      q: query,
      country: "ly",
      language: "ar",
      limit: 5,
      proximity: `${near.longitude},${near.latitude}`,
      access_token: mapboxToken,
    },
  });
  if (status === 429) throw new Error("طلبات بحث كثيرة. انتظر قليلًا ثم حاول مجددًا.");
  if (status !== 200) throw new Error(`تعذّر البحث في Mapbox (${status}).`);
  return data.features.map(({ geometry, properties }) => ({
    name: properties.name_preferred || properties.name,
    detail: properties.place_formatted ?? "",
    point: { latitude: geometry.coordinates[1], longitude: geometry.coordinates[0] },
    kind: properties.feature_type === "poi" ? "business" : "area",
  }));
}
