import type { ApiRecord, ApiRequest } from "../api";
import { Empty } from "../components/UI";
import { statusColor } from "../statusTone";
import { visitPath, visitStatusLabel } from "../visitStatus";
import LoadNotice from "./LoadNotice";
import { useAllRecords } from "./useAllRecords";
import "../styles/statistics.css";

const outsidePath = ["not_correct", "cancelled"];
const riskLevels = ["مرتفع", "متوسط", "منخفض"];

function countWhere(visits: ApiRecord[], field: string, value: string) {
  return visits.filter((visit) => visit[field] === value).length;
}

function percent(count: number, total: number) {
  return `${Math.round((count / total) * 100).toLocaleString("ar-LY")}٪`;
}

function VisitPathCounts({ visits }: { visits: ApiRecord[] }) {
  return (
    <section className="panel path-panel">
      <div className="toolbar">
        <h2>أين وصلت الزيارات</h2>
        <span className="muted">{visits.length.toLocaleString("ar-LY")} زيارة</span>
      </div>
      <ol className="path-counts">
        {visitPath.map((status) => {
          const count = countWhere(visits, "status", status);
          return (
            <li key={status} className={count ? undefined : "empty-stage"}>
              <strong style={{ color: count ? statusColor(visitStatusLabel(status)) : undefined }}>{count.toLocaleString("ar-LY")}</strong>
              <span>{visitStatusLabel(status)}</span>
            </li>
          );
        })}
      </ol>
      <dl className="path-outside">
        {outsidePath.map((status) => (
          <div key={status}>
            <dt>{visitStatusLabel(status)}</dt>
            <dd>{countWhere(visits, "status", status).toLocaleString("ar-LY")}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function RiskLevels({ visits }: { visits: ApiRecord[] }) {
  const known = riskLevels.map((level) => ({ label: level, count: countWhere(visits, "risk_level", level) }));
  const knownTotal = known.reduce((sum, { count }) => sum + count, 0);
  const rows = [...known, { label: "غير محددة", count: visits.length - knownTotal }].filter(({ count }) => count > 0);

  return (
    <section className="panel">
      <div className="toolbar"><h2>درجة الخطورة</h2></div>
      <div className="violation-list">
        {rows.map(({ label, count }) => (
          <div key={label}>
            <span>{label}</span>
            <progress aria-label={label} value={count} max={visits.length} style={{ color: statusColor(label) }} />
            <strong>{count.toLocaleString("ar-LY")}</strong>
            <small>{percent(count, visits.length)}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function Statistics({ request }: { request: ApiRequest }) {
  const { data, error, reload } = useAllRecords(request, "visits");

  if (!data) {
    return <section className="panel"><LoadNotice state={{ loading: !error, error, reload }} /></section>;
  }
  if (!data.rows.length) return <section className="panel"><Empty /></section>;

  return (
    <div className="statistics">
      {data.rows.length < data.total && (
        <p className="notice warning">{`الأرقام محسوبة من أول ${data.rows.length.toLocaleString("ar-LY")} زيارة من ${data.total.toLocaleString("ar-LY")}.`}</p>
      )}
      <VisitPathCounts visits={data.rows} />
      <RiskLevels visits={data.rows} />
    </div>
  );
}
