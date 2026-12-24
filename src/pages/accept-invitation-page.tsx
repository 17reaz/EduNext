import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase/client";

export default function AcceptInvitationPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 8) { setError("Password must contain at least 8 characters."); return; }
    if (password !== confirmation) { setError("Passwords do not match."); return; }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) { setError(updateError.message); return; }
    navigate("/app", { replace: true });
  }

  if (loading) return <main className="grid min-h-screen place-items-center text-sm text-muted-foreground">Verifying invitation...</main>;

  return <main className="grid min-h-screen place-items-center bg-muted/30 p-4">
    <section className="w-full max-w-md rounded-xl border bg-background p-7">
      <p className="text-center text-sm font-semibold tracking-wide text-primary">EDUNEX</p>
      <h1 className="mt-3 text-center text-2xl font-semibold">Accept school invitation</h1>
      {!user ? <div className="mt-5 space-y-3">
        <p className="text-sm text-muted-foreground">Invitation session not found or expired. Open the latest invitation email link again.</p>
        <a href="/login" className="block rounded-md bg-primary px-4 py-2.5 text-center text-sm text-primary-foreground">Go to sign in</a>
      </div> : <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-4">
        <p className="text-sm text-muted-foreground">Welcome{user.email ? ", " + user.email : ""}. Set a password to finish joining your school.</p>
        <label className="block space-y-1.5 text-sm">New password
          <input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5" />
        </label>
        <label className="block space-y-1.5 text-sm">Confirm password
          <input required minLength={8} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5" />
        </label>
        {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <button disabled={busy} className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{busy ? "Saving..." : "Set password & continue"}</button>
      </form>}
    </section>
  </main>;
}