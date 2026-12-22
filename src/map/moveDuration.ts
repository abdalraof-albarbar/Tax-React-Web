// Map movement is instant for people who asked their device for less motion.
export function moveDuration(milliseconds: number) {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : milliseconds;
}
