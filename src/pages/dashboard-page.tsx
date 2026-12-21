import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

  return (
    <main className="min-h-screen bg-muted/30">
      <header className="flex items-center justify-between border-b bg-background px-6 py-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-primary">EDUNEX</p>
          <h1 className="text-lg font-semibold">Dashboard</h1>
        </div>
        <button onClick={handleLogout} disabled={busy} className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60">
          {busy ? "Signing out..." : "Logout"}
        </button>
      </header>
      <section className="mx-auto max-w-5xl px-6 py-10">
        <div className="rounded-xl border bg-background p-6">
          <h2 className="text-xl font-semibold">Welcome to EduNex</h2>
          <p className="mt-2 text-sm text-muted-foreground">You are signed in with {user?.email}.</p>
          <p className="mt-5 text-sm text-muted-foreground">Your school workspace will appear here after school onboarding is connected.</p>
          {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        </div>
      </section>
    </main>
  );
}
