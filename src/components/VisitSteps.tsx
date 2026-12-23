import type { ApiRecord } from "../api";
import { visitPath, visitStatusLabel } from "../visitStatus";
import "../styles/visit-steps.css";

// Who has to act now, so the reader knows why the visit stands here.
const waitingFor: Record<string, string> = {
  scheduled: "لم يُعيَّن مفتش لهذه الزيارة بعد.",
  assigned: "بانتظار أن يبدأ المفتش الزيارة.",
  started: "المفتش يعمل على الزيارة الآن.",
  review_requested: "المحضر جاهز، وبانتظار مراجعة المشرف.",
  submitted: "اعتُمد المحضر وانتهت الزيارة.",
};

function stepState(index: number, current: number) {
  if (index < current) return "done";
  if (index === current) return "current";
  return "next";
}

// Shows how far the visit has come, and says so in words when it left the normal way.
export default function VisitSteps({ visit }: { visit: ApiRecord }) {
  if (visit.status === "cancelled") {
    return <p className="visit-note">أُلغيت هذه الزيارة، ويمكن جدولة زيارة جديدة للنشاط.</p>;
  }

  const returned = visit.status === "not_correct";
  // A returned visit goes back to the inspector, who works on it again.
  const status = returned ? "started" : String(visit.status);
  const position = visitPath.indexOf(status);
  if (position < 0) return null;
  // An approved visit has nothing left to do, so all its steps are done.
  const current = status === "submitted" ? visitPath.length : position;

  return (
    <>
      <ol className="visit-steps" aria-label="مراحل الزيارة">
        {visitPath.map((step, index) => (
          <li key={step} className={stepState(index, current)} aria-current={index === current ? "step" : undefined}>
            {visitStatusLabel(step)}
          </li>
        ))}
      </ol>
      {!returned && <p className="visit-note">{waitingFor[status]}</p>}
      {returned && (
        <p className="visit-note returned">
          أُعيد المحضر إلى المفتش للتصحيح.
          {typeof visit.rejection_reason === "string" && <> السبب: {visit.rejection_reason}</>}
        </p>
      )}
    </>
  );
}
