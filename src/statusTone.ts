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
  green: "#0f766e",
  red: "#dc2626",
  amber: "#d97706",
  blue: "#2563eb",
  gray: "#64748b",
};

export function statusTone(status: string): Tone {
  return toneOfStatus[status] ?? "gray";
}

export function statusColor(status: string) {
  return toneColors[statusTone(status)];
}
