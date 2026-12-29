export type ApiErrorBody = { message?: unknown; errors?: Record<string, unknown> };

// The server answers in English. These are the messages the dashboard can trigger.
const serverMessages: [RegExp, string][] = [
  [/not (?:one of your|an active) inspector/i, "المفتش المختار ليس من فريقك أو حسابه موقوف."],
  [/business does not exist or is closed/i, "هذا النشاط مغلق أو غير مسجل. اختر نشاطًا مفتوحًا."],
  [/already has an open visit/i, "يوجد لهذا النشاط زيارة مفتوحة بالفعل."],
  [/visit under review or approved/i, "لا يمكن حذف زيارة محضرها قيد المراجعة أو معتمد."],
  [/report under review or approved/i, "لا يمكن حذف محضر قيد المراجعة أو معتمد."],
  [/approved report keeps/i, "المحضر معتمد، ولا يمكن حذف صوره ومستنداته."],
  [/Only a scheduled visit can be assigned/i, "لم تعد هذه الزيارة بانتظار تعيين مفتش. حدّث القائمة لترى حالتها."],
  [/Only a visit waiting for review/i, "لم تعد هذه الزيارة بانتظار المراجعة. حدّث القائمة لترى حالتها."],
  [/can no longer be edited/i, "لم يعد تعديل هذه الزيارة ممكنًا بعد بدء العمل عليها."],
  [/can no longer be cancelled/i, "لم يعد إلغاء هذه الزيارة ممكنًا بعد إرسالها للمراجعة."],
  [/has no employee record/i, "حسابك غير مرتبط بسجل موظف. تواصل مع الأدمن."],
  [/linked to an employment|Disable the user instead/i, "الحساب مرتبط بملف موظف. أوقف الحساب بدل حذفه."],
  [/still has visits or subordinates/i, "لا يمكن حذف الموظف لأن له زيارات أو مفتشين يتبعونه. أوقف حسابه بدل حذفه."],
  [/still has (?:visits|businesses|employees)/i, "لا يمكن الحذف لوجود سجلات مرتبطة به."],
  [/activity type still has questions/i, "لا يمكن حذف نوع النشاط لأن له أسئلة."],
  [/has a duplicate value/i, "هذه القيمة مكررة."],
  [/must have at least (\d+) items/i, "أضف $1 خيارات على الأقل."],
  [/has already been taken/i, "هذه القيمة مستخدمة من قبل."],
  [/field is required|is required/i, "هذا الحقل مطلوب."],
  [/must be a valid email/i, "اكتب بريدًا إلكترونيًا صحيحًا."],
  [/must be at least (\d+) characters/i, "يجب ألا يقل الطول عن $1 أحرف."],
  [/is invalid|selected .* is invalid/i, "القيمة المختارة غير صالحة."],
  [/must be between/i, "القيمة خارج النطاق المسموح."],
  [/^File not found$/i, "الملف غير موجود على الخادم."],
  [/^No query results for model/i, "السجل غير موجود. ربما حُذف قبل قليل."],
  [/^Forbidden$/i, "ليس لديك صلاحية لتنفيذ هذه العملية."],
];

function translateServerMessage(message: string) {
  for (const [pattern, arabic] of serverMessages) {
    const match = pattern.exec(message);
    if (match) return arabic.replace("$1", match[1] ?? "");
  }
  return message;
}

export function fieldErrorsOf(payload: ApiErrorBody | null): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [field, messages] of Object.entries(payload?.errors ?? {})) {
    const first = Array.isArray(messages) ? messages.find((value) => typeof value === "string") : messages;
    if (typeof first === "string") result[field] = translateServerMessage(first);
  }
  return result;
}

export function errorMessage(status: number, payload: ApiErrorBody | null) {
  if (status === 401) return "انتهت صلاحية جلسة الدخول. سجّل الدخول مجددًا.";
  if (status === 429) return "طلبات كثيرة. انتظر قليلًا ثم حاول مجددًا.";
  if (status >= 500) return "تعذّر إكمال الطلب بسبب خطأ في الخادم.";

  if (status === 422 && payload?.errors) {
    const message = Object.values(payload.errors).flat().find((value) => typeof value === "string");
    if (typeof message === "string") return translateServerMessage(message);
  }
  if (typeof payload?.message === "string" && payload.message.trim()) return translateServerMessage(payload.message);
  if (status === 403) return "ليس لديك صلاحية لتنفيذ هذه العملية.";
  if (status === 404) return "السجل أو المسار المطلوب غير موجود.";
  return "تعذّر إكمال الطلب (" + status + ").";
}
