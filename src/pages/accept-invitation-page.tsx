import { useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { supabase } from "@/lib/supabase/client";

type InvitationRpcResult = { data: unknown; error: { message: string } | null };
const invitationRpc = supabase.rpc as unknown as (functionName: string) => Promise<InvitationRpcResult>;
const readInvitationRow = (value: unknown): Record<string, unknown> | null => {
  const row = Array.isArray(value) ? value[0] : value;
  return row !== null && typeof row === "object" ? row as Record<string, unknown> : null;
};
const readInvitationStatus = (value: unknown): string => {
  if (typeof value === "string") return value;
  const row = readInvitationRow(value);
  return typeof row?.status === "string" ? row.status : "not_found";
};

export default function AcceptInvitationPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [invitationLoading, setInvitationLoading] = useState(true);
  const [invitationStatus, setInvitationStatus] = useState("checking");
  const [schoolName, setSchoolName] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (loading) return;
    if (!user) {
      setInvitationStatus("not_found");
      setInvitationLoading(false);
      return;
    }
    void (async () => {
      try {
        const { data, error: statusError } = await invitationRpc("get_my_school_invitation_status");
        if (statusError) throw statusError;
        if (!active) return;
        const status = readInvitationRow(data);
        setInvitationStatus(readInvitationStatus(data));
        setSchoolName(typeof status?.school_name === "string" ? status.school_name : "");
      } catch (statusError: unknown) {
        if (!active) return;
        setInvitationStatus("error");
        setError(statusError instanceof Error ? statusError.message : "Unable to verify this invitation.");
      } finally {
        if (active) setInvitationLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user, loading]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password.length < 12) { setError("Password must contain at least 12 characters."); return; }
    if (!["pending", "accepted"].includes(invitationStatus)) { setError("This invitation is no longer valid. Ask your school administrator to send a new invitation."); return; }
    if (password !== confirmation) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const { data: acceptedData, error: acceptError } = await invitationRpc("accept_my_school_invitation");
      if (acceptError) throw acceptError;
      const acceptedStatus = readInvitationStatus(acceptedData);
      if (acceptedStatus !== "accepted") {
        setInvitationStatus(acceptedStatus);
        throw new Error("This invitation has expired or was revoked. Ask your school administrator to send a new invitation.");
      }
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      navigate("/app", { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to accept this invitation.");
    } finally {
      setBusy(false);
    }
  }

  if (loading || invitationLoading) return <main className="grid min-h-screen place-items-center text-sm text-muted-foreground">Verifying invitation...</main>;

  return <main className="grid min-h-screen place-items-center bg-muted/30 p-4">
    <section className="w-full max-w-md rounded-xl border bg-background p-7">
      <p className="text-center text-sm font-semibold tracking-wide text-primary">EDUNEX</p>
      <h1 className="mt-3 text-center text-2xl font-semibold">Accept school invitation</h1>
      {!user ? <div className="mt-5 space-y-3">
        <p className="text-sm text-muted-foreground">Invitation session not found. Open the latest invitation email link again.</p>
        <a href="/login" className="block rounded-md bg-primary px-4 py-2.5 text-center text-sm text-primary-foreground">Go to sign in</a>
      </div> : !["pending", "accepted"].includes(invitationStatus) ? <div className="mt-5 space-y-3">
        <p className="text-sm text-muted-foreground">{invitationStatus === "expired" ? "This invitation has expired." : invitationStatus === "revoked" ? "This invitation was revoked by the school." : "No valid invitation was found for this account."} Ask your school administrator to send a new invitation.</p>
        {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <a href="/login" className="block rounded-md border px-4 py-2.5 text-center text-sm">Go to sign in</a>
      </div> : <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-4">
        <p className="text-sm text-muted-foreground">Welcome{user.email ? ", " + user.email : ""}. {schoolName ? "Your school: " + schoolName + ". " : ""}Set a password to finish joining your school.</p>
        <label className="block space-y-1.5 text-sm">New password
          <input required minLength={12} maxLength={72} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5" />
        </label>
        <label className="block space-y-1.5 text-sm">Confirm password
          <input required minLength={12} maxLength={72} type="password" autoComplete="new-password" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5" />
        </label>
        {error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        <button disabled={busy} className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{busy ? "Saving..." : "Set password & continue"}</button>
      </form>}
    </section>
  </main>;
}