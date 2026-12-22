import { statusColor } from "../statusTone";

type Props = {
  statuses: string[];
  value: string;
  onChange: (status: string) => void;
};

// Filters the pins by status, and explains what each pin color means.
export default function StatusChips({ statuses, value, onChange }: Props) {
  const counts = new Map<string, number>();
  for (const status of statuses) {
    if (status) counts.set(status, (counts.get(status) ?? 0) + 1);
  }
  if (counts.size < 2) return null;

  return (
    <div className="map-chips" role="group" aria-label="تصفية حسب الحالة">
      <button type="button" aria-pressed={value === ""} onClick={() => onChange("")}>
        الكل <b>{statuses.length.toLocaleString("ar-LY")}</b>
      </button>
      {[...counts].map(([status, count]) => (
        <button type="button" key={status} aria-pressed={value === status} onClick={() => onChange(status)}>
          <i style={{ background: statusColor(status) }} />
          {status} <b>{count.toLocaleString("ar-LY")}</b>
        </button>
      ))}
    </div>
  );
}
