import type { ReportLocation } from "./reportLocation";

export type LinkResult = { point: ReportLocation } | { error: string };

const number = String.raw`(-?\d{1,3}(?:\.\d+)?)`;

// Coordinates can appear in a Google Maps link in several ways. The first match wins.
const linkPatterns = [
  new RegExp(String.raw`!3d${number}!4d${number}`),
  new RegExp(String.raw`@${number},${number}`),
  new RegExp(String.raw`[?&](?:q|query|ll|destination|center)=${number}(?:,|%2C)\s*${number}`, "i"),
];
const plainPair = new RegExp(String.raw`^\s*${number}\s*[,،\s]\s*${number}\s*$`);

function toPoint(latitude: string, longitude: string): ReportLocation | null {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { latitude: lat, longitude: lng };
}

// Tells a pasted location from a place name: a link, "32.88, 13.19" or "32.88 13.19".
export function looksLikeLocation(text: string) {
  const isLink = /^(https?:\/\/|www\.|maps\.|google\.[a-z.]+\/maps|goo\.gl)/i.test(text);
  const hasComma = /^-?\d{1,3}(\.\d+)?\s*[,،]/.test(text);
  const hasSpace = /^-?\d{1,3}\.\d+\s+-?\d{1,3}\.\d+$/.test(text);
  return isLink || hasComma || hasSpace;
}

// Accepts a full Google Maps link or plain "latitude, longitude".
export function parseLocationText(text: string): LinkResult {
  const value = text.trim();
  if (!value) return { error: "الصق رابط الموقع أو الإحداثيات أولًا." };
  if (/maps\.app\.goo\.gl|goo\.gl\/maps/i.test(value)) {
    return { error: "الرابط المختصر لا يحتوي الإحداثيات. افتحه في المتصفح ثم انسخ الرابط الكامل من شريط العنوان." };
  }

  const plain = plainPair.exec(value);
  const match = plain ?? linkPatterns.map((pattern) => pattern.exec(decodeURIComponentSafe(value))).find(Boolean);
  const point = match ? toPoint(match[1], match[2]) : null;
  return point ? { point } : { error: "لم أجد إحداثيات صالحة في هذا النص. استخدم رابط Google Maps الكامل أو اكتب: خط العرض، خط الطول." };
}

function decodeURIComponentSafe(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function googleMapsLink(point: ReportLocation) {
  return `https://www.google.com/maps?q=${point.latitude.toFixed(6)},${point.longitude.toFixed(6)}`;
}
