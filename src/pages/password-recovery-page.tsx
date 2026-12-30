import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase/client";

const AUTH_REDIRECT = `${window.location.origin}/reset-password`;

function hasPasswordSymbol(value: string) {
  const symbols = "!@#$%^&*()_+-=[]{};':\"\\|<>?,./`~";
  return Array.from(value).some((character) => symbols.includes(character));
}

export default function PasswordRecoveryPage({ mode }: { mode: "request" | "update" }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (mode !== "update") return;
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (active && event === "PASSWORD_RECOVERY" && session) setRecoveryReady(true);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session && window.location.hash.includes("type=recovery")) setRecoveryReady(true);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [mode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (mode === "request") {
        const normalizedEmail = email.trim().toLowerCase();
        const { error: requestError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, { redirectTo: AUTH_REDIRECT });
        if (requestError) throw requestError;
        setMessage("If an account exists for this address, a password reset link has been sent. Check your inbox and spam folder.");
      } else {
        if (!recoveryReady) throw new Error("Open the latest password reset link from your email before setting a new password.");
        if (password.length < 12 || password.length > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !hasPasswordSymbol(password)) throw new Error("Password must be 12–72 characters and include lowercase, uppercase, a number, and a symbol.");
        if (password !== confirmation) throw new Error("Passwords do not match.");
        const { error: updateError } = await supabase.auth.updateUser({ password });
        if (updateError) throw updateError;
        await supabase.auth.signOut();
        setMessage("Your password has been updated. You can now sign in with your new password.");
        setRecoveryReady(false);
        setPassword(""); setConfirmation("");
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to complete this request."); }
    finally { setBusy(false); }
  }

  return <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
    <section className="w-full max-w-md rounded-xl border bg-background p-7 shadow-sm">
      <p className="text-center text-sm font-semibold tracking-wide text-primary">EDUNEX</p>
      <h1 className="mt-3 text-center text-2xl font-semibold">{mode === "request" ? "Reset your password" : "Choose a new password"}</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">{mode === "request" ? "We’ll email you a secure link to reset your password." : "Use a strong password you have not used before."}</p>
      {mode === "update" && !recoveryReady && !message ? <p role="status" className="mt-5 rounded-md bg-muted p-3 text-sm">Waiting for a valid password recovery link. Open the latest email link to continue.</p> : null}
      <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-4">
        {mode === "request" ? <label className="block space-y-1.5 text-sm font-medium">Email address
          <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" placeholder="you@example.com" />
        </label> : <>
          <label className="block space-y-1.5 text-sm font-medium">New password
            <input required minLength={12} maxLength={72} disabled={!recoveryReady} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">Confirm new password
            <input required minLength={12} maxLength={72} disabled={!recoveryReady} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" />
          </label>
        </>}
        {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {message && <p role="status" className="rounded-md bg-muted p-3 text-sm">{message}</p>}
        <button type="submit" disabled={busy || (mode === "update" && !recoveryReady)} className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{busy ? "Please wait..." : mode === "request" ? "Send reset link" : "Update password"}</button>
      </form>
      <p className="mt-6 text-center text-sm"><Link to="/login" className="font-medium text-primary hover:underline">Back to sign in</Link></p>
    </section>
  </main>;
}
