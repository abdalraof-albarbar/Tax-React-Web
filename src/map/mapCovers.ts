// The cards that float over the map are marked with data-map-cover.
export function mapCovers(frame: HTMLElement | null) {
  return frame ? Array.from(frame.querySelectorAll("[data-map-cover]")) : [];
}
