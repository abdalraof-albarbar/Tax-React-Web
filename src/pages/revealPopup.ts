import type { MapReady } from "../components/useMapboxMap";

type Move = { x: number; y: number };

const gap = 12;

function overlaps(first: DOMRect, second: DOMRect) {
  const sideBySide = first.right <= second.left || first.left >= second.right;
  const aboveOrBelow = first.bottom <= second.top || first.top >= second.bottom;
  return !sideBySide && !aboveOrBelow;
}

function isInside(popup: DOMRect, move: Move, frame: DOMRect) {
  return popup.left + move.x >= frame.left
    && popup.right + move.x <= frame.right
    && popup.top + move.y >= frame.top
    && popup.bottom + move.y <= frame.bottom;
}

function distance(move: Move) {
  return Math.abs(move.x) + Math.abs(move.y);
}

// Finds the shortest move that takes the popup out from under the cover and keeps it on the map.
function shortestMove(popup: DOMRect, cover: DOMRect, frame: DOMRect) {
  const moves: Move[] = [
    { x: 0, y: cover.bottom + gap - popup.top }, // below the cover
    { x: 0, y: cover.top - gap - popup.bottom }, // above it
    { x: cover.left - gap - popup.right, y: 0 }, // to its left
    { x: cover.right + gap - popup.left, y: 0 }, // to its right
  ];
  const possible = moves.filter((move) => isInside(popup, move, frame));
  possible.sort((first, second) => distance(first) - distance(second));
  return possible[0];
}

// Moves the map when the floating card or the side panel covers the popup.
export function revealPopup(map: MapReady["map"], popup: Element, covers: Element[], duration: number) {
  const popupBox = popup.getBoundingClientRect();
  const frame = map.getContainer().getBoundingClientRect();

  const cover = covers.find((item) => overlaps(popupBox, item.getBoundingClientRect()));
  if (!cover) return;

  const move = shortestMove(popupBox, cover.getBoundingClientRect(), frame);
  if (!move) return;

  // panBy moves the camera, so the popup goes the opposite way.
  map.panBy([-move.x, -move.y], { duration });
}
