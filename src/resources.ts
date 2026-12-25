import { businessStateLabels } from "./businessState";
import { imageTypes } from "./uploadCheck";

export type ResourceName =
  | "users"
  | "employees"
  | "regions"
  | "businesses"
  | "activity-types"
  | "visits"
  | "reports"
  | "report-photos"
  | "report-documents";

// What a true or false value is called, when "نعم" and "لا" do not say enough.
type BooleanLabels = { yes: string; no: string };

export type FieldDefinition = {
  name: string;
  label: string;
  kind?: "text" | "email" | "password" | "date" | "datetime" | "boolean" | "reference" | "number" | "file" | "role" | "select" | "visit-team" | "location" | "textarea";
  options?: readonly string[];
  booleanLabels?: BooleanLabels;
  hint?: string;
  defaultValue?: string;
  required?: boolean;
  maxLength?: number;
  minLength?: number;
  min?: number;
  max?: number;
  createOnly?: boolean;
  editOnly?: boolean;
  nullable?: boolean;
  reference?: ResourceName;
  accept?: string;
};

export type ColumnDefinition = {
  name: string;
  label: string;
  reference?: ResourceName;
  kind?: "date" | "datetime" | "boolean" | "link" | "role" | "location" | "visit-status";
  booleanLabels?: BooleanLabels;
  // Shown instead of a dash when there is no value.
  emptyLabel?: string;
  // Not in the table, only in the details.
  detailsOnly?: boolean;
  adminOnly?: boolean;
};

export type ResourceDefinition = {
  title: string;
  singular: string;
  key: string;
  labelKey?: string;
  fields: FieldDefinition[];
  columns: ColumnDefinition[];
  // Who may write, matching routes/react.php:
  // "team" = admin and supervisor both write · "admin" = supervisor only reads
  access: "admin" | "team";
  // The supervisor may delete it too, although only the admin adds and edits.
  supervisorDeletes?: boolean;
  // Laravel has no update route for it.
  noEdit?: boolean;
  multipart?: boolean;
};

export const resourceDefinitions: Record<ResourceName, ResourceDefinition> = {
  users: {
    title: "حسابات المستخدمين",
    singular: "حساب مستخدم",
    key: "id",
    labelKey: "name",
    access: "admin",
    fields: [
      { name: "name", label: "الاسم الكامل", required: true, maxLength: 255 },
      { name: "email", label: "البريد الإلكتروني", kind: "email", required: true, maxLength: 255 },
      { name: "role", label: "الدور", kind: "role", required: true, createOnly: true },
      { name: "password", label: "كلمة المرور", kind: "password", required: true, minLength: 8, createOnly: true },
      { name: "password", label: "كلمة مرور جديدة", kind: "password", minLength: 8, editOnly: true },
      { name: "is_active", label: "الحساب نشط", kind: "boolean", editOnly: true },
      { name: "must_change_password", label: "يجب تغيير كلمة المرور", kind: "boolean", editOnly: true },
    ],
    columns: [
      { name: "id", label: "رقم الحساب" },
      { name: "name", label: "الاسم" },
      { name: "email", label: "البريد الإلكتروني" },
      { name: "role", label: "الدور", kind: "role" },
      { name: "is_active", label: "الحساب نشط", kind: "boolean" },
      { name: "must_change_password", label: "يتطلب تغيير كلمة المرور", kind: "boolean" },
      { name: "last_login_at", label: "آخر تسجيل دخول", kind: "datetime" },
    ],
  },
  employees: {
    title: "سجل الموظفين",
    singular: "موظف",
    key: "employee_no",
    access: "admin",
    fields: [
      { name: "employee_no", label: "الرقم الوظيفي", required: true, maxLength: 255, createOnly: true },
      { name: "user_id", label: "حساب المستخدم", kind: "reference", reference: "users", required: true, createOnly: true },
      { name: "title", label: "المسمى الوظيفي", required: true, maxLength: 255 },
      { name: "region_id", label: "المنطقة", kind: "reference", reference: "regions", required: true },
      { name: "supervisor_no", label: "المشرف المباشر", kind: "reference", reference: "employees", nullable: true },
    ],
    columns: [
      { name: "employee_no", label: "الرقم الوظيفي" },
      { name: "user_id", label: "حساب المستخدم", reference: "users" },
      { name: "title", label: "المسمى الوظيفي" },
      { name: "region_id", label: "المنطقة", reference: "regions" },
      { name: "supervisor_no", label: "المشرف المباشر", reference: "employees" },
    ],
  },
  regions: {
    title: "المناطق",
    singular: "منطقة",
    key: "region_id",
    labelKey: "name",
    access: "admin",
    fields: [{ name: "name", label: "اسم المنطقة", required: true, maxLength: 255 }],
    columns: [
      { name: "region_id", label: "رقم المنطقة" },
      { name: "name", label: "المنطقة" },
    ],
  },
  businesses: {
    title: "دليل الشركات والأنشطة",
    singular: "شركة",
    key: "tax_number",
    labelKey: "name",
    access: "admin",
    fields: [
      { name: "tax_number", label: "الرقم الضريبي", required: true, maxLength: 255, createOnly: true },
      { name: "name", label: "اسم النشاط", required: true, maxLength: 255 },
      { name: "activity_type_id", label: "نوع النشاط", kind: "reference", reference: "activity-types", required: true },
      { name: "is_active", label: "حالة النشاط", kind: "boolean", booleanLabels: businessStateLabels, defaultValue: "true",
        hint: "لا يمكن إضافة زيارة جديدة لنشاط مغلق." },
      { name: "region_id", label: "المنطقة", kind: "reference", reference: "regions", required: true },
      { name: "location", label: "موقع النشاط", kind: "location" },
    ],
    columns: [
      { name: "tax_number", label: "الرقم الضريبي" },
      { name: "name", label: "النشاط" },
      { name: "activity_type_id", label: "نوع النشاط", reference: "activity-types" },
      { name: "region_id", label: "المنطقة", reference: "regions" },
      { name: "is_active", label: "الحالة", kind: "boolean", booleanLabels: businessStateLabels },
      { name: "location", label: "الموقع", kind: "location" },
    ],
  },
  "activity-types": {
    title: "أنواع الأنشطة",
    singular: "نوع نشاط",
    key: "activity_type_id",
    labelKey: "name",
    access: "admin",
    fields: [{ name: "name", label: "اسم نوع النشاط", required: true, maxLength: 255 }],
    columns: [
      { name: "activity_type_id", label: "رقم النوع" },
      { name: "name", label: "نوع النشاط" },
    ],
  },
  visits: {
    title: "الزيارات الميدانية",
    singular: "زيارة",
    key: "visit_id",
    // Laravel sets the status itself, so the form never sends it. visitStatus.ts says what each status allows.
    access: "team",
    fields: [
      { name: "tax_number", label: "النشاط المراد زيارته", kind: "reference", reference: "businesses", required: true },
      { name: "visit_date", label: "تاريخ الزيارة", kind: "date", required: true },
      { name: "risk_level", label: "درجة الخطورة", kind: "select", options: ["منخفض", "متوسط", "مرتفع"], nullable: true },
      { name: "employee_no", label: "المفتش", kind: "visit-team", createOnly: true },
      { name: "notes", label: "ملاحظات للمفتش", kind: "textarea", maxLength: 255, nullable: true },
    ],
    columns: [
      { name: "visit_id", label: "رقم الزيارة" },
      { name: "visit_date", label: "تاريخ الزيارة", kind: "date" },
      { name: "tax_number", label: "النشاط", reference: "businesses" },
      { name: "employee_no", label: "المفتش", reference: "employees", emptyLabel: "لم يُعيَّن" },
      { name: "supervisor_no", label: "المشرف", reference: "employees", adminOnly: true, detailsOnly: true },
      { name: "risk_level", label: "درجة الخطورة" },
      { name: "status", label: "الحالة", kind: "visit-status" },
      { name: "started_at", label: "وقت البدء", kind: "datetime", detailsOnly: true },
      { name: "location", label: "مكان البدء", kind: "location", detailsOnly: true },
      { name: "notes", label: "ملاحظات", detailsOnly: true },
    ],
  },
  reports: {
    title: "المحاضر والمراجعة",
    singular: "محضر",
    key: "report_id",
    access: "admin",
    noEdit: true,
    fields: [
      { name: "visit_id", label: "الزيارة الميدانية", kind: "reference", reference: "visits", required: true, createOnly: true },
      { name: "report_time", label: "وقت المعاينة", kind: "datetime", required: true, createOnly: true },
      { name: "qr_code", label: "قيمة رمز QR", required: true, maxLength: 255, createOnly: true },
    ],
    columns: [
      { name: "report_id", label: "رقم المحضر" },
      { name: "visit_id", label: "الزيارة", reference: "visits" },
      { name: "report_time", label: "وقت المعاينة", kind: "datetime" },
      { name: "qr_code", label: "قيمة رمز QR" },
    ],
  },
  "report-photos": {
    title: "صور المحاضر",
    singular: "صورة محضر",
    key: "photo_id",
    access: "admin",
    supervisorDeletes: true,
    multipart: true,
    fields: [
      { name: "report_id", label: "المحضر", kind: "reference", reference: "reports", required: true },
      { name: "photo", label: "صورة المحضر", kind: "file", required: true, accept: imageTypes },
    ],
    columns: [
      { name: "photo_id", label: "رقم الصورة" },
      { name: "report_id", label: "المحضر", reference: "reports" },
      { name: "photo_url", label: "الصورة", kind: "link" },
      { name: "deleted_at", label: "تاريخ الحذف", kind: "datetime", adminOnly: true },
    ],
  },
  "report-documents": {
    title: "مستندات المحاضر",
    singular: "مستند محضر",
    key: "document_id",
    access: "admin",
    supervisorDeletes: true,
    multipart: true,
    fields: [
      { name: "report_id", label: "المحضر", kind: "reference", reference: "reports", required: true },
      { name: "document", label: "مستند المحضر", kind: "file", required: true, accept: ".pdf,.jpg,.jpeg,.png" },
    ],
    columns: [
      { name: "document_id", label: "رقم المستند" },
      { name: "report_id", label: "المحضر", reference: "reports" },
      { name: "document_url", label: "المستند", kind: "link" },
      { name: "deleted_at", label: "تاريخ الحذف", kind: "datetime", adminOnly: true },
    ],
  },
};

export function detailsColumns(resource: ResourceName, isAdmin: boolean) {
  return resourceDefinitions[resource].columns.filter((column) => isAdmin || !column.adminOnly);
}

export function tableColumns(resource: ResourceName, isAdmin: boolean) {
  return detailsColumns(resource, isAdmin).filter((column) => !column.detailsOnly);
}

export function recordId(resource: ResourceName, row: Record<string, unknown>): string {
  const value = row[resourceDefinitions[resource].key];
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

// An employee has no name of its own: the name is in the linked user account.
function employeeName(employee: Record<string, unknown>) {
  const user = employee.user as { name?: unknown } | null | undefined;
  return user?.name;
}

export function recordLabel(resource: ResourceName, row: Record<string, unknown>): string {
  const { labelKey, singular } = resourceDefinitions[resource];
  const ownLabel = labelKey ? row[labelKey] : undefined;
  const label = resource === "employees" ? employeeName(row) : ownLabel;
  if (typeof label === "string" && label.trim()) return label;

  const id = recordId(resource, row);
  return id ? `${singular} ${id}` : singular;
}
