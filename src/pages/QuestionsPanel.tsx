import { useState } from "react";
import type { ApiRequest, SignedInUser } from "../api";
import ConfirmDialog from "../components/ConfirmDialog";
import { Badge, Icon, Modal, TableSkeleton } from "../components/UI";
import { createQuestion, maxPosition, questionTypes, setQuestionActive, updateQuestion } from "../questionApi";
import type { Question, QuestionInput } from "../questionApi";
import QuestionForm from "./QuestionForm";
import { useAllRecords } from "./useAllRecords";
import { useQuestions } from "./useQuestions";
import "../styles/questions.css";

type Dialog = { kind: "create" } | { kind: "edit" | "toggle"; question: Question };

// The questions the inspector answers in a visit. Each activity type has its own.
// The admin writes them and the supervisor only reads them.
export default function QuestionsPanel({ request, user }: { request: ApiRequest; user: SignedInUser }) {
  const isAdmin = user.role === "admin";
  const types = useAllRecords(request, "activity-types");
  const [chosenType, setChosenType] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const typeRows = types.data?.rows ?? [];
  const typeId = chosenType || String(typeRows[0]?.activity_type_id ?? "");
  const typeName = String(typeRows.find((row) => String(row.activity_type_id) === typeId)?.name ?? "");
  const { data: questions, error, loading, reload } = useQuestions(request, typeId);
  const lastPosition = Math.max(0, ...(questions ?? []).map((question) => question.position));

  const close = () => { if (!busy) setDialog(null); };

  function complete() {
    setDialog(null);
    reload();
  }

  async function save(input: QuestionInput) {
    if (dialog?.kind === "edit") await updateQuestion(request, dialog.question.id, input);
    else await createQuestion(request, typeId, input);
    complete();
  }

  async function toggle(question: Question) {
    await setQuestionActive(request, question.id, !question.isActive);
    complete();
  }

  return (
    <>
      <section className="panel">
        <div className="toolbar resource-toolbar">
          <div>
            <h1>أسئلة الزيارات{questions && <span className="count">{questions.length.toLocaleString("ar-LY")}</span>}</h1>
            <p className="muted">أسئلة المفتش لكل نوع نشاط.{!isAdmin && " للعرض فقط."}</p>
          </div>
          {typeRows.length > 0 && (
            <label className="question-type">
              <span>نوع النشاط</span>
              <select value={typeId} onChange={(event) => setChosenType(event.target.value)}>
                {typeRows.map((row) => <option key={String(row.activity_type_id)} value={String(row.activity_type_id)}>{String(row.name)}</option>)}
              </select>
            </label>
          )}
          {isAdmin && questions && (
            <button className="primary" onClick={() => setDialog({ kind: "create" })}><Icon name="plus" /> إضافة سؤال</button>
          )}
        </div>

        {types.error && <p className="notice" role="alert">{types.error} <button className="text-button" onClick={types.reload}>إعادة المحاولة</button></p>}
        {error && <p className="notice" role="alert">{error} <button className="text-button" onClick={reload}>إعادة المحاولة</button></p>}
        {((!types.data && !types.error) || loading) && <TableSkeleton columns={5} />}
        {types.data && !typeRows.length && (
          <div className="empty"><h3>لا توجد أنواع أنشطة بعد</h3><p>أضف نوع نشاط من صفحة الشركات والأنشطة، ثم اكتب أسئلته هنا.</p></div>
        )}
        {questions && !questions.length && (
          <div className="empty"><h3>لا توجد أسئلة لهذا النوع</h3><p>{isAdmin ? "اضغط «إضافة سؤال» لكتابة أول سؤال." : "يضيف الأدمن الأسئلة."}</p></div>
        )}
        {questions && questions.length > 0 && (
          <div className="table-wrap records">
            <table>
              <thead>
                <tr>
                  <th scope="col">الترتيب</th><th scope="col">السؤال</th><th scope="col">نوع الإجابة</th>
                  <th scope="col">الإجابة</th><th scope="col">الحالة</th>
                  {isAdmin && <th scope="col"><span className="sr-only">الإجراءات</span></th>}
                </tr>
              </thead>
              <tbody>
                {questions.map((question) => (
                  <tr key={question.id}>
                    <td data-label="الترتيب">{question.position.toLocaleString("ar-LY")}</td>
                    <td className="cell-text cell-lead question-cell">{question.text}</td>
                    <td data-label="نوع الإجابة" className="cell-text">
                      {questionTypes[question.type] ?? question.type}
                      {question.options.length > 0 && <small>{question.options.join("، ")}</small>}
                    </td>
                    <td data-label="الإجابة">{question.isRequired ? "إلزامية" : "اختيارية"}</td>
                    <td data-label="الحالة" className="cell-status"><Badge>{question.isActive ? "نشط" : "موقوف"}</Badge></td>
                    {isAdmin && (
                      <td>
                        <div className="row-actions">
                          <button className="icon-button" aria-label={`تعديل السؤال: ${question.text}`} title="تعديل" onClick={() => setDialog({ kind: "edit", question })}>
                            <Icon name="edit" size={18} />
                          </button>
                          <button className="icon-button" aria-label={`${question.isActive ? "إيقاف" : "تفعيل"} السؤال: ${question.text}`}
                            title={question.isActive ? "إيقاف" : "تفعيل"} onClick={() => setDialog({ kind: "toggle", question })}>
                            <Icon name={question.isActive ? "cancel" : "check"} size={18} />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <Modal icon="questions" title={dialog.kind === "edit" ? "تعديل السؤال" : `إضافة سؤال: ${typeName}`} close={close}>
          <QuestionForm question={dialog.kind === "edit" ? dialog.question : undefined} nextPosition={Math.min(lastPosition + 1, maxPosition)}
            save={save} onBusy={setBusy} close={close} />
        </Modal>
      )}
      {dialog?.kind === "toggle" && (
        <ConfirmDialog title={dialog.question.isActive ? "إيقاف السؤال" : "تفعيل السؤال"} tone={dialog.question.isActive ? "danger" : "primary"}
          confirmLabel={dialog.question.isActive ? "إيقاف" : "تفعيل"} busyLabel="جارٍ الحفظ…" action={() => toggle(dialog.question)} close={close}>
          <p><bdi>{dialog.question.text}</bdi></p>
          <p className="muted">{dialog.question.isActive
            ? "لن يُضاف السؤال إلى الزيارات الجديدة. يبقى في القائمة ويمكنك تفعيله لاحقًا."
            : "سيُضاف السؤال إلى الزيارات الجديدة لهذا النوع."}</p>
        </ConfirmDialog>
      )}
    </>
  );
}
