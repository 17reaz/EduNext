import { useEffect, useState } from "react";
import AppErrorBoundary from "@/components/layout/app-error-boundary";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog-provider";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { ArrowUpRight, Building2, GraduationCap, Globe2, MapPin, Phone, School as SchoolIcon, Search, Sparkles, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { AuthProvider } from "@/contexts/auth-context";
import ProtectedRoute from "@/components/auth/protected-route";
import AuthPage from "@/pages/auth-page";
import FaqPage from "@/pages/faq-page";
import PasswordRecoveryPage from "@/pages/password-recovery-page";
import DashboardPage from "@/pages/dashboard-page";
import DevelopmentPage from "@/pages/development-page";
import SchoolOnboardingPage from "@/pages/school-onboarding-page";
import LandingPage from "@/pages/landing-page";
import PlatformBillingPage from "@/features/billing/pages/platform-billing-page";
import SmsRechargeAdminPage from "@/features/sms/pages/sms-recharge-admin-page";
import AcceptInvitationPage from "@/pages/accept-invitation-page";
import { PublicApplicationPage, PublicApplicationStatusPage } from "@/features/applications/pages/application-portal-page";
import { PublicAlumniHubPage } from "@/features/alumni/pages/alumni-page";

interface School {
  id: string;
  school_name: string;
  slug: string;
  logo_url: string | null;
  address: string | null;
  phone: string | null;
  description: string | null;
}

function SchoolDirectory() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [directoryPage, setDirectoryPage] = useState(0);
  const [directoryTotal, setDirectoryTotal] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const directoryPageSize = 12;

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const retryDelayMs = retryCount === 0 ? 0 : Math.min(1000 * 2 ** (retryCount - 1), 8000);
    const timeoutId = window.setTimeout(() => {
      async function fetchSchools() {
        try {
          const query = searchQuery.trim().replace(/[%,()_]/g, " ").replace(/\s+/g, " ").slice(0, 100);
          let request = supabase.from("school_directory")
            .select("id,school_name,slug,logo_url,address,phone,description", { count: "exact" })
            .eq("is_published", true);
          if (query) {
            const pattern = "%" + query + "%";
            request = request.or("school_name.ilike." + pattern + ",slug.ilike." + pattern + ",address.ilike." + pattern + ",description.ilike." + pattern);
          }
          const { data, count, error: queryError } = await request
            .order("created_at", { ascending: false })
            .range(directoryPage * directoryPageSize, (directoryPage + 1) * directoryPageSize - 1)
            .abortSignal(controller.signal);
          if (queryError) throw queryError;
          if (!active) return;
          setSchools(data ?? []);
          setDirectoryTotal(count ?? 0);
          setError(null);
        } catch (fetchError) {
          if (!active || controller.signal.aborted) return;
          setError(fetchError instanceof Error ? fetchError.message : "Something went wrong while loading schools.");
        } finally {
          if (active) setLoading(false);
        }
      }
      void fetchSchools();
    }, retryDelayMs);

    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [retryCount, directoryPage, searchQuery]);

  // Search and pagination are applied by PostgREST before rows reach the browser.
  const filteredSchools = schools;

  function retryLoading() {
    if (loading || retryCount >= 3) return;
    setLoading(true);
    setError(null);
    setRetryCount((count) => Math.min(count + 1, 3));
  }

  const featuredSchool = filteredSchools[0];
  const otherSchools = filteredSchools.slice(1);
  const directoryPageCount = Math.max(1, Math.ceil(directoryTotal / directoryPageSize));

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight" aria-label="EduNex home">
            <span className="grid size-9 place-items-center rounded-lg bg-blue-600 text-white"><GraduationCap className="size-5" /></span>EduNex
          </Link>
          <nav className="flex items-center gap-1.5 text-sm">
            <Link to="/" className="hidden rounded-md px-3 py-2 text-muted-foreground transition hover:bg-muted hover:text-foreground sm:inline-flex">Home</Link>
            <Link to="/schools" className="hidden rounded-md bg-blue-50 px-3 py-2 font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 sm:inline-flex">Schools</Link>
            <Link to="/login" className="rounded-md px-3 py-2 transition hover:bg-muted">Log in</Link>
            <Link to="/app" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white transition hover:bg-blue-700">Open ERP</Link>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50 via-blue-50/70 to-background dark:from-blue-950/40 dark:via-blue-950/20 dark:to-background">
        <div className="pointer-events-none absolute -right-24 -top-32 size-96 rounded-full border border-blue-200/60 dark:border-blue-800/30" />
        <div className="pointer-events-none absolute -right-8 -top-16 size-64 rounded-full border border-blue-200/60 dark:border-blue-800/30" />
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pb-20 sm:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-3 py-1.5 text-xs font-semibold tracking-wide text-blue-700 shadow-sm dark:border-blue-900 dark:bg-blue-950/50 dark:text-blue-300"><Sparkles className="size-3.5" /> THE EDUNEX SCHOOL NETWORK</span>
            <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">Every school has a story.<span className="block text-blue-600 dark:text-blue-400">Find yours on EduNex.</span></h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">Discover schools in the EduNex network, explore their profiles, and find the right place for your learning journey.</p>
          </div>
          <div className="mx-auto mt-9 max-w-2xl rounded-2xl border bg-background/95 p-2 shadow-xl shadow-blue-900/10 sm:p-2.5">
            <label htmlFor="school-directory-search" className="sr-only">Search schools</label>
            <div className="flex items-center gap-3 px-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300"><Search className="size-5" /></span>
              <input id="school-directory-search" type="search" value={searchQuery} onChange={(event) => { setSearchQuery(event.target.value); setDirectoryPage(0); }} placeholder="Search by school name, location or keyword..." className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
              {searchQuery && <button type="button" onClick={() => { setSearchQuery(""); setDirectoryPage(0); }} className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground" aria-label="Clear search"><X className="size-4" /></button>}
              <span className="hidden text-sm font-semibold text-blue-600 sm:inline-flex" aria-hidden="true">Explore</span>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex items-center gap-2"><Building2 className="size-4 text-blue-600" />{loading ? "Discovering schools..." : directoryTotal + (directoryTotal === 1 ? " school" : " schools") + " in the network"}</span>
            <span className="inline-flex items-center gap-2"><Globe2 className="size-4 text-blue-600" /> Public school profiles</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
        <div className="flex flex-col gap-3 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div><p className="text-xs font-bold tracking-[0.18em] text-blue-600 dark:text-blue-400">DISCOVER & CONNECT</p><h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Explore our schools</h2><p className="mt-2 text-sm text-muted-foreground">Get to know the schools that are part of the EduNex community.</p></div>
          {!loading && !error && <span className="inline-flex w-fit items-center gap-2 rounded-full border bg-card px-3.5 py-2 text-sm font-medium text-muted-foreground"><span className="size-2 rounded-full bg-emerald-500" />{directoryTotal} results</span>}
        </div>

        {loading ? (
          <div className="mt-8 space-y-4"><div className="h-56 animate-pulse rounded-2xl bg-muted" /><div className="h-28 animate-pulse rounded-xl bg-muted" /><div className="h-28 animate-pulse rounded-xl bg-muted" /></div>
        ) : error ? (
          <div role="alert" className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-900/50 dark:bg-red-950/20"><p className="font-semibold text-red-800 dark:text-red-300">We couldn’t load the school directory.</p><p className="mt-2 text-sm text-red-700/80 dark:text-red-300/80">{error}</p><button type="button" disabled={loading || retryCount >= 3} onClick={retryLoading} className="mt-5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{retryCount >= 3 ? "Retry limit reached" : "Try again"}</button></div>
        ) : directoryTotal === 0 && !searchQuery.trim() ? (
          <div className="mt-8 rounded-2xl border border-dashed bg-card px-6 py-16 text-center"><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-300"><SchoolIcon className="size-7" /></span><h3 className="mt-5 text-lg font-semibold">Our school community is growing</h3><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">There are no public school profiles yet. Check back soon to discover schools joining EduNex.</p><Link to="/signup" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Bring your school to EduNex <ArrowUpRight className="size-4" /></Link></div>
        ) : directoryTotal === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed bg-card px-6 py-14 text-center"><span className="mx-auto grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"><Search className="size-6" /></span><h3 className="mt-5 text-lg font-semibold">No schools found</h3><p className="mt-2 text-sm text-muted-foreground">We couldn’t find a school matching “{searchQuery}”. Try another name or location.</p><button type="button" onClick={() => setSearchQuery("")} className="mt-4 text-sm font-semibold text-blue-600 hover:underline dark:text-blue-400">Clear search</button></div>
        ) : (
          <div className="mt-8">
            <article className="group relative overflow-hidden rounded-2xl border bg-card shadow-sm transition hover:shadow-xl hover:shadow-blue-900/5">
              <div className="absolute inset-y-0 left-0 w-1 bg-blue-600" />
              <div className="grid gap-7 p-6 sm:p-8 md:grid-cols-[1fr_1.15fr] md:items-center">
                <div className="flex items-start gap-4">
                  <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border bg-blue-50 dark:bg-blue-950/50">{featuredSchool.logo_url ? <img src={featuredSchool.logo_url} alt={featuredSchool.school_name + " logo"} loading="lazy" className="size-full object-contain p-2" /> : <SchoolIcon className="size-9 text-blue-600 dark:text-blue-300" strokeWidth={1.6} />}</div>
                  <div className="min-w-0 pt-1"><span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em] text-blue-600 dark:text-blue-400"><Sparkles className="size-3.5" /> FEATURED SCHOOL</span><h3 className="mt-2 text-xl font-bold leading-snug tracking-tight sm:text-2xl">{featuredSchool.school_name}</h3>{featuredSchool.address && <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0 text-blue-600" />{featuredSchool.address}</p>}</div>
                </div>
                <div className="flex h-full flex-col justify-between gap-5 border-t pt-5 md:border-l md:border-t-0 md:pl-7 md:pt-0">
                  <p className="text-sm leading-7 text-muted-foreground">{featuredSchool.description || "Discover this school and learn more about its place in the EduNex community."}</p>
                  <div className="flex flex-wrap items-center justify-between gap-3">{featuredSchool.phone ? <a href={"tel:" + featuredSchool.phone} className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-blue-600"><Phone className="size-4 text-blue-600" />{featuredSchool.phone}</a> : <span className="text-xs text-muted-foreground">Public school profile</span>}<span className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600" aria-hidden="true">EduNex Network <ArrowUpRight className="size-4" /></span></div>
                </div>
              </div>
            </article>

            {otherSchools.length > 0 && <div className="mt-12"><div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-lg font-bold tracking-tight">More schools</h3><span className="text-xs text-muted-foreground">{otherSchools.length} more to discover</span></div><div className="divide-y rounded-2xl border bg-card px-5">
              {otherSchools.map((school) => <article key={school.id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex min-w-0 items-center gap-4"><div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border bg-muted/40">{school.logo_url ? <img src={school.logo_url} alt={school.school_name + " logo"} loading="lazy" className="size-full object-contain p-1.5" /> : <SchoolIcon className="size-6 text-blue-600 dark:text-blue-300" />}</div><div className="min-w-0"><h4 className="truncate font-semibold">{school.school_name}</h4>{school.address ? <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-muted-foreground"><MapPin className="size-3.5 shrink-0 text-blue-600" />{school.address}</p> : <p className="mt-1 text-xs text-muted-foreground">Location not provided</p>}{school.description && <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{school.description}</p>}</div></div><div className="flex shrink-0 items-center gap-4 pl-[4.5rem] sm:pl-0">{school.phone && <a href={"tel:" + school.phone} className="text-xs font-medium text-muted-foreground hover:text-blue-600">{school.phone}</a>}<span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400">Listed on EduNex <ArrowUpRight className="size-3.5" /></span></div></article>)}
            </div></div>}
            {directoryTotal > directoryPageSize && <nav aria-label="School directory pages" className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5"><p className="text-sm text-muted-foreground">Page {directoryPage + 1} of {directoryPageCount} · Showing {directoryPage * directoryPageSize + 1}–{Math.min((directoryPage + 1) * directoryPageSize, directoryTotal)} of {directoryTotal}</p><div className="flex items-center gap-2"><button type="button" disabled={directoryPage === 0 || loading} onClick={() => setDirectoryPage((page) => Math.max(0, page - 1))} className="rounded-lg border px-4 py-2 text-sm font-medium transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">Previous</button><button type="button" disabled={directoryPage + 1 >= directoryPageCount || loading} onClick={() => setDirectoryPage((page) => Math.min(directoryPageCount - 1, page + 1))} className="rounded-lg border px-4 py-2 text-sm font-medium transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50">Next</button></div></nav>}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16 sm:px-8"><div className="overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-10 text-center text-white sm:px-10 sm:py-12"><p className="text-xs font-bold tracking-[0.18em] text-blue-100">FOR SCHOOL LEADERS</p><h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Is your school ready to join EduNex?</h2><p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-blue-100">Bring your school community and everyday operations into one connected digital workspace.</p><Link to="/signup" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50">Get started <ArrowUpRight className="size-4" /></Link></div></section>

      <footer className="border-t"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted-foreground sm:px-8"><Link to="/" className="flex items-center gap-2 font-semibold text-foreground"><span className="grid size-7 place-items-center rounded-md bg-blue-600 text-white"><GraduationCap className="size-4" /></span>EduNex</Link><span>© {new Date().getFullYear()} EduNex. All rights reserved.</span><div className="flex gap-4"><Link to="/" className="hover:text-foreground">Home</Link><Link to="/login" className="hover:text-foreground">Login</Link></div></div></footer>
    </main>
  );
}
function PortalComingSoon({ title, description }: { title: string; description: string }) {
  return <main className="grid min-h-screen place-items-center bg-muted/30 p-6">
    <section className="w-full max-w-lg rounded-xl border bg-background p-8 text-center">
      <p className="text-sm font-semibold tracking-wide text-primary">EDUNEX</p>
      <h1 className="mt-3 text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
      <p className="mt-5 text-xs text-muted-foreground">This portal is planned and is not available yet.</p>
      <Link to="/" className="mt-6 inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm">Back to website</Link>
    </section>
  </main>;
}

function NotFoundPage() {
  return <main className="grid min-h-screen place-items-center bg-muted/30 px-4 py-12"><section className="w-full max-w-lg rounded-xl border bg-background p-8 text-center shadow-sm"><p className="text-sm font-semibold tracking-wide text-primary">EDUNEX</p><p className="mt-5 text-6xl font-bold tracking-tight text-primary">404</p><h1 className="mt-3 text-2xl font-semibold">Page not found</h1><p className="mt-2 text-sm text-muted-foreground">The page you are looking for does not exist or may have moved.</p><div className="mt-6 flex flex-wrap justify-center gap-2"><Link to="/" className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">Go home</Link><Link to="/app" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">Open workspace</Link></div></section></main>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/schools" element={<SchoolDirectory />} />
      <Route path="/faq" element={<FaqPage />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="signup" />} />
      <Route path="/forgot-password" element={<PasswordRecoveryPage mode="request" />} />
      <Route path="/reset-password" element={<PasswordRecoveryPage mode="update" />} />
      <Route path="/auth/callback" element={<Navigate to="/app" replace />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      <Route path="/apply/:schoolSlug/:type?" element={<PublicApplicationPage />} />
      <Route path="/application-status/:schoolSlug" element={<PublicApplicationStatusPage />} />
      <Route path="/alumni/:schoolSlug" element={<PublicAlumniHubPage />} />
      <Route path="/school" element={<PortalComingSoon title="Parent & Student Portal" description="A dedicated portal for parents and students to access school information." />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/admin" element={<PlatformBillingPage />} />
        <Route path="/admin/sms" element={<SmsRechargeAdminPage />} />
        <Route path="/app" element={<DashboardPage />} />
        <Route path="/development" element={<DevelopmentPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/app/onboarding" element={<SchoolOnboardingPage />} />
        <Route path="/app/staff" element={<Navigate to="/app?module=teaching-self-care&page=employee-directory" replace />} />
        <Route path="/app/students" element={<Navigate to="/app?module=students&page=records" replace />} />
        <Route path="/app/students/:studentId" element={<DashboardPage />} />
      </Route>
      <Route path="/onboarding" element={<Navigate to="/app/onboarding" replace />} />
      <Route path="/staff" element={<Navigate to="/app/staff" replace />} />
      <Route path="/students" element={<Navigate to="/app/students" replace />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ConfirmDialogProvider>
          <AppErrorBoundary><AppRoutes /></AppErrorBoundary>
        </ConfirmDialogProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
