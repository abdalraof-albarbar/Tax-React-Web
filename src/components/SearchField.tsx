import { Icon } from "./UI";

export default function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="search">
      <Icon name="search" />
      <input
        aria-label="البحث"
        placeholder="ابحث بالاسم أو الرقم…"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
