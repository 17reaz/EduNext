import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  BookOpen, Building2, CalendarCheck, ChevronRight,
  ClipboardList, GraduationCap, LayoutDashboard, LogOut, School,
  Users, Wallet, UserRound, UserRoundPlus, LockKeyhole, Landmark,
  Boxes, BriefcaseBusiness, LibraryBig, Bus, Package, FileText,
  FolderOpen, MessagesSquare, CircleHelp, ShieldCheck, MessageSquare, Activity,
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
import StudentCardsPage from "@/features/students/pages/student-cards-page";
import StudentSubmodulePage from "@/features/students/pages/student-submodule-page";
import HRPage from "@/features/hr/pages/hr-page";
import AcademicCorePage from "@/features/academic/pages/academic-core-page";
import AcademicWorkspacePage from "@/features/academic/pages/academic-workspace-page";
import FloorOperationsPage from "@/features/floor-operations/pages/floor-operations-page";
import InventoryPage from "@/features/inventory/pages/inventory-page";
import TransportPage from "@/features/transport/pages/transport-page";
import SchoolOperationsPage from "@/features/operations/pages/school-operations-page";
import AccountsPage from "@/features/accounts/pages/accounts-page";
import SchoolBillingPage from "@/features/billing/pages/school-billing-page";
import AssessmentPage from "@/features/assessment/pages/assessment-page";
import ExamOperationsPage from "@/features/assessment/pages/exam-operations-page";
import AppTopbar from "@/components/layout/app-topbar";
import AppLoadingSkeleton from "@/components/layout/app-loading-skeleton";
import NctbPage from "@/pages/nctb-page";
import LibraryPage from "@/features/library/pages/library-page";
import UsersPage from "@/features/acl-system/pages/users-page";
import RolesPage from "@/features/acl-system/pages/roles-page";
import PermissionCatalogPage from "@/features/acl-system/pages/permission-catalog-page";
import AuditTrailPage from "@/features/acl-system/pages/audit-trail-page";
import InstitutionPage from "@/features/acl-system/pages/institution-page";
import AdmissionPage from "@/features/admission/pages/admission-page";
import ApplicationManagementPage from "@/features/applications/pages/application-portal-page";
import AlumniPage from "@/features/alumni/pages/alumni-page";
import DisciplinePage from "@/features/discipline/pages/discipline-page";
import TeachingSelfCarePage from "@/features/teaching-self-care/pages/teaching-self-care-page";
import StaffPage from "@/pages/staff-page";
import HelpSupportPage from "@/features/help-support/pages/help-support-page";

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
  Landmark, Boxes, BriefcaseBusiness, LibraryBig, Bus, Package, FileText, Building2,
  FolderOpen, MessagesSquare, LockKeyhole, CircleHelp,
};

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
  const { studentId: routeStudentId } = useParams<{ studentId: string }>();
  const modulePage = findModulePage(searchParams.get("module") ?? "", searchParams.get("page") ?? "")
    ?? (routeStudentId ? findModulePage("students", "records") : null);
  const isSmsPage = searchParams.get("module") === "sms" && searchParams.get("page") === "send";
  const isUsersPage = searchParams.get("module") === "acl-system" && searchParams.get("page") === "users";
  const isEmailPage = modulePage?.module.slug === "communications" && ["new-message", "messages", "delivery-logs"].includes(modulePage.page.slug);
  const isSaasBillingPage = modulePage?.module.slug === "acl-system" && modulePage.page.slug === "saas-subscription";
  const isAssessmentCorePage = modulePage?.module.slug === "exam" && ["overview", "exam-management", "marks-evaluation"].includes(modulePage.page.slug);
  const isExamOperationsPage = modulePage?.module.slug === "exam" && !isAssessmentCorePage;
  const operationsTab = modulePage?.module.slug === "students" && modulePage.page.slug === "take-attendance"
    ? "attendance"
    : modulePage?.module.slug === "accounts"
      ? ({ "fee-setup": "fees", invoices: "invoices", "payment-collections": "payments", "expenses-disbursements": "expenses" } as const)[modulePage.page.slug as "fee-setup" | "invoices" | "payment-collections" | "expenses-disbursements"]
      : undefined;
  const [schools, setSchools] = useState<SchoolMembership[]>([]);
  const [selectedSchoolId, setSelectedSchoolId] = useState("");
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expandedMenus, setExpandedMenus] = useState<string[]>(() => modulePage ? [modulePage.module.title] : []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [wideContent, setWideContent] = useState(false);

  const selectedSchool = schools.find((school) => school.school_id === selectedSchoolId);
  const access = useSchoolPermissions(selectedSchoolId);
  const canViewDashboard = access.can("dashboard.view" as never);
  const canUseSms = access.can("communications.sms.send" as never) || access.can("communications.delivery_logs.view" as never) || access.can("communications.manage.manage" as never);
  const visibleModules = getVisibleSchoolModules(SCHOOL_MODULES, access.permissions);
  const menuGroups: MenuGroup[] = [
    { items: [
      ...(canViewDashboard ? [{ label: "Dashboard", icon: LayoutDashboard, path: "/app" }] : []),
      ...(canUseSms ? [{ label: "SMS", icon: MessageSquare, path: "/app?module=sms&page=send" }] : []),
      { label: "Development", icon: Activity, path: "/development" },
    ] },
    { items: visibleModules.map((module) => ({
      label: module.title, icon: moduleIconMap[module.iconKey] ?? LayoutDashboard,
      slug: module.slug, children: module.pages.map((page) => ({ title: page.title, route: page.route })),
    })) },
  ];
  const hasPageAccess = !modulePage || access.can(modulePage.page.permissionKey as never);

  useEffect(() => {
    if (!modulePage) return;
    setExpandedMenus((current) => current.includes(modulePage.module.title) ? current : [...current, modulePage.module.title]);
  }, [modulePage?.module.title]);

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
    if (!canViewDashboard) return;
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
  }, [selectedSchoolId, access.loading, access.error, access.permissions, canViewDashboard, navigate]);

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

  if (loading) return <AppLoadingSkeleton />;

  if (schools.length === 0 && !error) {
    return <AppLoadingSkeleton />;
  }

  const handleSidebarToggle = () => {
    if (window.matchMedia("(min-width: 1024px)").matches) setSidebarCollapsed((value) => !value);
    else setMobileMenuOpen((value) => !value);
  };

  const toggleMenu = (label: string) => {
    setExpandedMenus((current) => current.includes(label)
      ? current.filter((item) => item !== label)
      : [...current, label]);
  };

  return (
    <div className="min-h-screen bg-muted/30 lg:flex">
      {mobileMenuOpen && <button type="button" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(20rem,85vw)] flex-col border-r bg-background shadow-xl transition-transform duration-300 lg:sticky lg:left-0 lg:top-0 lg:z-auto lg:h-screen lg:shrink-0 ${sidebarCollapsed ? "lg:w-[4.5rem]" : "lg:w-64"} lg:translate-x-0 lg:border-r-0 lg:border-l lg:shadow-none ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className={`flex h-16 items-center gap-3 border-b px-5 ${sidebarCollapsed ? "lg:justify-center lg:px-2" : ""}`}>
          <span className="grid size-9 place-items-center rounded-md bg-primary text-primary-foreground">
            <School className="size-5" />
          </span>
          <div className={sidebarCollapsed ? "lg:hidden" : ""}>
            <p className="font-semibold tracking-tight">EduNex</p>
            <p className="text-[11px] text-muted-foreground">School management</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-2" aria-label="School administration">
          {menuGroups.map((group, groupIndex) => (
            <div key={groupIndex} className={groupIndex === 0 ? "px-2 pb-2" : "border-t px-2 py-2"}>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = item.label === "Dashboard" ? !modulePage && !isSmsPage : item.label === "SMS" ? isSmsPage : item.label === "Development" ? window.location.pathname === "/development" : modulePage?.module.slug === item.slug;
                const hasSubmenu = Boolean(item.children?.length);
                const expanded = expandedMenus.includes(item.label);
                const classes = active
                  ? `flex w-full items-center ${sidebarCollapsed ? "lg:justify-center" : "justify-between"} border border-primary/40 bg-primary/5 px-3 py-2 text-sm font-medium text-foreground`
                  : `flex w-full items-center ${sidebarCollapsed ? "lg:justify-center" : "justify-between"} rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground`;
                const inner = <><span className={`flex min-w-0 items-center gap-3 ${sidebarCollapsed ? "lg:justify-center" : ""}`}><Icon className="size-[16px] shrink-0" /><span className={sidebarCollapsed ? "lg:hidden" : ""}>{item.label}</span></span>{(hasSubmenu || item.label === "Help") && <ChevronRight className={`size-4 transition-transform ${sidebarCollapsed ? "lg:hidden" : ""} ${expanded ? "rotate-90" : ""}`} />}</>;
                return (
                  <div key={item.label}>
                    {item.path
                      ? <Link to={item.path} onClick={() => setMobileMenuOpen(false)} className={classes}>{inner}</Link>
                      : <button type="button" onClick={() => toggleMenu(item.label)} className={classes}>{inner}</button>}
                    {expanded && item.children && (
                      <div className="ml-8 border-l py-1 pl-3">
                        {item.children.map((child) => (
                          <Link key={child.route} to={child.route} onClick={() => setMobileMenuOpen(false)} className={`block rounded-sm py-1.5 text-xs ${modulePage?.page.route === child.route ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground"}`}>{child.title}</Link>
                        ))}
                        <p className="pb-1 pt-2 text-[10px] font-medium uppercase tracking-wide text-muted-foreground/70">Permission-controlled pages</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </nav>

        <div className={`border-t p-4 ${sidebarCollapsed ? "lg:hidden" : ""}`}>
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
        <AppTopbar
          user={user}
          roleName={selectedSchool?.role_name ?? "Member"}
          schoolName={selectedSchool?.school_name ?? ""}
          onMenuClick={handleSidebarToggle}
          onLogout={() => void handleLogout()}
          busy={busy}
          wide={wideContent}
          onWideChange={setWideContent}
          modules={visibleModules}
          canViewDashboard={canViewDashboard}
          canUseSms={canUseSms}
        />


        <main className={`mx-auto space-y-6 p-4 sm:p-6 lg:p-8 ${wideContent ? "max-w-none" : "max-w-7xl"}`}>
          {access.loading ? <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">Checking page permissions...</div> : isSmsPage && !canUseSms ? <section className="rounded-lg border bg-card p-10 text-center"><ShieldCheck className="mx-auto size-8 text-muted-foreground" /><h2 className="mt-3 font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">Your school roles do not grant access to the SMS center.</p></section> : !modulePage && !isSmsPage && !canViewDashboard ? <section className="rounded-lg border bg-card p-10 text-center"><ShieldCheck className="mx-auto size-8 text-muted-foreground" /><h2 className="mt-3 font-semibold">Dashboard access restricted</h2><p className="mt-1 text-sm text-muted-foreground">Your assigned school roles do not grant access to school-wide dashboard statistics.</p></section> : modulePage && !hasPageAccess ? <section className="rounded-lg border bg-card p-10 text-center"><ShieldCheck className="mx-auto size-8 text-muted-foreground" /><h2 className="mt-3 font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">Your assigned roles do not grant access to this page. Contact a school administrator if you need access.</p></section> : modulePage?.module.slug === "help-support" ? <HelpSupportPage schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "teaching-self-care" && modulePage.page.slug === "employee-directory" ? <StaffPage schoolId={selectedSchoolId} embedded /> : modulePage?.module.slug === "teaching-self-care" ? <TeachingSelfCarePage schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "admission" ? <AdmissionPage schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "applications" ? <ApplicationManagementPage schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "alumni" ? <AlumniPage schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "discipline" ? <DisciplinePage schoolId={selectedSchoolId} module={modulePage.module} page={modulePage.page} /> : modulePage?.module.slug === "library" && modulePage.page.slug === "nctb" ? <NctbPage /> : modulePage?.module.slug === "library" ? <LibraryPage key={modulePage.page.slug} schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : isUsersPage ? <UsersPage schoolId={selectedSchoolId} /> : modulePage?.module.slug === "acl-system" && modulePage.page.slug === "roles" ? <RolesPage schoolId={selectedSchoolId} /> : modulePage?.module.slug === "acl-system" && modulePage.page.slug === "permission-catalog" ? <PermissionCatalogPage schoolId={selectedSchoolId} /> : modulePage?.module.slug === "acl-system" && modulePage.page.slug === "audit-trail" ? <AuditTrailPage schoolId={selectedSchoolId} /> : modulePage?.module.slug === "acl-system" && modulePage.page.slug === "institutions" ? <InstitutionPage schoolId={selectedSchoolId} /> : isSmsPage ? <SmsPage schoolId={selectedSchoolId} /> : isEmailPage ? <EmailPage schoolId={selectedSchoolId} /> : isSaasBillingPage ? <SchoolBillingPage schoolId={selectedSchoolId} /> : isAssessmentCorePage ? <AssessmentPage schoolId={selectedSchoolId} view={modulePage!.page.slug === "exam-management" ? "management" : modulePage!.page.slug === "marks-evaluation" ? "marks" : "overview"} /> : isExamOperationsPage ? <ExamOperationsPage schoolId={selectedSchoolId} pageSlug={modulePage!.page.slug} /> : modulePage?.module.slug === "accounts" && ["overview","fee-concessions","group-invoices","chart-of-accounts","vouchers","bank-cash","reconciliation","reports","settings"].includes(modulePage.page.slug) ? <AccountsPage key={modulePage.page.slug} schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : operationsTab ? <SchoolOperationsPage key={operationsTab} schoolId={selectedSchoolId} initialTab={operationsTab} /> : modulePage?.module.slug === "inventory" ? <InventoryPage key={modulePage.page.slug} schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "transport" ? <TransportPage key={modulePage.page.slug} schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "floor-operations" ? <FloorOperationsPage schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "academic" && modulePage.page.slug === "overview" ? <AcademicCorePage schoolId={selectedSchoolId} /> : modulePage?.module.slug === "academic" ? <AcademicWorkspacePage schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "students" && modulePage.page.slug === "records" ? <StudentsPage schoolId={selectedSchoolId} embedded /> : modulePage?.module.slug === "students" && modulePage.page.slug === "id-access-cards" ? <StudentCardsPage schoolId={selectedSchoolId} /> : modulePage?.module.slug === "students" ? <StudentSubmodulePage key={modulePage.page.slug} schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage?.module.slug === "hr" ? <HRPage key={modulePage.page.slug} schoolId={selectedSchoolId} pageSlug={modulePage.page.slug} /> : modulePage ? <ModulePageView module={modulePage.module} page={modulePage.page} schoolId={selectedSchoolId} /> : <>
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
                { name: "Academic setup", detail: "Classes, sections and sessions", icon: BookOpen, path: "/app?module=academic&page=overview" },
                { name: "Finance", detail: "Fees, invoices and payments", icon: Wallet, path: "/app?module=accounts&page=overview" },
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
