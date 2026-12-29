import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "../api";
import { Field, Icon } from "../components/UI";
import { maxPosition, questionTypes } from "../questionApi";
import type { Question, QuestionInput, QuestionType } from "../questionApi";

type Option = { key: number; value: string };

const minOptions = 2;

export default function QuestionForm({ question, nextPosition, save, onBusy, close }: {
  question?: Question;
  nextPosition: number;
  save: (input: QuestionInput) => Promise<void>;
  onBusy: (busy: boolean) => void;
  close: () => void;
}) {
  const [type, setType] = useState<QuestionType>(question?.type ?? "yes_no");
  const [options, setOptions] = useState<Option[]>(() => {
    const saved = question?.options.length ? question.options : ["", ""];
    return saved.map((value, key) => ({ key, value }));
  });
  const nextKey = useRef(options.length);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pending = useRef(false);

  function setOption(key: number, value: string) {
    setOptions((previous) => previous.map((option) => option.key === key ? { key, value } : option));
  }

  function addOption() {
    const key = nextKey.current++;
    setOptions((previous) => [...previous, { key, value: "" }]);
  }

  function removeOption(key: number) {
    setOptions((previous) => previous.filter((option) => option.key !== key));
    // The errors are numbered by place, so they no longer match.
    setErrors({});
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = new FormData(event.currentTarget);
    const values = options.map((option) => option.value.trim());
    setError("");
    setErrors({});
    if (type === "choice" && new Set(values).size < values.length) {
      setErrors({ options: "لا تكرر الخيار نفسه." });
      return;
    }

    pending.current = true;
    setSaving(true);
    onBusy(true);
    try {
      await save({
        text: String(form.get("text") ?? "").trim(),
        type,
        options: values,
        isRequired: form.get("is_required") === "true",
        position: Number(form.get("position")),
      });
    } catch (failure) {
      const fieldErrors = failure instanceof ApiError ? failure.fieldErrors : {};
      setErrors(fieldErrors);
      setError(Object.keys(fieldErrors).length ? "راجع الحقول المحددة بالأحمر."
        : failure instanceof Error ? failure.message : "تعذّر حفظ السؤال.");
    } finally {
      pending.current = false;
      setSaving(false);
      onBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => { void submit(event); }}>
      {error && <p className="notice" role="alert">{error}</p>}
      <fieldset className="resource-fields form-grid" disabled={saving}>
        <div className="question-text">
          <Field label="نص السؤال" error={errors.text}>
            <textarea name="text" rows={3} required maxLength={1000} defaultValue={question?.text} />
          </Field>
        </div>
        <Field label="نوع الإجابة" error={errors.type}>
          <select value={type} onChange={(event) => setType(event.target.value as QuestionType)}>
            {Object.entries(questionTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="الإجابة" error={errors.is_required}>
          <select name="is_required" defaultValue={question?.isRequired ? "true" : "false"}>
            <option value="false">اختيارية</option>
            <option value="true">إلزامية</option>
          </select>
        </Field>
        <Field label="الترتيب" error={errors.position} hint="السؤال ذو الرقم الأصغر يظهر أولًا.">
          <input name="position" type="number" required min={1} max={maxPosition} step={1} defaultValue={question?.position ?? nextPosition} />
        </Field>
      </fieldset>

      {type === "choice" && (
        <fieldset className="form-section question-options" disabled={saving}>
          <legend>الخيارات</legend>
          {options.map((option, index) => {
            const optionError = errors[`options.${index}`];
            return (
              <div key={option.key} className={`field${optionError ? " has-error" : ""}`}>
                <div className="question-option">
                  <input aria-label={`الخيار ${index + 1}`} aria-invalid={optionError ? true : undefined} required maxLength={255}
                    value={option.value} onChange={(event) => setOption(option.key, event.target.value)} />
                  <button type="button" className="icon-button danger" aria-label={`حذف الخيار ${index + 1}`} title="حذف الخيار"
                    disabled={options.length <= minOptions} onClick={() => removeOption(option.key)}>
                    <Icon name="trash" size={18} />
                  </button>
                </div>
                {optionError && <small className="field-error">{optionError}</small>}
              </div>
            );
          })}
          {errors.options && <p className="field-error" role="alert">{errors.options}</p>}
          <button type="button" onClick={addOption}><Icon name="plus" size={18} /> إضافة خيار</button>
        </fieldset>
      )}

      <div className="modal-actions">
        <button type="submit" className="primary" disabled={saving}>{saving ? "جارٍ الحفظ…" : question ? "حفظ التعديلات" : "إضافة السؤال"}</button>
        <button type="button" disabled={saving} onClick={close}>إلغاء</button>
      </div>
    </form>
  );
}
