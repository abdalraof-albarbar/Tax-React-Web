import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "../api";
import type { ApiRecord, ApiRequest, SignedInUser } from "../api";
import { parseReportLocation } from "../reportLocation";
import LocationField from "./LocationField";
import { useOverviewResource } from "../pages/useOverviewResource";
import { resourcePath, resourceResult } from "../resourceApi";
import { displayValue } from "../resourceDisplay";
import { recordId, recordLabel, resourceDefinitions } from "../resources";
import { checkUpload } from "../uploadCheck";
import type { FieldDefinition, ResourceName } from "../resources";
import { Field } from "./UI";
import VisitTeamField from "./VisitTeamField";

type Props = {
  request: ApiRequest;
  user: SignedInUser;
  resource: ResourceName;
  row?: ApiRecord;
  // Starting values for a new record, such as a place picked on the map.
  initial?: ApiRecord;
  ownAccount: boolean;
  onBusy: (busy: boolean) => void;
  complete: () => void;
  close: () => void;
};

// Laravel refuses a new visit to a closed company. The one that the visit already has stays allowed.
function isClosed(reference: ResourceName, row: ApiRecord) {
  return reference === "businesses" && row.is_active === false;
}

function choiceLabel(reference: ResourceName, row: ApiRecord) {
  const label = recordLabel(reference, row);
  return isClosed(reference, row) ? `${label} (مغلق)` : label;
}

// The name of the record that is already saved. It may be on another page of the list, so it comes with the row.
function savedLabel(row: ApiRecord, field: FieldDefinition, reference: ResourceName) {
  const label = displayValue(row, { name: field.name, label: field.label, reference });
  const business = row.business as ApiRecord | undefined;
  return business && isClosed(reference, business) ? `${label} (مغلق)` : label;
}

function ReferenceField({ reference, field, value, valueLabel, exclude, request, error: fieldError }: {
  reference: ResourceName;
  field: FieldDefinition;
  value: string;
  valueLabel: string;
  exclude: string;
  request: ApiRequest;
  error?: string;
}) {
  const [page, setPage] = useState(1);
  const [choice, setChoice] = useState({ id: value, label: valueLabel || value });
  const { data, error, loading, reload } = useOverviewResource(request, reference, page);
  const records = (data?.rows ?? []).filter((row) => recordId(reference, row) !== exclude);
  let placeholder = field.required ? "اختر من القائمة" : "بدون اختيار";
  if (loading) placeholder = "جارٍ تحميل الخيارات…";
  const offPage = choice.id && !records.some((row) => recordId(reference, row) === choice.id);

  return (
    <div>
      <Field label={field.label} error={fieldError}>
        <select name={field.name} required={field.required} aria-busy={loading} value={choice.id} onChange={(event) => {
          const option = event.currentTarget.selectedOptions[0];
          setChoice({ id: option.value, label: option.text });
        }}>
          <option value="">{placeholder}</option>
          {offPage && <option value={choice.id}>{choice.label}</option>}
          {records.map((row) => {
            const id = recordId(reference, row);
            const refused = isClosed(reference, row) && id !== value;
            return <option key={id} value={id} disabled={refused}>{choiceLabel(reference, row)}</option>;
          })}
        </select>
      </Field>
      {error && <p className="error" role="alert">{error} <button className="text-button" type="button" onClick={reload}>إعادة المحاولة</button></p>}
      {data && data.lastPage > 1 && (
        <div className="reference-pagination">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>السابق</button>
          <span className="muted">{data.page} / {data.lastPage}</span>
          <button type="button" disabled={page >= data.lastPage} onClick={() => setPage(page + 1)}>التالي</button>
        </div>
      )}
    </div>
  );
}

function inputValue(field: FieldDefinition, row?: ApiRecord) {
  if (field.kind === "password" || field.kind === "file") return "";
  if (!row) return field.defaultValue ?? "";
  const value = String(row[field.name] ?? "");
  if (field.kind === "datetime") return value.replace(" ", "T").slice(0, 16);
  if (field.kind === "date") return value.slice(0, 10);
  if (field.kind === "boolean" && value) return value === "true" || value === "1" ? "true" : "false";
  return value;
}

export function ResourceFields({ request, user, fields, row, initial, disabled, excludeSupervisor = "", errors = {} }: {
  request: ApiRequest;
  user: SignedInUser;
  fields: readonly FieldDefinition[];
  row?: ApiRecord;
  initial?: ApiRecord;
  disabled?: boolean;
  excludeSupervisor?: string;
  errors?: Record<string, string>;
}) {
  return (
    <fieldset className="form-grid resource-fields" disabled={disabled}>
      {fields.map((field) => {
        const value = inputValue(field, row ?? (initial && field.name in initial ? initial : undefined));
        if (field.kind === "location") return (
          <LocationField key={field.name} label={field.label} initial={parseReportLocation(row ?? initial)}
            chosen={!row && Boolean(initial)}
            error={errors.latitude ?? errors.longitude} />
        );
        if (field.kind === "visit-team") return (
          <VisitTeamField key={field.name} request={request} user={user} errors={errors} />
        );
        if (field.kind === "textarea") return (
          <Field key={field.name} label={field.label} error={errors[field.name]}>
            <textarea name={field.name} rows={3} required={field.required} maxLength={field.maxLength} defaultValue={value} />
          </Field>
        );
        if (field.kind === "select") return (
          <Field key={field.name} label={field.label} error={errors[field.name]}>
            <select name={field.name} required={field.required} defaultValue={value}>
              {!field.required && <option value="">بدون تحديد</option>}
              {value && !field.options?.includes(value) && <option value={value}>{value}</option>}
              {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
            </select>
          </Field>
        );
        if (field.reference) return (
          <ReferenceField key={field.name} reference={field.reference} request={request} field={field} value={value} error={errors[field.name]}
            valueLabel={row ? savedLabel(row, field, field.reference) : ""}
            exclude={field.name === "supervisor_no" ? excludeSupervisor : ""} />
        );

        return (
          <Field key={field.name} label={field.label} hint={field.hint} error={errors[field.name]}>
            {field.kind === "role" ? (
              <select name={field.name} required defaultValue="">
                <option value="">اختر الدور</option><option value="inspector">مفتش</option><option value="supervisor">مشرف</option>
              </select>
            ) : field.kind === "boolean" ? (
              <select name={field.name} defaultValue={value}>
                {!value && <option value="">—</option>}
                <option value="true">{field.booleanLabels?.yes ?? "نعم"}</option>
                <option value="false">{field.booleanLabels?.no ?? "لا"}</option>
              </select>
            ) : (
              <input name={field.name} type={field.kind === "datetime" ? "datetime-local" : field.kind ?? "text"}
                required={field.required && (field.kind !== "file" || !row)} defaultValue={field.kind === "file" ? undefined : value}
                minLength={field.minLength} maxLength={field.maxLength} min={field.min} max={field.max} accept={field.accept}
                step={field.kind === "number" ? "any" : undefined} autoComplete={field.kind === "password" ? "new-password" : undefined} />
            )}
          </Field>
        );
      })}
    </fieldset>
  );
}

// latitude and longitude travel together: both numbers, or nothing when unchanged.
function locationChange(form: FormData, row?: ApiRecord): Record<string, number> {
  const latitude = String(form.get("latitude") ?? "").trim();
  const longitude = String(form.get("longitude") ?? "").trim();
  const before = row ? parseReportLocation(row) : null;
  if (!latitude || !longitude) throw new Error("حدد موقع النشاط من رابط Google Maps أو من الخريطة.");
  const next = { latitude: Number(latitude), longitude: Number(longitude) };
  if (before && before.latitude.toFixed(6) === next.latitude.toFixed(6) && before.longitude.toFixed(6) === next.longitude.toFixed(6)) return {};
  return next;
}

// The admin's form has both fields. A supervisor's form has only the inspector.
function visitTeam(form: FormData): Record<string, string> {
  const team: Record<string, string> = {};
  for (const name of ["supervisor_no", "employee_no"]) {
    const value = form.get(name);
    if (typeof value === "string" && value) team[name] = value;
  }
  return team;
}

function writeRequest(resource: ResourceName, form: FormData, fields: FieldDefinition[], row?: ApiRecord) {
  const body: Record<string, string | boolean | number | File | null> = {};
  for (const field of fields) {
    if (field.kind === "location") {
      Object.assign(body, locationChange(form, row));
      continue;
    }
    if (field.kind === "visit-team") {
      Object.assign(body, visitTeam(form));
      continue;
    }
    const raw = form.get(field.name);
    if (raw instanceof File) {
      if (!raw.name) continue;
      checkUpload(raw, field.accept);
      body[field.name] = raw;
      continue;
    }
    if (raw === null) continue;
    const value = field.kind === "password" ? raw : raw.trim();
    if (row && value === inputValue(field, row)) continue;
    if (field.required && !value) throw new Error(`حقل ${field.label} مطلوب.`);
    if (!value) {
      if (field.nullable) body[field.name] = null;
      continue;
    }
    body[field.name] = field.kind === "boolean" ? value === "true" : field.kind === "number" ? Number(value) : value;
  }

  const path = resourcePath(resource, row ? recordId(resource, row) : undefined);
  if (resource === "users" && !row) {
    const { role, ...account } = body;
    return { path: role === "supervisor" ? "/registerSupervisor" : "/registerInspector", method: "POST", body: account };
  }
  if (resourceDefinitions[resource].multipart && (!row || Object.values(body).some((value) => value instanceof File))) {
    const upload = new FormData();
    if (row) upload.set("_method", "PATCH");
    for (const [name, value] of Object.entries(body)) upload.set(name, value instanceof File ? value : String(value ?? ""));
    return { path, method: "POST", body: upload };
  }
  if (row && Object.keys(body).length === 0) return null;
  return { path, method: row ? "PATCH" : "POST", body };
}

export default function ResourceForm({ request, user, resource, row, initial, ownAccount, onBusy, complete, close }: Props) {
  const editing = row !== undefined;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [warning, setWarning] = useState("");
  const pending = useRef(false);
  const fields = resourceDefinitions[resource].fields.filter((field) =>
    (!field.createOnly || !editing) && (!field.editOnly || editing) && (!ownAccount || field.name !== "is_active"));

  let saveLabel = editing ? "حفظ التعديلات" : `إضافة ${resourceDefinitions[resource].singular}`;
  if (saving) saveLabel = "جارٍ الحفظ…";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    onBusy(true);
    setError("");
    setFieldErrors({});
    try {
      const change = writeRequest(resource, new FormData(event.currentTarget), fields, row);
      if (change) {
        const result = await request(change.path, { method: change.method, body: change.body, requireJson: true });
        const saved = resourceResult(resource, result, `${change.method} ${change.path}`);
        const sentLocation = !(change.body instanceof FormData) && typeof (change.body as ApiRecord).latitude === "number";
        if (sentLocation && !parseReportLocation(saved)) {
          setWarning("حُفظ السجل، لكن الخادم لم يحفظ الموقع بعد. يحتاج Laravel إلى إضافة موقع النشاط.");
          return;
        }
      }
      complete();
    } catch (failure) {
      if (failure instanceof ApiError && Object.keys(failure.fieldErrors).length) {
        setFieldErrors(failure.fieldErrors);
        setError("راجع الحقول المحددة بالأحمر.");
      } else {
        setError(failure instanceof Error ? failure.message : "تعذّر حفظ البيانات.");
      }
    } finally {
      pending.current = false;
      setSaving(false);
      onBusy(false);
    }
  }

  if (warning) return (
    <div>
      <p className="notice warning" role="status">{warning}</p>
      <div className="modal-actions"><button type="button" className="primary" onClick={complete}>تم</button></div>
    </div>
  );

  return (
    <form onSubmit={save}>
      {error && <p className="notice" role="alert">{error}</p>}
      <ResourceFields request={request} user={user} fields={fields} row={row} initial={initial} disabled={saving} errors={fieldErrors}
        excludeSupervisor={resource === "employees" && row ? recordId("employees", row) : undefined} />
      <div className="modal-actions">
        <button type="submit" className="primary" disabled={saving}>{saveLabel}</button>
        <button type="button" disabled={saving} onClick={close}>إلغاء</button>
      </div>
    </form>
  );
}
