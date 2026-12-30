import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase/client";
import { useAuth } from "@/contexts/auth-context";

const AUTH_REDIRECT = `${window.location.origin}/auth/callback`;

function hasControlCharacters(value: string) {
  return Array.from(value).some((character) => character.charCodeAt(0) <= 0x1f);
}

function hasPasswordSymbol(value: string) {
  const symbols = "!@#$%^&*()_+-=[]{};':\"\\|<>?,./`~";
  return Array.from(value).some((character) => symbols.includes(character));
}

export default function AuthPage({ mode }: { mode: "login" | "signup" }) {
  const isSignup = mode === "signup";
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = location.state as { from?: { pathname?: string }; authError?: string } | null;
  const requestedDestination = routeState?.from?.pathname;
  const destination = (() => {
    if (typeof requestedDestination !== "string" || !requestedDestination.startsWith("/") ||
      requestedDestination.startsWith("//") || requestedDestination.includes("\\") ||
      hasControlCharacters(requestedDestination)) return "/app";
    try {
      const target = new URL(requestedDestination, window.location.origin);
      if (target.origin !== window.location.origin ||
        (target.pathname !== "/app" && !target.pathname.startsWith("/app/"))) return "/app";
      return target.pathname + target.search + target.hash;
    } catch {
      return "/app";
    }
  })();
  const routeAuthError = routeState?.authError ?? "";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  if (user) return <Navigate to="/app" replace />;

  async function resendConfirmation() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) { setError("Enter your email address first."); return; }
    setResending(true); setError(""); setMessage("");
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: { emailRedirectTo: AUTH_REDIRECT },
      });
      if (resendError) throw resendError;
      setMessage("If this address has an unconfirmed account, a new verification email has been sent. Check your inbox and spam folder.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to resend the verification email.");
    } finally { setResending(false); }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      if (isSignup) {
        const normalizedFullName = fullName.trim();
        if (!normalizedFullName || normalizedFullName.length > 120) throw new Error("Full name must contain 1 to 120 characters.");
        if (password.length < 12 || password.length > 72 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password) || !hasPasswordSymbol(password)) {
          throw new Error("Password must be 12–72 characters and include lowercase, uppercase, a number, and a symbol.");
        }
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(), password,
          options: { data: { full_name: normalizedFullName }, emailRedirectTo: AUTH_REDIRECT },
        });
        if (authError) throw authError;
        if (data.session) navigate("/app", { replace: true });
        else setMessage("Account created. Check your inbox and spam folder to verify your email before signing in.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (authError) throw authError;
        navigate(destination, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-10">
      <section className="w-full max-w-md rounded-xl border bg-background p-7 shadow-sm">
        <div className="mb-7 text-center">
          <p className="text-sm font-semibold tracking-wide text-primary">EDUNEX</p>
          <h1 className="mt-2 text-2xl font-semibold">{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{isSignup ? "Start managing your school with EduNex." : "Sign in to continue to your workspace."}</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && <label className="block space-y-1.5 text-sm font-medium">Full name
            <input required maxLength={120} value={fullName} onChange={(event) => setFullName(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-ring" placeholder="Your full name" />
          </label>}
          <label className="block space-y-1.5 text-sm font-medium">Email
            <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-ring" placeholder="you@example.com" />
          </label>
          <label className="block space-y-1.5 text-sm font-medium">Password
            <input required minLength={12} maxLength={72} type="password" autoComplete={isSignup ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal outline-none focus:ring-2 focus:ring-ring" placeholder="12+ chars with upper, lower, number & symbol" />
          </label>
          {(error || routeAuthError) && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error || routeAuthError}</p>}
          {message && <p role="status" className="rounded-md bg-muted p-3 text-sm">{message}</p>}
          <button disabled={busy} type="submit" className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60">{busy ? "Please wait..." : isSignup ? "Create account" : "Sign in"}</button>
        </form>
        {!isSignup && <div className="mt-4 text-center text-sm"><Link to="/forgot-password" className="font-medium text-primary hover:underline">Forgot your password?</Link></div>}
        {isSignup && message && <button type="button" disabled={resending} onClick={() => void resendConfirmation()} className="mt-4 w-full rounded-md border px-4 py-2.5 text-sm font-medium disabled:opacity-60">{resending ? "Sending..." : "Resend verification email"}</button>}
        <p className="mt-6 text-center text-sm text-muted-foreground">{isSignup ? "Already have an account?" : "Don't have an account?"}{" "}
          <Link className="font-medium text-primary underline-offset-4 hover:underline" to={isSignup ? "/login" : "/signup"}>{isSignup ? "Sign in" : "Sign up"}</Link>
        </p>
        <p className="mt-4 text-center text-xs"><Link to="/" className="text-muted-foreground hover:underline">Back to school directory</Link></p>
      </section>
    </main>
  );
}
