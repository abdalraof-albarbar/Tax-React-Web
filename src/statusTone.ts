export type Tone = "green" | "red" | "amber" | "blue" | "gray";

const toneOfStatus: Record<string, Tone> = {
  // Visits: blue is with the inspector, amber waits for the supervisor.
  "مسندة لمفتش": "blue",
  "قيد التنفيذ": "blue",
  "بانتظار المراجعة": "amber",
  "معادة للتصحيح": "red",
  "معتمدة": "green",
  "مسجل": "green",
  "نشط": "green",
  "مفتوح": "green",
  "مغلق": "gray",
  "منخفض": "green",
  "مرتفع": "red",
  "عالية": "red",
  "غير مسجل": "red",
  "موقوف": "red",
  "متوسط": "amber",
};

// The same colors are used for badges, map pins and charts, so a status looks the same everywhere.
export const toneColors: Record<Tone, string> = {
  green: "#172554",
  red: "#b91c1c",
  amber: "#d97706",
  blue: "#1d4ed8",
  gray: "#64748b",
};

// Pins without a status, and groups of pins.
export const mainColor = "#1e40af";

export function statusTone(status: string): Tone {
  return toneOfStatus[status] ?? "gray";
}

export function statusColor(status: string) {
  return toneColors[statusTone(status)];
}
