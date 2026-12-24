import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { ArrowUpRight, Building2, GraduationCap, Globe2, MapPin, Phone, School as SchoolIcon, Search, Sparkles, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { AuthProvider } from "@/contexts/auth-context";
import ProtectedRoute from "@/components/auth/protected-route";
import AuthPage from "@/pages/auth-page";
import DashboardPage from "@/pages/dashboard-page";
import SchoolOnboardingPage from "@/pages/school-onboarding-page";
import StaffPage from "@/pages/staff-page";
import LandingPage from "@/pages/landing-page";
import PlatformBillingPage from "@/features/billing/pages/platform-billing-page";
import SmsRechargeAdminPage from "@/features/sms/pages/sms-recharge-admin-page";
import AcceptInvitationPage from "@/pages/accept-invitation-page";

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
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    async function fetchSchools() {
      try {
        const { data, error: queryError } = await supabase
          .from("school_directory")
          .select("*")
          .eq("is_published", true)
          .order("created_at", { ascending: false });
        if (queryError) throw queryError;
        setSchools(data ?? []);
        setError(null);
      } catch (fetchError) {
        setError(fetchError instanceof Error ? fetchError.message : "Something went wrong while loading schools.");
      } finally {
        setLoading(false);
      }
    }
    void fetchSchools();
  }, [retryCount]);

  const filteredSchools = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return schools;
    return schools.filter((school) =>
      [school.school_name, school.slug, school.address, school.description]
        .some((value) => value?.toLowerCase().includes(query)),
    );
  }, [schools, searchQuery]);

  function retryLoading() {
    setLoading(true);
    setError(null);
    setRetryCount((count) => count + 1);
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-950 dark:bg-background dark:text-foreground">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-border dark:bg-background/85">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="group flex items-center gap-3" aria-label="EduNex home">
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/20">
              <GraduationCap className="size-6" strokeWidth={2.2} />
            </span>
            <span>
              <span className="block text-lg font-bold tracking-tight">EduNex</span>
              <span className="block text-[10px] font-semibold tracking-[0.2em] text-muted-foreground">SCHOOL NETWORK</span>
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link to="/" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground sm:inline-flex">Home</Link>
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground">Sign in</Link>
            <Link to="/app" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90">
              Open ERP <ArrowUpRight className="size-4" />
            </Link>
          </nav>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.38),transparent_48%),radial-gradient(ellipse_at_bottom_left,rgba(14,165,233,0.2),transparent_45%)]" />
        <div className="absolute -right-24 top-10 -z-10 size-80 rounded-full border border-white/10" />
        <div className="absolute -right-10 top-24 -z-10 size-52 rounded-full border border-white/10" />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-sky-200">
              <Sparkles className="size-3.5" /> THE EDUNEX NETWORK
            </span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Find your school.
              <span className="mt-2 block bg-gradient-to-r from-sky-300 to-indigo-300 bg-clip-text text-transparent">Discover what’s next.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
              Explore schools on EduNex and discover a connected place for learning, school operations, and better education experiences.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-slate-300">
              <span className="inline-flex items-center gap-2"><Building2 className="size-4 text-sky-300" /> School directory</span>
              <span className="inline-flex items-center gap-2"><Globe2 className="size-4 text-sky-300" /> Public school profiles</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-5 shadow-2xl shadow-black/20 backdrop-blur-xl sm:p-6">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-sky-300/15 text-sky-200"><Search className="size-5" /></span>
              <div>
                <h2 className="font-semibold">Explore the directory</h2>
                <p className="mt-0.5 text-sm text-slate-300">Search by school name or location.</p>
              </div>
            </div>
            <label htmlFor="school-directory-search" className="sr-only">Search schools</label>
            <div className="mt-5 flex items-center gap-2 rounded-xl border border-white/15 bg-white px-3 py-1.5 text-slate-900 shadow-lg shadow-black/10 focus-within:ring-2 focus-within:ring-sky-300">
              <Search className="ml-1 size-5 shrink-0 text-slate-400" />
              <input
                id="school-directory-search"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Try a school name or area..."
                className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery("")} className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Clear search">
                  <X className="size-4" />
                </button>
              )}
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-slate-300">
              <span>{loading ? "Loading directory..." : filteredSchools.length + (filteredSchools.length === 1 ? " school found" : " schools found")}</span>
              <span className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-emerald-400" /> Public listings</span>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-primary">BROWSE DIRECTORY</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Schools on EduNex</h2>
            <p className="mt-2 text-sm text-muted-foreground">A growing network of schools building a better learning experience.</p>
          </div>
          {!loading && !error && schools.length > 0 && (
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 shadow-sm dark:border-border dark:bg-card dark:text-muted-foreground">
              <Building2 className="size-4 text-primary" /> {schools.length} listed {schools.length === 1 ? "school" : "schools"}
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-border dark:bg-card">
                <div className="flex items-center gap-3">
                  <div className="size-14 animate-pulse rounded-xl bg-slate-100 dark:bg-muted" />
                  <div className="flex-1 space-y-2"><div className="h-3 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-muted" /><div className="h-2.5 w-1/3 animate-pulse rounded bg-slate-100 dark:bg-muted" /></div>
                </div>
                <div className="mt-6 h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-muted" />
                <div className="mt-3 h-3 w-4/5 animate-pulse rounded bg-slate-100 dark:bg-muted" />
                <div className="mt-7 h-9 w-28 animate-pulse rounded-lg bg-slate-100 dark:bg-muted" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center dark:border-red-900/50 dark:bg-red-950/20">
            <p className="font-semibold text-red-800 dark:text-red-300">We couldn’t load the school directory.</p>
            <p className="mt-2 text-sm text-red-700/80 dark:text-red-300/80">{error}</p>
            <button type="button" onClick={retryLoading} className="mt-5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200">Try again</button>
          </div>
        ) : schools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-border dark:bg-card">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><SchoolIcon className="size-7" /></span>
            <h3 className="mt-5 text-lg font-semibold">The directory is just getting started</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">There are no public school profiles yet. Please check back soon as more schools join EduNex.</p>
          </div>
        ) : filteredSchools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-border dark:bg-card">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground"><Search className="size-6" /></span>
            <h3 className="mt-5 text-lg font-semibold">No schools match “{searchQuery}”</h3>
            <p className="mt-2 text-sm text-muted-foreground">Try another school name, area, or keyword.</p>
            <button type="button" onClick={() => setSearchQuery("")} className="mt-4 text-sm font-semibold text-primary hover:underline">Clear search</button>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredSchools.map((school) => (
              <article key={school.id} className="group flex min-h-[250px] flex-col rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl hover:shadow-slate-200/60 dark:border-border dark:bg-card dark:hover:shadow-black/20">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50 dark:border-border dark:bg-muted">
                    {school.logo_url ? (
                      <img src={school.logo_url} alt={school.school_name + " logo"} loading="lazy" className="size-full object-contain p-1.5" />
                    ) : (
                      <SchoolIcon className="size-7 text-primary/80" strokeWidth={1.7} />
                    )}
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">Public profile</span>
                </div>
                <div className="mt-5 flex-1">
                  <h3 className="text-lg font-bold leading-snug tracking-tight text-slate-900 transition group-hover:text-primary dark:text-foreground">{school.school_name}</h3>
                  {school.address ? (
                    <p className="mt-2 flex items-start gap-2 text-sm leading-5 text-slate-500 dark:text-muted-foreground">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-primary/70" /> <span>{school.address}</span>
                    </p>
                  ) : (
                    <p className="mt-2 text-sm text-slate-400 dark:text-muted-foreground">Location not provided</p>
                  )}
                  {school.description && <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600 dark:text-muted-foreground">{school.description}</p>}
                </div>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-border">
                  {school.phone ? (
                    <a href={"tel:" + school.phone} className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-primary dark:text-muted-foreground">
                      <Phone className="size-4 shrink-0 text-primary/70" /><span className="truncate">{school.phone}</span>
                    </a>
                  ) : <span className="text-xs text-muted-foreground">Contact details unavailable</span>}
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">EduNex <ArrowUpRight className="size-3.5" /></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="border-t border-slate-200 bg-white dark:border-border dark:bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-7 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} EduNex. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <Link to="/" className="transition hover:text-foreground">Home</Link>
            <Link to="/login" className="transition hover:text-foreground">School login</Link>
          </div>
        </div>
      </footer>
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

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/schools" element={<SchoolDirectory />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="signup" />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      <Route path="/school" element={<PortalComingSoon title="Parent & Student Portal" description="A dedicated portal for parents and students to access school information." />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/admin" element={<PlatformBillingPage />} />
        <Route path="/admin/sms" element={<SmsRechargeAdminPage />} />
        <Route path="/app" element={<DashboardPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/app/onboarding" element={<SchoolOnboardingPage />} />
        <Route path="/app/staff" element={<StaffPage />} />
        <Route path="/app/students" element={<Navigate to="/app?module=students&page=records" replace />} />
        <Route path="/app/students/:studentId" element={<DashboardPage />} />
      </Route>
      <Route path="/onboarding" element={<Navigate to="/app/onboarding" replace />} />
      <Route path="/staff" element={<Navigate to="/app/staff" replace />} />
      <Route path="/students" element={<Navigate to="/app/students" replace />} />
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
