import { ApiError, requestApi } from "./api";
import type { LoginResponse, SignedInUser } from "./api";

function loginError(status: number, message?: string) {
  switch (status) {
    case 401:
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    case 403:
      return message === "Account disabled" ? "هذا الحساب موقوف." : "هذا الحساب غير مخوّل للدخول إلى لوحة الإدارة.";
    case 404:
      return "مسار تسجيل الدخول غير موجود. تحقق من رابط واجهة API.";
    case 422:
      return "راجع البريد الإلكتروني وكلمة المرور وحاول مجددًا.";
    case 429:
      return "عدد محاولات الدخول كبير. انتظر قليلًا ثم حاول مجددًا.";
    default:
      return "تعذّر تسجيل الدخول. حاول مجددًا لاحقًا.";
  }
}

function activeWebUser(value: unknown): SignedInUser {
  const user = value as Partial<SignedInUser> | null | undefined;
  if (typeof user?.id !== "number" || typeof user.name !== "string" || typeof user.email !== "string") {
    throw new ApiError(200, "استجاب الخادم ببيانات حساب غير متوقعة. تحقق من رابط واجهة API.");
  }
  if (user.is_active === false) throw new ApiError(403, loginError(403, "Account disabled"));
  if (user.role !== "admin" && user.role !== "supervisor") throw new ApiError(403, loginError(403));
  return user as SignedInUser;
}

export async function signIn(email: string, password: string): Promise<LoginResponse> {
  let result: Partial<LoginResponse> | null | undefined;
  try {
    result = await requestApi<Partial<LoginResponse> | null>("/login", { method: "POST", body: { email, password } });
  } catch (error) {
    if (error instanceof ApiError && [401, 403, 404, 422, 429].includes(error.status)) {
      throw new ApiError(error.status, loginError(error.status, error.message));
    }
    throw error;
  }

  const token = result?.access_token;
  if (typeof token !== "string" || !token.trim()) {
    throw new ApiError(200, "استجاب الخادم ببيانات دخول غير متوقعة. تحقق من رابط واجهة API.");
  }
  return { access_token: token, user: activeWebUser(result?.user) };
}

export async function getCurrentUser(accessToken: string, signal: AbortSignal): Promise<SignedInUser> {
  return activeWebUser(await requestApi("/me", { signal }, accessToken));
}
