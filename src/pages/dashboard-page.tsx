import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  BookOpen, CalendarCheck, ChevronDown, ChevronRight,
  ClipboardList, GraduationCap, LayoutDashboard, LogOut, School,
  Users, Wallet, UserRound, UserRoundPlus, LockKeyhole, Landmark,
  Boxes, BriefcaseBusiness, LibraryBig, Bus, Package, FileText,
  FolderOpen, MessagesSquare, CircleHelp, ShieldCheck, MessageSquare,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase/client";
import { getMySchools, type SchoolMembership } from "@/features/schools/school-api";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { SCHOOL_MODULES, findModulePage } from "@/config/school-modules";
import { getVisibleSchoolModules } from "@/config/access-control";
import ModulePageView from "@/components/modules/module-page-view";
import SmsPage from "@/pages/sms-page";
import EmailPage from "@/pages/email-page";
import StudentsPage from "@/pages/students-page";
import StaffPage from "@/pages/staff-page";
import AcademicCorePage from "@/features/academic/pages/academic-core-page";
import SchoolOperationsPage from "@/features/operations/pages/school-operations-page";
import SchoolBillingPage from "@/features/billing/pages/school-billing-page";
import AssessmentPage from "@/features/assessment/pages/assessment-page";
import ThemeToggle from "@/components/theme-toggle";

interface DashboardStats {
  students: number;
  staff: number;
  classes: number;
  sections: number;
  attendance_today: number;
  present_today: number;
}

const emptyStats: DashboardStats = {
  students: 0,
  staff: 0,
  classes: 0,
  sections: 0,
  attendance_today: 0,
  present_today: 0,
};

type MenuItem = { label: string; icon: typeof LayoutDashboard; path?: string; slug?: string; children?: { title: string; route: string }[] };
type MenuGroup = { items: MenuItem[] };
const moduleIconMap: Record<string, typeof LayoutDashboard> = {
  UserRound, UserRoundPlus, GraduationCap, ShieldCheck, BookOpen, ClipboardList,
  Landmark, Boxes, BriefcaseBusiness, LibraryBig, Bus, Package, FileText,
  FolderOpen, MessagesSquare, LockKeyhole, CircleHelp,
};
const visibleModules = getVisibleSchoolModules(SCHOOL_MODULES);
const menuGroups: MenuGroup[] = [
  { items: [
    { label: "Dashboard", icon: LayoutDashboard, path: "/app" },
    { label: "SMS", icon: MessageSquare, path: "/app?module=sms&page=send" },
  ] },
  { items: visibleModules.map((module) => ({
    label: module.title, icon: moduleIconMap[module.iconKey] ?? LayoutDashboard,
    slug: module.slug, children: module.pages.map((page) => ({ title: page.title, route: page.route })),
  })) },
];

function StatCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: number;
  description: string;
  icon: typeof Users;
}) {
  return (
    <article className="rounded-lg border bg-card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <span className="grid size-9 place-items-center rounded-md bg-muted text-foreground">
          <Icon className="size-[18px]" />
        </span>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">{value.toLocaleString()}</p>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
    </article>
  );
}

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const modulePage = findModulePage(searchParams.get("module") ?? "", searchParams.get("page") ?? "");
  const isSmsPage = searchParams.get("module") === "sms" && searchParams.get("page") === "send";
  const isEmailPage = modulePage?.module.slug === "communications" && ["new-message", "messages", "delivery-logs"].includes(modulePage.page.slug);
  const isSaasBillingPage = modulePage?.module.slug === "acl-system" && modulePage.page.slug === "saas-subscription";
  const isAssessmentPage = modulePage?.module.slug === "exam";
  const operationsTab = modulePage?.module.slug === "students" && modulePage.page.slug === "take-attendance"
    ? "attendance"
    : modulePage?.module.slug === "accounts"
      ? ({ overview: "accounts", "payment-collections": "payments", "fee-concessions": "fees", "group-invoices": "invoices", "expenses-disbursements": "expenses" } as const)[modulePage.page.slug as "overview" | "payment-collections" | "fee-concessions" | "group-invoices" | "expenses-disbursements"]
      : undefined;
  const [schools, setSchools] = useState<SchoolMembership[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expandedMenus, setExpandedMenus] = useState<string[]>([]);

  const selectedSchool = schools.find((school) => school.school_id === selectedSchoolId);
  const access = useSchoolPermissions(selectedSchoolId);

  useEffect(() => {
    let active = true;
    async function loadSchools() {
      try {
        const memberships = await getMySchools();
        if (!active) return;
        setSchools(memberships);
        if (memberships.length === 0) {
          navigate("/app/onboarding", { replace: true });
        } else {
          setSelectedSchoolId(memberships[0].school_id);
        }
      } catch (queryError) {
        if (active) setError(queryError instanceof Error ? queryError.message : "Unable to load schools.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadSchools();
    return () => { active = false; };
  }, [navigate]);

  useEffect(() => {
    if (!selectedSchoolId || access.loading) return;
    if (access.error) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- surface the permission lookup failure.
      setError(`Unable to verify workspace permissions: ${access.error}`);
      return;
    }
    let active = true;

    async function loadStats() {
      setStatsLoading(true);
      const { data, error: queryError } = await supabase.rpc("get_school_dashboard_stats", {
        p_school_id: selectedSchoolId,
      });
      if (!active) return;

      if (queryError) {
        setError(queryError.message);
      } else {
        setStats({ ...emptyStats, ...(data as Partial<DashboardStats> | null) });
        setError("");
      }
      setStatsLoading(false);
    }

    loadStats();
    return () => { active = false; };
  }, [selectedSchoolId, access.loading, access.error, access.permissions, navigate]);

  async function handleLogout() {
    setBusy(true);
    setError("");
    try {
      await signOut();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign out.");
      setBusy(false);
    }
  }

  if (schools.length === 0 && !error) {
    return <main className="p-6 text-sm text-muted-foreground">Opening school setup...</main>;
  }

  const toggleMenu = (label: string) => {
    setExpandedMenus((current) => current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]);
  };

  return (
    <div className="min-h-screen bg-muted/30 lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col border-r bg-background lg:flex">
        <div className="flex h-16 items-center gap-3 border-b px-5">
          <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <School className="size-5" />
          </span>
          <div>
            <p className="font-semibold tracking-tight">EduNex</p>
            <p className="text-[11px] text-muted-foreground">School management</p>
          </div>
        </div>

        <div className="border-b p-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Workspace</p>
          <div className="rounded-md border px-3 py-2.5">
            <p className="truncate text-sm font-medium">{selectedSchool?.school_name ?? "School workspace"}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{selectedSchool?.role_name ?? "School member"}</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-2" aria-label="School administration">
          {menuGroups.map((group, groupIndex) => (
            <div key={groupIndex} className={groupIndex === 0 ? "px-2 pb-2" : "border-t px-2 py-2"}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.label === "Dashboard" ? !modulePage && !isSmsPage : item.label === "SMS" ? isSmsPage : modulePage?.module.slug === item.slug;
                const hasSubmenu = Boolean(item.children?.length);
                const expanded = expandedMenus.includes(item.label);
                const classes = active
                  ? "flex w-full items-center justify-between border border-primary/40 bg-primary/5 px-3 py-2 text-sm font-medium text-foreground"
                  : "flex w-full items-center justify-between rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground";
                const inner = <><span className="flex min-w-0 items-center gap-3"><Icon className="size-[16px] shrink-0" />{item.label}</span>{(hasSubmenu || item.label === "Help") && <ChevronRight className={`size-4 transition-transform ${expanded ? "rotate-90" : ""}`} />}</>;
                return (
                  <div key={item.label}>
                    {item.path
                      ? <Link to={item.path} className={classes}>{inner}</Link>
                      : <button type="button" onClick={() => toggleMenu(item.label)} className={classes}>{inner}</button>}
                    {expanded && item.children && (
                      <div className="ml-8 border-l py-1 pl-3">
                        {item.children.map((child) => (
                          <Link key={child.route} to={child.route} className={`block rounded-sm py-1.5 text-xs ${modulePage?.page.route === child.route ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"}`}>{child.title}</Link>
                        ))}
                        <p className="pb-1 pt-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground/70">Preview only · RBAC later</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t p-4">
          <p className="truncate text-sm font-medium">{user?.user_metadata?.full_name || user?.email}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{user?.email}</p>
          <button
            onClick={handleLogout}
            disabled={busy}
            className="mt-3 flex w-full items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60"
          >
            <LogOut className="size-4" />
            {busy ? "Signing out..." : "Logout"}
          </button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-10 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground lg:hidden">
              <School className="size-5" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">School administration</p>
              <h1 className="text-base font-semibold">{isSmsPage ? "SMS" : modulePage?.page.title ?? "Dashboard overview"}</h1>
              {loading && <p className="text-[11px] text-muted-foreground">Loading workspace...</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            {schools.length > 1 && (
              <label className="relative">
                <span className="sr-only">Select school workspace</span>
                <select
                  value={selectedSchoolId}
                  onChange={(event) => setSelectedSchoolId(event.target.value)}
                  className="max-w-48 appearance-none rounded-md border bg-background py-2 pl-3 pr-8 text-sm"
                >
                  {schools.map((school) => (
                    <option key={school.school_id} value={school.school_id}>{school.school_name}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-2.5 size-4 text-muted-foreground" />
              </label>
            )}
            <span className="hidden rounded-md border px-3 py-2 text-xs text-muted-foreground sm:inline-flex">
              {selectedSchool?.role_name ?? "Member"}
            </span>
            <button
              onClick={handleLogout}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted disabled:opacity-60 lg:hidden"
            >
              <LogOut className="size-4" />
              Logout
            </button>
            <Link to="/app/onboarding" className="hidden rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 sm:inline-flex">
              Add school
            </Link>
          </div>
        </header>

        <nav className="flex gap-1 overflow-x-auto border-b bg-background px-3 py-2 lg:hidden" aria-label="School modules">
          <Link to="/app" className="inline-flex shrink-0 items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"><LayoutDashboard className="size-4" />Dashboard</Link>
          <Link to="/app?module=sms&page=send" className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm ${isSmsPage ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}><MessageSquare className="size-4" />SMS</Link>
          {visibleModules.map((module) => {
            const Icon = moduleIconMap[module.iconKey] ?? LayoutDashboard;
            const landingPage = module.pages.find((page) => page.kind === "overview") ?? module.pages[0];
            return <Link key={module.slug} to={landingPage.route} className="inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted"><Icon className="size-4" />{module.title}</Link>;
          })}
        </nav>

        <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
          {isSmsPage ? <SmsPage schoolId={selectedSchoolId} /> : isEmailPage ? <EmailPage schoolId={selectedSchoolId} /> : isSaasBillingPage ? <SchoolBillingPage schoolId={selectedSchoolId} /> : isAssessmentPage ? <AssessmentPage schoolId={selectedSchoolId} /> : operationsTab ? <SchoolOperationsPage key={operationsTab} schoolId={selectedSchoolId} initialTab={operationsTab} /> : modulePage?.module.slug === "academic" && modulePage.page.slug === "overview" ? <AcademicCorePage schoolId={selectedSchoolId} /> : modulePage?.module.slug === "students" && modulePage.page.slug === "records" ? <StudentsPage schoolId={selectedSchoolId} embedded /> : modulePage?.module.slug === "hr" && modulePage.page.slug === "employees" ? <StaffPage schoolId={selectedSchoolId} embedded /> : modulePage ? <ModulePageView module={modulePage.module} page={modulePage.page} schoolId={selectedSchoolId} /> : <>
          <section className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Welcome back, {user?.user_metadata?.full_name || "Administrator"}</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">{selectedSchool?.school_name ?? (loading ? "Loading your school..." : "Your school")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">Here is an overview of your school at a glance.</p>
            </div>
            {selectedSchool && (
              <span className="rounded-full border bg-background px-3 py-1 text-xs font-medium capitalize">
                {selectedSchool.school_status}
              </span>
            )}
          </section>

          {error && (
            <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="School statistics">
            <StatCard label="Total students" value={stats.students} description={loading ? "Loading school data..." : "Registered student profiles"} icon={GraduationCap} />
            <StatCard label="Teachers & staff" value={stats.staff} description={loading ? "Loading school data..." : "School staff records"} icon={Users} />
            <StatCard label="Classes" value={stats.classes} description={loading ? "Loading school data..." : "Configured class levels"} icon={BookOpen} />
            <StatCard label="Sections" value={stats.sections} description={loading ? "Loading school data..." : "Class sections"} icon={ClipboardList} />
          </section>

          <section className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <article className="rounded-lg border bg-card p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold">Attendance today</h3>
                  <p className="mt-1 text-sm text-muted-foreground">Daily attendance overview for your school</p>
                </div>
                <span className="grid size-9 place-items-center rounded-md bg-muted">
                  <CalendarCheck className="size-[18px]" />
                </span>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="rounded-md bg-muted/60 p-4">
                  <p className="text-xs text-muted-foreground">Attendance records</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums">{stats.attendance_today.toLocaleString()}</p>
                </div>
                <div className="rounded-md bg-muted/60 p-4">
                  <p className="text-xs text-muted-foreground">Present students</p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums">{stats.present_today.toLocaleString()}</p>
                </div>
              </div>
              {statsLoading && <p className="mt-3 text-xs text-muted-foreground">Refreshing school statistics...</p>}
            </article>

            <article className="rounded-lg border bg-card p-5">
              <h3 className="font-semibold">School workspace</h3>
              <p className="mt-1 text-sm text-muted-foreground">Your current school account details.</p>
              <dl className="mt-5 space-y-4 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">School URL</dt>
                  <dd className="max-w-[60%] truncate font-medium">/{selectedSchool?.slug ?? "—"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Your role</dt>
                  <dd className="font-medium">{selectedSchool?.role_name ?? "Member"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Account</dt>
                  <dd className="max-w-[60%] truncate font-medium">{user?.email}</dd>
                </div>
              </dl>
            </article>
          </section>

          <section className="rounded-lg border bg-card p-5">
            <h3 className="font-semibold">Administration modules</h3>
            <p className="mt-1 text-sm text-muted-foreground">Your school management workspace is ready. Module screens will be enabled as each workflow is implemented.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { name: "Student management", detail: "Admissions and student records", icon: GraduationCap, path: "/app/students" },
                { name: "Staff management", detail: "Teachers and employee records", icon: Users, path: "/app/staff" },
                { name: "Academic setup", detail: "Classes, sections and sessions", icon: BookOpen, path: undefined },
                { name: "Finance", detail: "Fees, invoices and payments", icon: Wallet, path: undefined },
              ].map((module) => {
                const Icon = module.icon;
                return (
                  <Link key={module.name} to={module.path ?? "/app"} className="rounded-md border p-4">
                    <Icon className="size-5 text-muted-foreground" />
                    <p className="mt-3 text-sm font-medium">{module.name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{module.detail}</p>
                    <span className="mt-3 inline-block text-[11px] text-muted-foreground">{module.path ? "Open module →" : "Coming soon"}</span>
                  </Link>
                );
              })}
            </div>
          </section>
          </>}
        </main>
      </div>
    </div>
  );
}
