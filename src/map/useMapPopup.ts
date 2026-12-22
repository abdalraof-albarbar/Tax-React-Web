import { useEffect } from "react";
import type { RefObject } from "react";
import type { ReportLocation } from "../reportLocation";
import { mapCovers } from "./mapCovers";
import { moveDuration } from "./moveDuration";
import { revealPopup } from "./revealPopup";
import type { MapReady } from "./useMapboxMap";

type PopupOptions = {
  ready: MapReady | undefined;
  frame: RefObject<HTMLElement | null>;
  node: HTMLElement;
  point: ReportLocation | undefined;
  // Adds an orange marker, for a point that has no pin of its own.
  withMarker: boolean;
  // The popup is moved into view again when this changes, because a side panel can cover it.
  panel?: unknown;
};

// Shows the node in a popup at the point and keeps it clear of the floating cards.
export function useMapPopup({ ready, frame, node, point, withMarker, panel }: PopupOptions) {
  useEffect(() => {
    if (!ready || !point) return;
    const { map, sdk } = ready;
    const position: [number, number] = [point.longitude, point.latitude];
    const marker = withMarker ? new sdk.Marker({ color: "#d97706" }).setLngLat(position).addTo(map) : null;
    const popup = new sdk.Popup({
      closeButton: false,
      closeOnClick: false,
      focusAfterOpen: false,
      maxWidth: "300px",
      className: "map-popup",
      offset: { bottom: [0, marker ? -40 : -14], top: [0, 14], left: [16, 0], right: [-16, 0] },
    });
    popup.setLngLat(position).setDOMContent(node).addTo(map);
    return () => {
      popup.remove();
      marker?.remove();
    };
  }, [ready, point, withMarker, node]);

  useEffect(() => {
    if (!ready || !point) return;
    const { map } = ready;
    const reveal = () => {
      const popup = frame.current?.querySelector(".map-popup");
      if (popup) revealPopup(map, popup, mapCovers(frame.current), moveDuration(300));
    };
    if (map.isMoving()) map.once("moveend", reveal);
    else reveal();
    return () => { map.off("moveend", reveal); };
  }, [ready, frame, point, panel]);
}
