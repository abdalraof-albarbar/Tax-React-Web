import type { MapReady } from "./useMapboxMap";
import type { MapPin } from "./pinLayers";

const margin = 48;

// The space that the floating cards take from each side of the map.
function coveredSpace(map: MapReady["map"], covers: Element[]) {
  const frame = map.getContainer().getBoundingClientRect();
  const space = { top: margin, bottom: margin, left: margin, right: margin };
  for (const cover of covers) {
    const box = cover.getBoundingClientRect();
    const isWide = box.width > frame.width * 0.6;
    const isInTopHalf = box.top - frame.top < frame.height / 2;
    const isOnRight = box.right > frame.right - frame.width / 2;
    if (isWide && isInTopHalf) space.top = Math.max(space.top, box.bottom - frame.top + margin);
    else if (isWide) space.bottom = Math.max(space.bottom, frame.bottom - box.top + margin);
    else if (isOnRight) space.right = Math.max(space.right, frame.right - box.left + margin);
    else space.left = Math.max(space.left, box.right - frame.left + margin);
  }
  return space;
}

// Moves the map so that all the pins are visible beside the cards.
export function fitPins({ map, sdk }: MapReady, pins: MapPin[], covers: Element[], duration: number) {
  if (!pins.length) return;
  const bounds = new sdk.LngLatBounds();
  for (const { point } of pins) bounds.extend([point.longitude, point.latitude]);
  map.fitBounds(bounds, { padding: coveredSpace(map, covers), maxZoom: 15, duration });
}
