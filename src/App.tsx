import { useEffect, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { supabase } from "@/lib/supabase/client";
import { AuthProvider, useAuth } from "@/contexts/auth-context";
import ProtectedRoute from "@/components/auth/protected-route";
import AuthPage from "@/pages/auth-page";
import DashboardPage from "@/pages/dashboard-page";
import SchoolOnboardingPage from "@/pages/school-onboarding-page";
import StaffPage from "@/pages/staff-page";
import StudentsPage from "@/pages/students-page";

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
  const { user } = useAuth();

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
    fetchSchools();
  }, []);

  if (loading) return <main className="p-6">Loading schools...</main>;
  if (error) return <main className="p-6 text-destructive">Error: {error}</main>;

  return (
    <main className="p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">EduNex Schools</h1>
        <nav className="flex items-center gap-3 text-sm">
          {user ? (
            <Link className="rounded-md bg-primary px-4 py-2 text-primary-foreground" to="/dashboard">Dashboard</Link>
          ) : (
            <>
              <Link className="rounded-md border px-4 py-2" to="/login">Login</Link>
              <Link className="rounded-md bg-primary px-4 py-2 text-primary-foreground" to="/signup">Get started</Link>
            </>
          )}
        </nav>
      </header>
      {schools.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">No published schools yet.</p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {schools.map((school) => (
            <article key={school.id} className="rounded-xl border p-4">
              {school.logo_url && <img src={school.logo_url} alt={school.school_name} className="mb-3 h-16 w-16 object-contain" />}
              <h2 className="font-semibold">{school.school_name}</h2>
              {school.address && <p className="text-sm text-muted-foreground">{school.address}</p>}
              {school.phone && <p className="text-sm">{school.phone}</p>}
              {school.description && <p className="mt-2 text-sm">{school.description}</p>}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<SchoolDirectory />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/signup" element={<AuthPage mode="signup" />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<SchoolOnboardingPage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/staff" element={<StaffPage />} />
        <Route path="/students" element={<StudentsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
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
