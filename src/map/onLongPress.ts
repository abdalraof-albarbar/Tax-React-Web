import type { Map as MapboxMap, MapTouchEvent } from "mapbox-gl/esm";

const holdTime = 550;
const allowedMove = 10;

// A phone has no right click, and iPhones do not send "contextmenu", so holding a finger does the same job.
export function onLongPress(map: MapboxMap, action: (event: MapTouchEvent) => void) {
  let timer = 0;
  let start = { x: 0, y: 0 };
  let pressed = false;

  const cancel = () => window.clearTimeout(timer);

  const begin = (event: MapTouchEvent) => {
    cancel();
    pressed = false;
    if (event.points.length !== 1) return;
    start = event.point;
    timer = window.setTimeout(() => {
      pressed = true;
      action(event);
    }, holdTime);
  };

  const move = (event: MapTouchEvent) => {
    const distance = Math.hypot(event.point.x - start.x, event.point.y - start.y);
    if (distance > allowedMove) cancel();
  };

  const end = (event: MapTouchEvent) => {
    cancel();
    // Without this the browser sends a click after the long press, which would close the popup.
    if (pressed && event.originalEvent.cancelable) event.originalEvent.preventDefault();
  };

  map.on("touchstart", begin);
  map.on("touchmove", move);
  map.on("touchend", end);
  map.on("touchcancel", cancel);
  return () => {
    cancel();
    map.off("touchstart", begin);
    map.off("touchmove", move);
    map.off("touchend", end);
    map.off("touchcancel", cancel);
  };
}
