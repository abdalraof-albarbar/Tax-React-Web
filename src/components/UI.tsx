import emptyFolder from "../assets/illustrations/empty.webp";
import { statusTone } from "../statusTone";
import { cloneElement, isValidElement, useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, string> = {
    dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    inspectors:
      "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M20 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
    regions: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
    companies: "M4 21V3h12v18 M16 9h4v12 M8 7h4 M8 11h4 M8 15h4 M2 21h20",
    questions: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.8 M12 16.8h.01",
    tasks: "M9 5H5v16h14V5h-4 M9 3h6v4H9z M8 12l2 2 5-5 M8 18h7",
    reports: "M14 2H4v20h16V8z M14 2v6h6 M8 12h8 M8 16h6",
    cancel: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z M5.7 5.7l12.6 12.6",
    map: "M9 18l-6 3V6l6-3 6 3 6-3v15l-6 3z M9 3v15 M15 6v15",
    statistics: "M4 20h17 M7 16v-5 M12 16V4 M17 16V8",
    search: "M21 21l-5-5 M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16",
    bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4",
    plus: "M12 5v14 M5 12h14",
    minus: "M5 12h14",
    expand: "M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5",
    check: "M5 12l4 4L19 6",
    arrow: "M19 12H5 M11 6l-6 6 6 6",
    menu: "M4 6h16 M4 12h16 M4 18h16",
    chevron: "M6 9l6 6 6-6",
    shield: "M12 2l9 4v6c0 5-9 10-9 10S3 17 3 12V6z M8 12l3 3 5-6",
    pin: "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
    link: "M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1 M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1",
    locate: "M12 2v3 M12 19v3 M2 12h3 M19 12h3 M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    edit: "M12 20h9 M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
    trash: "M3 6h18 M8 6V4h8v2 M19 6l-1 14H6L5 6 M10 11v6 M14 11v6",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.reports} />
    </svg>
  );
}
export function Badge({ children }: { children: ReactNode }) {
  const tone = statusTone(String(children));
  return (
    <span className={`badge ${tone}`}>
      {/* A check mark too, so approved and active do not depend on the color alone. */}
      {tone === "green" ? <Icon name="check" size={13} /> : <i />}
      {children}
    </span>
  );
}
export function Modal({ title, icon, children, close }: { title: string; icon?: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-head">
        <h2>
          {icon && <span className="modal-icon"><Icon name={icon} /></span>}
          {title}
        </h2>
        <button className="icon-button" onClick={close} aria-label="إغلاق">
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Empty() {
  return (
    <div className="empty">
      <img src={emptyFolder} alt="" width={360} height={288} />
      <h3>لا توجد نتائج</h3>
      <p>جرّب تغيير كلمات البحث أو خيارات التصفية.</p>
    </div>
  );
}
// The error sits under its own field and is announced with the input (aria-describedby).
export function Field({ label, children, error, hint }: { label: string; children: ReactNode; error?: string; hint?: string }) {
  const id = useId();
  const described = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  const control = isValidElement<Record<string, unknown>>(children)
    ? cloneElement(children, { "aria-invalid": error ? true : undefined, "aria-describedby": described })
    : children;
  return (
    <label className={`field${error ? " has-error" : ""}`}>
      <span>{label}</span>
      {control}
      {hint && !error && <small id={`${id}-hint`} className="field-hint">{hint}</small>}
      {error && <small id={`${id}-error`} className="field-error">{error}</small>}
    </label>
  );
}

export function TableSkeleton({ columns = 5, rows = 5 }: { columns?: number; rows?: number }) {
  return (
    <div className="table-skeleton" role="status" aria-label="جارٍ تحميل السجلات">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="skeleton-row">
          {Array.from({ length: columns }, (_, column) => <span key={column} className="skeleton-cell" />)}
        </div>
      ))}
    </div>
  );
}
