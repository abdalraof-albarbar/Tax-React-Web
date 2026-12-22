type Props = {
  label: string;
  page: number;
  lastPage: number;
  onChange: (page: number) => void;
};

export default function OverviewPagination({ label, page, lastPage, onChange }: Props) {
  if (lastPage <= 1) return null;

  return (
    <nav className="toolbar pagination" aria-label={label}>
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        السابقة
      </button>
      <span className="muted">
        الصفحة {page.toLocaleString("ar-LY")} من {lastPage.toLocaleString("ar-LY")}
      </span>
      <button type="button" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>
        التالية
      </button>
    </nav>
  );
}
