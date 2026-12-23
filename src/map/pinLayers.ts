import type { GeoJSONSource, Map as MapboxMap, PointLike } from "mapbox-gl/esm";
import type { ReportLocation } from "../reportLocation";
import { statusColor, toneColors } from "../statusTone";
import { featureProperty } from "./mapPlaces";

// A pin without a status, such as a report, has the main color.
export type MapPin = { id: string; name: string; status?: string; point: ReportLocation };

const source = "pins";
const layers = {
  clusters: "pin-clusters",
  clusterCounts: "pin-cluster-counts",
  selected: "pin-selected",
  pins: "pin-circles",
  names: "pin-names",
};

const isCluster = ["has", "point_count"];
const isPin = ["!", isCluster];
const withId = (id: string) => ["==", ["get", "id"], id];

// Pins that are close together are drawn as one circle with their number until the map is zoomed in.
export function addPinLayers(map: MapboxMap) {
  if (map.getSource(source)) return;
  map.addSource(source, {
    type: "geojson",
    data: { type: "FeatureCollection", features: [] },
    cluster: true,
    clusterRadius: 44,
    clusterMaxZoom: 14,
  });
  // The names come first, so a long name never covers a group.
  map.addLayer({
    id: layers.names, type: "symbol", source, filter: isPin, minzoom: 12,
    layout: { "text-field": ["get", "name"], "text-size": 13, "text-offset": [0, 1.2], "text-anchor": "top" },
    paint: { "text-color": "#102d38", "text-halo-color": "#ffffff", "text-halo-width": 2 },
  });
  map.addLayer({
    id: layers.clusters, type: "circle", source, filter: isCluster,
    paint: {
      "circle-color": "#102d38",
      "circle-radius": ["step", ["get", "point_count"], 18, 10, 23, 50, 29],
      "circle-stroke-color": "#ffffff",
      "circle-stroke-width": 3,
    },
  });
  map.addLayer({
    id: layers.clusterCounts, type: "symbol", source, filter: isCluster,
    layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 14, "text-allow-overlap": true },
    paint: { "text-color": "#ffffff" },
  });
  map.addLayer({
    id: layers.selected, type: "circle", source, filter: withId(""),
    paint: { "circle-radius": 20, "circle-color": ["get", "color"], "circle-opacity": 0.25 },
  });
  map.addLayer({
    id: layers.pins, type: "circle", source, filter: isPin,
    paint: { "circle-radius": 9, "circle-color": ["get", "color"], "circle-stroke-color": "#ffffff", "circle-stroke-width": 3 },
  });
}

export function drawPins(map: MapboxMap, pins: MapPin[]) {
  map.getSource<GeoJSONSource>(source)?.setData({
    type: "FeatureCollection",
    features: pins.map(({ id, name, status, point }) => ({
      type: "Feature",
      properties: { id, name, color: status ? statusColor(status) : toneColors.green },
      geometry: { type: "Point", coordinates: [point.longitude, point.latitude] },
    })),
  });
}

export function highlightPin(map: MapboxMap, id: string) {
  map.setFilter(layers.selected, withId(id));
}

// A few pixels around the pointer, so small circles are easy to hit with a finger.
function around({ x, y }: { x: number; y: number }, reach: number): [PointLike, PointLike] {
  return [[x - reach, y - reach], [x + reach, y + reach]];
}

export function pinAt<Pin extends MapPin>(map: MapboxMap, position: { x: number; y: number }, pins: Pin[]) {
  const [feature] = map.queryRenderedFeatures(around(position, 6), { layers: [layers.pins] });
  if (!feature) return undefined;
  const id = featureProperty(feature, "id");
  return pins.find((pin) => pin.id === id);
}

export function clusterAt(map: MapboxMap, position: { x: number; y: number }) {
  const [feature] = map.queryRenderedFeatures(around(position, 2), { layers: [layers.clusters] });
  return feature;
}

// Zooms in just enough to split the group that was clicked.
export function openCluster(map: MapboxMap, cluster: NonNullable<ReturnType<typeof clusterAt>>, duration: number) {
  const id = Number(featureProperty(cluster, "cluster_id"));
  const center = (cluster as unknown as { geometry: { coordinates: [number, number] } }).geometry.coordinates;
  map.getSource<GeoJSONSource>(source)?.getClusterExpansionZoom(id, (error, zoom) => {
    // The group is gone when the pins changed between the click and this answer.
    if (error || typeof zoom !== "number") return;
    map.easeTo({ center, zoom: zoom + 0.5, duration });
  });
}
