import { useState } from "react";
import type { Page } from "./types";
import { Icon } from "./components/UI";
import AuthGate from "./components/AuthGate";
import { apiBaseUrl } from "./api";
import type { ApiRequest, SignedInUser } from "./api";
import LiveOverview from "./pages/LiveOverview";
import ResourcePanel from "./pages/ResourcePanel";
import { resourceDefinitions } from "./resources";
import type { ResourceName } from "./resources";
import "./App.css";

const navigation: { id: Page; label: string }[] = [
  { id: "dashboard", label: "نظرة عامة" },
  { id: "inspectors", label: "الموظفون والحسابات" },
  { id: "regions", label: "المناطق" },
  { id: "companies", label: "الشركات والأنشطة" },
  { id: "tasks", label: "المهام والجولات" },
  { id: "reports", label: "المحاضر والمراجعة" },
  { id: "map", label: "الخريطة الميدانية" },
  { id: "statistics", label: "الإحصاءات والتقارير" },
];

const sections = {
  inspectors: ["employees", "users"],
  regions: ["regions"],
  companies: ["businesses", "tax-declarations"],
  tasks: ["visits"],
  reports: ["reports", "report-photos", "report-documents", "violation-types"],
} as const satisfies Partial<Record<Page, readonly ResourceName[]>>;

export default function App() {
  if (!apiBaseUrl) {
    return (
      <main className="auth-shell" dir="rtl">
        <section className="panel auth-panel" aria-labelledby="connection-title">
          <h1 id="connection-title">إعداد الاتصال بالخادم</h1>
          <p role="alert">اضبط <bdi>VITE_API_BASE_URL</bdi> على عنوان Laravel API ثم أعد تشغيل الواجهة.</p>
        </section>
      </main>
    );
  }
  return <AuthGate>{(user, request, signOut) => <Dashboard user={user} request={request} signOut={signOut} />}</AuthGate>;
}

function Dashboard({ user, request, signOut }: {
  user: SignedInUser;
  request: ApiRequest;
  signOut: () => Promise<void>;
}) {
  const [reportLink, setReportLink] = useState(() => new URLSearchParams(location.search).get("report"));
  const [page, setPage] = useState<Page>(() => {
    if (reportLink) return "reports";
    const target = new URLSearchParams(location.search).get("page");
    if (target === "employees") return "inspectors";
    return target === "regions" ? "regions" : "dashboard";
  });
  const [section, setSection] = useState<ResourceName | null>(null);
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const pageTitle = navigation.find((item) => item.id === page)?.label;
  const roleLabel = user.role === "supervisor" ? "المشرف" : "الأدمن";
  const initials = user.name.slice(0, 1);
  const tabs = page in sections ? sections[page as keyof typeof sections] : undefined;
  const resource = section ?? tabs?.[0];

  function navigate(next: Page) {
    setPage(next);
    setSection(null);
    setQuery("");
    setMenu(false);
    setReportLink(null);
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError("");
    try {
      await signOut();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "تعذّر تسجيل الخروج.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="app" dir="rtl">
      <aside className={`sidebar ${menu ? "open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("dashboard");
          }}
        >
          <span className="brand-icon">
            <Icon name="shield" size={29} />
          </span>
          <div>
            <strong>رَصْد</strong>
            <small>منظومة التفتيش الضريبي</small>
          </div>
        </a>
        <div className="workspace-label">
          لوحة الإدارة <span>{roleLabel}</span>
        </div>
        <nav aria-label="التنقل الرئيسي">
          {navigation.map((n) => (
            <button key={n.id} className={page === n.id ? "active" : ""} aria-current={page === n.id ? "page" : undefined} onClick={() => navigate(n.id)}>
              <Icon name={n.id} />
              <span>{n.label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile">
            <span className="avatar">{initials}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{roleLabel}</small>
            </div>
          </div>
        </div>
      </aside>
      {menu && <button className="menu-overlay" aria-label="إغلاق القائمة" onClick={() => setMenu(false)} />}
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button className="mobile-menu" onClick={() => setMenu(!menu)} aria-label="فتح القائمة">
              ☰
            </button>
            <span>الرئيسية</span>
            <span>/</span>
            <strong>{pageTitle}</strong>
          </div>
          <div className="topbar-actions">
            <button onClick={() => { void handleSignOut(); }} disabled={signingOut}>
              {signingOut ? "جارٍ تسجيل الخروج…" : "تسجيل الخروج"}
            </button>
            <span className="avatar mini">{initials}</span>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div>
              <div className="eyebrow">إدارة مكافحة التهرب الضريبي</div>
              <h1>{pageTitle}</h1>
              <p>
                {new Date().toLocaleDateString("ar-LY", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                  timeZone: "Africa/Tripoli",
                })}
              </p>
            </div>
            {page !== "dashboard" && page !== "statistics" ? (
              <label className="search">
                <Icon name="search" />
                <input aria-label="البحث" placeholder="ابحث بالاسم أو الرقم…" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
            ) : (
              <button className="primary" onClick={() => navigate("tasks")}>
                <Icon name="plus" />
                عرض الجولات
              </button>
            )}
          </div>
          {signOutError && (
            <div className="notice" role="alert">
              {signOutError}
            </div>
          )}
          {tabs && resource && (
            <>
              {tabs.length > 1 && <nav className="resource-tabs" aria-label={pageTitle}>
                {tabs.map((tab) => <button key={tab} aria-pressed={resource === tab} onClick={() => {
                  if (tab === resource) return;
                  setSection(tab);
                  setQuery("");
                  setReportLink(null);
                }}>{resourceDefinitions[tab].title}</button>)}
              </nav>}
              <ResourcePanel key={resource} resource={resource} user={user} request={request} query={query}
                initialId={resource === "reports" && reportLink && /^\d+$/.test(reportLink) ? reportLink : undefined} />
            </>
          )}
          {(page === "dashboard" || page === "statistics" || page === "map") && (
            <LiveOverview key={page} page={page} request={request} query={query} navigate={navigate} />
          )}
          <footer>
            <span>رَصْد · منظومة التفتيش الميداني</span>
            <span>المعاينة والتوثيق والمتابعة</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
