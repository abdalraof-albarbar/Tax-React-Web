export type ReportLocation = { latitude: number; longitude: number };

function coordinateValue(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim()) return Number(value);
  return NaN;
}

function location(longitude: unknown, latitude: unknown): ReportLocation | null {
  const lng = coordinateValue(longitude);
  const lat = coordinateValue(latitude);
  if (!(Math.abs(lng) <= 180 && Math.abs(lat) <= 90)) return null;
  return { latitude: lat, longitude: lng };
}

function parseHexPoint(value: string): ReportLocation | null {
  const hex = value.replace(/^\\x/i, "");
  if (!/^(?:[\da-f]{2}){21,41}$/i.test(hex)) return null;
  const bytes = Uint8Array.from(hex.match(/../g) ?? [], (byte) => Number.parseInt(byte, 16));
  if (bytes[0] !== 0 && bytes[0] !== 1) return null;

  const data = new DataView(bytes.buffer);
  const littleEndian = bytes[0] === 1;
  const geometryType = data.getUint32(1, littleEndian);
  if ((geometryType & 0x1fffffff) !== 1) return null;

  const hasSrid = (geometryType & 0x20000000) !== 0;
  const offset = hasSrid ? 9 : 5;
  if (bytes.byteLength < offset + 16) return null;
  if (hasSrid && data.getUint32(5, littleEndian) !== 4326) return null;
  return location(data.getFloat64(offset, littleEndian), data.getFloat64(offset + 8, littleEndian));
}

export function parseReportLocation(value: unknown): ReportLocation | null {
  if (typeof value === "string") {
    const text = value.trim();
    if (text.startsWith("{")) {
      try {
        return parseReportLocation(JSON.parse(text));
      } catch {
        return null;
      }
    }

    const point = /^(?:SRID=4326;\s*)?POINT\s*\(\s*([^\s()]+)\s+([^\s()]+)\s*\)$/i.exec(text);
    return point ? location(point[1], point[2]) : parseHexPoint(text);
  }

  if (!value || typeof value !== "object") return null;
  const point = value as Record<string, unknown>;
  if (point.type === "Point" && Array.isArray(point.coordinates)) {
    return location(point.coordinates[0], point.coordinates[1]);
  }

  return location(point.longitude ?? point.lng, point.latitude ?? point.lat);
}

export function formatReportLocation(value: unknown): string {
  const point = parseReportLocation(value);
  return point ? `${point.latitude.toFixed(6)}, ${point.longitude.toFixed(6)}` : "";
}
