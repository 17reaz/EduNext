import { useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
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

  useEffect(() => {
    async function fetchSchools() {
      const { data, error: queryError } = await supabase
        .from("school_directory")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false });
      if (queryError) setError(queryError.message);
      else setSchools(data ?? []);
      setLoading(false);
    }
    void fetchSchools();
  }, []);

  return (
    <main className="mx-auto min-h-screen max-w-6xl p-6">
      <header className="flex items-center justify-between border-b pb-5">
        <Link to="/" className="text-xl font-bold">EduNex</Link>
        <Link to="/app" className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground">Open ERP</Link>
      </header>
      <div className="py-10">
        <h1 className="text-3xl font-bold tracking-tight">EduNex schools</h1>
        <p className="mt-2 text-muted-foreground">Explore schools using the EduNex platform.</p>
        {loading ? <p className="mt-8 text-sm text-muted-foreground">Loading schools...</p>
          : error ? <p role="alert" className="mt-8 text-sm text-destructive">Unable to load schools: {error}</p>
          : schools.length === 0 ? <p className="mt-8 rounded-lg border p-8 text-center text-sm text-muted-foreground">No published schools yet.</p>
          : <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {schools.map((school) => <article key={school.id} className="rounded-xl border bg-card p-5">
              {school.logo_url && <img src={school.logo_url} alt={school.school_name} className="mb-4 size-14 object-contain" />}
              <h2 className="font-semibold">{school.school_name}</h2>
              {school.address && <p className="mt-1 text-sm text-muted-foreground">{school.address}</p>}
              {school.phone && <p className="mt-2 text-sm">{school.phone}</p>}
              {school.description && <p className="mt-3 text-sm text-muted-foreground">{school.description}</p>}
            </article>)}
          </div>}
      </div>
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
