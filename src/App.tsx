import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { Page } from "./types";
import { Icon } from "./components/UI";
import DashboardBanner from "./components/DashboardBanner";
import BrandLogo from "./components/BrandLogo";
import AuthGate from "./components/AuthGate";
import { apiBaseUrl } from "./api";
import type { ApiRequest, SignedInUser } from "./api";
import LiveOverview from "./pages/LiveOverview";
import ResourcePanel from "./pages/ResourcePanel";
import StaffPanel from "./pages/StaffPanel";
import { resourceDefinitions } from "./resources";
import type { ResourceName } from "./resources";
import "./App.css";
import "./styles/layout.css";
import "./styles/shell.css";
import "./styles/records.css";
import "./styles/forms.css";

const BusinessMap = lazy(() => import("./pages/BusinessMap"));
const LiveReportMap = lazy(() => import("./pages/LiveReportMap"));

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
  regions: ["regions"],
  companies: ["businesses", "activity-types"],
  tasks: ["visits"],
  reports: ["reports", "report-photos", "report-documents"],
} as const satisfies Partial<Record<Page, readonly ResourceName[]>>;

type RecordLink = { resource: "reports" | "visits"; id: string };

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
  const isAdmin = user.role === "admin";
  const [recordLink, setRecordLink] = useState<RecordLink | null>(() => {
    const id = new URLSearchParams(location.search).get("report");
    return id && /^\d+$/.test(id) ? { resource: "reports", id } : null;
  });
  const [page, setPage] = useState<Page>(() => {
    const params = new URLSearchParams(location.search);
    if (params.has("report")) return "reports";
    const target = params.get("page");
    if (target === "employees") return "inspectors";
    return target === "regions" ? "regions" : "dashboard";
  });
  const [section, setSection] = useState<ResourceName | "businesses-map" | null>(null);
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState(false);
  const [compact, setCompact] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const sidebar = useRef<HTMLElement>(null);
  const mobileToggle = useRef<HTMLButtonElement>(null);
  const pageLabel = (item: { id: Page; label: string }) => item.id === "inspectors" && !isAdmin ? "فريقي" : item.label;
  const pageTitle = navigation.filter((item) => item.id === page).map(pageLabel)[0];
  const roleLabel = user.role === "supervisor" ? "المشرف" : "الأدمن";
  const initials = user.name.slice(0, 1);
  const tabs = page in sections ? sections[page as keyof typeof sections] : undefined;
  const today = new Date().toLocaleDateString("ar-LY", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Tripoli",
  });
  const onMap = section === "businesses-map";
  // Both maps fill the page, so the heading and the footer are hidden.
  const fullMap = onMap || page === "map";
  const resource = onMap ? undefined : section ?? tabs?.[0];

  useEffect(() => {
    if (menu) sidebar.current?.querySelector<HTMLButtonElement>('button[aria-current="page"]')?.focus();
  }, [menu]);

  function closeMobileMenu() {
    setMenu(false);
    mobileToggle.current?.focus();
  }

  function navigate(next: Page) {
    setPage(next);
    setSection(null);
    setQuery("");
    if (menu) closeMobileMenu();
    setRecordLink(null);
  }

  function openRecord(resource: RecordLink["resource"], id: string) {
    navigate(resource === "reports" ? "reports" : "tasks");
    setRecordLink({ resource, id });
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

  const tabBar = tabs && tabs.length > 1 && (
    <nav className="resource-tabs" aria-label={pageTitle}>
      {tabs.map((tab) => <button key={tab} aria-pressed={resource === tab} onClick={() => {
        if (tab === resource) return;
        setSection(tab);
        setQuery("");
        setRecordLink(null);
      }}>{resourceDefinitions[tab].title}</button>)}
      {page === "companies" && <button aria-pressed={onMap} onClick={() => {
        setSection("businesses-map");
        setQuery("");
      }}>خريطة الشركات</button>}
    </nav>
  );

  return (
    <div className={`app${compact ? " sidebar-compact" : ""}`} dir="rtl">
      <aside id="workspace-sidebar" ref={sidebar} className={`sidebar ${menu ? "open" : ""}`} onKeyDown={(event) => {
        if (menu && event.key === "Escape") {
          event.preventDefault();
          closeMobileMenu();
        }
      }}>
        <a
          className="brand"
          href="#"
          aria-label="رصد، نظرة عامة"
          onClick={(e) => {
            e.preventDefault();
            navigate("dashboard");
          }}
        >
          <BrandLogo />
          <div className="brand-copy">
            <strong>رَصْد</strong>
            <small>منظومة التفتيش الضريبي</small>
          </div>
        </a>
        <div className="workspace-label">
          لوحة الإدارة <span>{roleLabel}</span>
        </div>
        <nav aria-label="التنقل الرئيسي">
          {navigation.map((n) => (
            <button key={n.id} className={page === n.id ? "active" : ""} aria-label={pageLabel(n)} title={compact ? pageLabel(n) : undefined}
              aria-current={page === n.id ? "page" : undefined} onClick={() => navigate(n.id)}>
              <Icon name={n.id} />
              <span className="nav-label">{pageLabel(n)}</span>
            </button>
          ))}
        </nav>
      </aside>
      {menu && <button type="button" className="menu-overlay" aria-label="إغلاق القائمة" onClick={closeMobileMenu} />}
      <div className={`main-shell${fullMap ? " map-shell" : ""}`}>
        <header className="topbar">
          <div className="breadcrumb">
            <button type="button" className="mobile-menu icon-button" ref={mobileToggle} aria-controls="workspace-sidebar"
              onClick={() => menu ? closeMobileMenu() : setMenu(true)} aria-expanded={menu} aria-label={menu ? "إغلاق القائمة" : "فتح القائمة"}>
              <Icon name="menu" />
            </button>
            <button type="button" className="sidebar-collapse icon-button" aria-controls="workspace-sidebar" aria-expanded={!compact}
              onClick={() => setCompact((previous) => !previous)} aria-label={compact ? "توسيع الشريط الجانبي" : "تصغير الشريط الجانبي"}>
              <Icon name="menu" />
            </button>
            <span className="breadcrumb-root">الرئيسية</span>
            <span className="breadcrumb-root" aria-hidden="true">/</span>
            <strong>{pageTitle}</strong>
          </div>
          <div className="topbar-actions">
            <details className="profile-menu" onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
            }} onKeyDown={(event) => {
              if (event.key === "Escape" && event.currentTarget.open) {
                event.preventDefault();
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}>
              <summary aria-label="قائمة الحساب">
                <span className="avatar mini" aria-hidden="true">{initials}</span>
                <strong>{user.name}</strong>
                <Icon name="chevron" size={16} />
              </summary>
              <div className="profile-menu-panel">
                <strong>{user.name}</strong>
                <small>{roleLabel}</small>
                <bdi>{user.email}</bdi>
                <button type="button" onClick={() => { void handleSignOut(); }} disabled={signingOut}>
                  {signingOut ? "جارٍ تسجيل الخروج…" : "تسجيل الخروج"}
                </button>
              </div>
            </details>
          </div>
        </header>
        <main>
          {page === "dashboard" && (
            <DashboardBanner title={pageTitle} userName={user.name} today={today} openVisits={() => navigate("tasks")} />
          )}
          {page !== "dashboard" && !fullMap && <div className="page-heading">
            <div>
              <h1>{pageTitle}</h1>
              <p>{today}</p>
            </div>
            {page !== "statistics" ? (
              <label className="search">
                <Icon name="search" />
                <input aria-label="البحث" placeholder="ابحث بالاسم أو الرقم…" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
            ) : (
              <button className="primary" onClick={() => navigate("tasks")}>
                <Icon name="tasks" />
                عرض الجولات
              </button>
            )}
          </div>}
          {signOutError && (
            <div className="notice" role="alert">
              {signOutError}
            </div>
          )}
          {tabs && (resource || onMap) && (
            <>
              {!onMap && tabBar}
              {onMap && <Suspense fallback={<p className="muted" role="status">جارٍ تحميل الخريطة…</p>}>
                <BusinessMap request={request} user={user} tabs={tabBar} />
              </Suspense>}
              {resource && <ResourcePanel key={resource} resource={resource} user={user} request={request} query={query}
                initialId={recordLink?.resource === resource ? recordLink.id : undefined} />}
            </>
          )}
          {page === "inspectors" && <StaffPanel request={request} user={user} query={query} />}
          {page === "map" && (
            <Suspense fallback={<p className="muted" role="status">جارٍ تحميل الخريطة…</p>}>
              <LiveReportMap request={request} openReport={(id) => openRecord("reports", id)} />
            </Suspense>
          )}
          {(page === "dashboard" || page === "statistics") && (
            <LiveOverview key={page} page={page} request={request} navigate={navigate}
              role={user.role} openRecord={openRecord} />
          )}
          {!fullMap && <footer>
            <span>رَصْد · منظومة التفتيش الميداني</span>
            <span>المعاينة والتوثيق والمتابعة</span>
          </footer>}
        </main>
      </div>
    </div>
  );
}
