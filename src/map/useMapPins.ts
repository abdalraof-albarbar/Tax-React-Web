import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { fitPins } from "./fitPins";
import { addPinLayers, drawPins, highlightPin } from "./pinLayers";
import type { MapPin } from "./pinLayers";
import { mapCovers } from "./mapCovers";
import type { MapReady } from "./useMapboxMap";

// Draws the pins, marks the selected one, and shows all of them the first time they arrive.
export function useMapPins(ready: MapReady | undefined, frame: RefObject<HTMLElement | null>, pins: MapPin[], selectedId: string) {
  const fittedMap = useRef<MapReady["map"]>(undefined);

  useEffect(() => {
    if (!ready) return;
    addPinLayers(ready.map);
    drawPins(ready.map, pins);
    if (pins.length && fittedMap.current !== ready.map) {
      fittedMap.current = ready.map;
      fitPins(ready, pins, mapCovers(frame.current), 0);
    }
  }, [ready, frame, pins]);

  useEffect(() => {
    if (!ready) return;
    highlightPin(ready.map, selectedId);
  }, [ready, selectedId]);
}
