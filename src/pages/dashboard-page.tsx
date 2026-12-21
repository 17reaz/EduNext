import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase/client";

interface SchoolMembership {
  school_id: string;
  school_name: string;
  slug: string;
  school_status: string;
  role_name: string | null;
}

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [schools, setSchools] = useState<SchoolMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadSchools() {
      const { data, error: queryError } = await supabase.rpc("get_my_schools");
      if (!active) return;
      if (queryError) {
        setError(queryError.message);
      } else {
        const memberships = (data ?? []) as SchoolMembership[];
        setSchools(memberships);
        if (memberships.length === 0) navigate("/onboarding", { replace: true });
      }
      setLoading(false);
    }
    loadSchools();
    return () => { active = false; };
  }, [navigate]);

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

  if (loading) return <main className="grid min-h-screen place-items-center text-sm text-muted-foreground">Loading your school workspace...</main>;
  if (schools.length === 0 && !error) return <main className="p-6 text-sm text-muted-foreground">Redirecting to school setup...</main>;

  return (
    <main className="min-h-screen bg-muted/30">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-6 py-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-primary">EDUNEX</p>
          <h1 className="text-lg font-semibold">School Dashboard</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/onboarding" className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted">Register another school</Link>
          <button onClick={handleLogout} disabled={busy} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60">
            {busy ? "Signing out..." : "Logout"}
          </button>
        </div>
      </header>
      <section className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-6">
          <h2 className="text-xl font-semibold">Welcome, {user?.user_metadata?.full_name || user?.email}</h2>
          <p className="mt-1 text-sm text-muted-foreground">Your account's school workspaces.</p>
        </div>
        {error && <p role="alert" className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <div className="grid gap-4 md:grid-cols-2">
          {schools.map((school) => (
            <article key={school.school_id} className="rounded-xl border bg-background p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold">{school.school_name}</h3>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize">{school.school_status}</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">edunex.app/{school.slug}</p>
              <p className="mt-3 text-sm">Role: <span className="font-medium">{school.role_name ?? "Member"}</span></p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
