import cityShield from "../assets/illustrations/login.webp";
import { useCallback, useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ApiError, apiBaseUrl, requestApi } from "../api";
import type { ApiRequest, ApiRequestOptions, LoginResponse, SignedInUser } from "../api";
import { getCurrentUser, signIn } from "../signIn";
import BrandLogo from "./BrandLogo";
import { Field } from "./UI";
import "../styles/auth.css";

const storageKey = "tax-react-session:" + apiBaseUrl;
const expiredMessage = "انتهت صلاحية جلسة الدخول. سجّل الدخول مجددًا.";

function readSessionToken() {
  try {
    return sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function saveSessionToken(token: string | null) {
  try {
    if (token) sessionStorage.setItem(storageKey, token);
    else sessionStorage.removeItem(storageKey);
  } catch {
    // The current session can still use its in-memory token.
  }
}

type AuthGateProps = {
  children: (user: SignedInUser, request: ApiRequest, signOut: () => Promise<void>) => ReactNode;
};

type ActiveSession = { session: LoginResponse | null; message: string };

export default function AuthGate({ children }: AuthGateProps) {
  const [{ session, message }, setAuth] = useState<ActiveSession>({ session: null, message: "" });
  const [restoreToken, setRestoreToken] = useState(readSessionToken);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [restoreError, setRestoreError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!restoreToken) return;
    const controller = new AbortController();

    getCurrentUser(restoreToken, controller.signal).then((user) => {
      if (controller.signal.aborted) return;
      setAuth({ session: { access_token: restoreToken, user }, message: "" });
      setRestoreToken(null);
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && [401, 403].includes(error.status)) {
        saveSessionToken(null);
        setRestoreToken(null);
        setAuth({ session: null, message: error.message });
        return;
      }
      setRestoreError(error instanceof Error ? error.message : "تعذّر التحقق من الجلسة.");
    });

    return () => controller.abort();
  }, [restoreAttempt, restoreToken]);

  const accessToken = session?.access_token;

  useEffect(() => {
    if (!restoreToken) saveSessionToken(accessToken ?? null);
  }, [accessToken, restoreToken]);

  const clearSession = useCallback((token: string, reason = "") => {
    setAuth((current) => {
      if (current.session?.access_token !== token) return current;
      return { session: null, message: reason };
    });
  }, []);

  const request = useCallback<ApiRequest>(async <T,>(path: string, init?: ApiRequestOptions) => {
    if (!accessToken) throw new ApiError(401, expiredMessage);
    try {
      return await requestApi<T>(path, init, accessToken);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) clearSession(accessToken, expiredMessage);
      throw error;
    }
  }, [accessToken, clearSession]);

  async function signOut() {
    if (!accessToken) return;
    try {
      await requestApi("/logout", { method: "POST" }, accessToken);
    } catch (error) {
      if (!(error instanceof ApiError) || ![401, 403].includes(error.status)) throw error;
    }
    clearSession(accessToken);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    setAuth({ session: null, message: "" });
    setBusy(true);

    try {
      const authenticated = await signIn(email, password);
      saveSessionToken(authenticated.access_token);
      setAuth({ session: authenticated, message: "" });
    } catch (error) {
      setAuth({
        session: null,
        message: error instanceof Error ? error.message : "تعذّر تسجيل الدخول. حاول مجددًا.",
      });
    } finally {
      setBusy(false);
    }
  }

  function retryRestore() {
    setRestoreError("");
    setRestoreAttempt((attempt) => attempt + 1);
  }

  function forgetSession() {
    saveSessionToken(null);
    setRestoreToken(null);
    setRestoreError("");
  }

  if (session) return children(session.user, request, signOut);

  return (
    <main className="auth-shell auth-split" dir="rtl">
      <div className="auth-art">
        <img src={cityShield} alt="" width={1024} height={1024} />
      </div>
      <section className="panel auth-panel" aria-labelledby="auth-title">
        <div className="auth-brand">
          <BrandLogo />
          <div>
            <strong>رَصْد</strong>
            <p>منظومة التفتيش الضريبي</p>
          </div>
        </div>
        <h1 id="auth-title">تسجيل الدخول</h1>
        {message && <div className="notice" role="alert">{message}</div>}
        {restoreToken ? (
          restoreError ? (
            <>
              <div className="notice" role="alert">{restoreError}</div>
              <div className="modal-actions">
                <button className="primary" type="button" onClick={retryRestore}>إعادة المحاولة</button>
                <button type="button" onClick={forgetSession}>تسجيل دخول جديد</button>
              </div>
            </>
          ) : (
            <p role="status">جارٍ التحقق من الجلسة…</p>
          )
        ) : (
          <form onSubmit={submit}>
            <Field label="البريد الإلكتروني">
              <input type="email" name="email" autoComplete="username" dir="ltr" required disabled={busy} />
            </Field>
            <Field label="كلمة المرور">
              <input type={showPassword ? "text" : "password"} name="password" autoComplete="current-password" dir="ltr" required disabled={busy} />
            </Field>
            <label className="checkbox">
              <input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />
              إظهار كلمة المرور
            </label>
            <button type="submit" className="primary" disabled={busy}>
              {busy ? "جارٍ تسجيل الدخول…" : "دخول"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
