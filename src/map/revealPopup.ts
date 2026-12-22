import type { MapReady } from "./useMapboxMap";

type Move = { x: number; y: number };

const gap = 12;

function moved(box: DOMRect, move: Move) {
  return new DOMRect(box.x + move.x, box.y + move.y, box.width, box.height);
}

function overlaps(first: DOMRect, second: DOMRect) {
  const sideBySide = first.right <= second.left || first.left >= second.right;
  const aboveOrBelow = first.bottom <= second.top || first.top >= second.bottom;
  return !sideBySide && !aboveOrBelow;
}

function isCovered(popup: DOMRect, covers: DOMRect[]) {
  return covers.some((cover) => overlaps(popup, cover));
}

// How many pixels of the popup are outside the map, counting the four sides.
function outside(popup: DOMRect, frame: DOMRect) {
  return Math.max(0, frame.left - popup.left)
    + Math.max(0, popup.right - frame.right)
    + Math.max(0, frame.top - popup.top)
    + Math.max(0, popup.bottom - frame.bottom);
}

function distance(move: Move) {
  return Math.abs(move.x) + Math.abs(move.y);
}

function movesAround(popup: DOMRect, cover: DOMRect): Move[] {
  return [
    { x: 0, y: cover.bottom + gap - popup.top }, // below the cover
    { x: 0, y: cover.top - gap - popup.bottom }, // above it
    { x: cover.left - gap - popup.right, y: 0 }, // to its left
    { x: cover.right + gap - popup.left, y: 0 }, // to its right
  ];
}

// Finds the shortest move that frees the popup from every cover and does not push it off the map.
function shortestMove(popup: DOMRect, covers: DOMRect[], frame: DOMRect) {
  const moves = covers.flatMap((cover) => movesAround(popup, cover));
  const possible = moves.filter((move) => {
    const next = moved(popup, move);
    return !isCovered(next, covers) && outside(next, frame) <= outside(popup, frame);
  });
  possible.sort((first, second) => distance(first) - distance(second));
  return possible[0];
}

// Moves the map when the floating card or the side panel covers the popup.
export function revealPopup(map: MapReady["map"], popup: Element, covers: Element[], duration: number) {
  const popupBox = popup.getBoundingClientRect();
  const frame = map.getContainer().getBoundingClientRect();
  const coverBoxes = covers.map((cover) => cover.getBoundingClientRect());
  if (!isCovered(popupBox, coverBoxes)) return;

  const move = shortestMove(popupBox, coverBoxes, frame);
  if (!move) return;

  // panBy moves the camera, so the popup goes the opposite way.
  map.panBy([-move.x, -move.y], { duration });
}
