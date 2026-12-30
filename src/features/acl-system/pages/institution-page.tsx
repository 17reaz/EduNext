import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Building2, RefreshCw, Save, ShieldCheck } from "lucide-react";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { supabase } from "@/lib/supabase/client";

type Institution = { id: string; name: string; slug: string; email: string | null; phone: string | null; address: string | null; logo_url: string | null; status: string; created_at: string; updated_at: string };

export default function InstitutionPage({ schoolId }: { schoolId: string }) {
  const access = useSchoolPermissions(schoolId);
  const canView = access.can("acl-system.institutions.view" as never) || access.can("acl-system.institutions.update" as never);
  const canUpdate = access.can("acl-system.institutions.update" as never);
  const [institution, setInstitution] = useState<Institution | null>(null);
  const [draft, setDraft] = useState({ name: "", email: "", phone: "", address: "", logo_url: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setInstitution(null); setDraft({ name: "", email: "", phone: "", address: "", logo_url: "" });
    if (!schoolId || access.loading || !canView) { setLoading(false); return; }
    setLoading(true); setError(""); setNotice("");
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- institution RPC is introduced by the ACL migration.
      const db = supabase as any;
      const { data, error: queryError } = await db.rpc("get_school_institution", { p_school_id: schoolId });
      if (currentRequest !== requestId.current) return;
      if (queryError) setError(queryError.message);
      else {
        const row = ((data ?? []) as unknown as Institution[])[0] ?? null;
        setInstitution(row);
        if (row) setDraft({ name: row.name, email: row.email ?? "", phone: row.phone ?? "", address: row.address ?? "", logo_url: row.logo_url ?? "" });
      }
    } catch (cause) {
      if (currentRequest === requestId.current) setError(cause instanceof Error ? cause.message : "Unable to load institution profile.");
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [schoolId, access.loading, canView]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- institution RPC is introduced by the ACL migration.
    const db = supabase as any;
    const { error: saveError } = await db.rpc("update_school_institution", {
      p_school_id: schoolId, p_name: draft.name.trim(), p_email: draft.email.trim() || null,
      p_phone: draft.phone.trim() || null, p_address: draft.address.trim() || null,
      p_logo_url: draft.logo_url.trim() || null,
    });
    if (saveError) setError(saveError.message);
    else { setNotice("Institution profile updated."); await load(); }
    setSaving(false);
  }

  if (access.loading || loading) return <p className="p-8 text-sm text-muted-foreground">Loading institution profile...</p>;
  if (!canView) return <div className="rounded-lg border p-8 text-center"><ShieldCheck className="mx-auto size-8" /><h2 className="mt-3 font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">You cannot view institution settings.</p></div>;

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">ACL & System / Institution</p><h2 className="mt-1 text-2xl font-semibold">Institution profile</h2><p className="mt-1 text-sm text-muted-foreground">Manage the identity and contact information for the current school only.</p></div><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><RefreshCw className="size-4" />Refresh</button></header>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    {!institution ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Institution profile not found.</p> : <form onSubmit={(event) => void save(event)} className="max-w-3xl space-y-4 rounded-lg border bg-card p-5">
      <div className="flex items-center gap-3 border-b pb-4"><span className="grid size-11 place-items-center rounded-lg bg-muted"><Building2 className="size-5" /></span><div><h3 className="font-semibold">{institution.name}</h3><p className="text-xs text-muted-foreground">Institution status: <span className="capitalize">{institution.status}</span> · URL slug: {institution.slug}</p></div></div>
      <label className="block space-y-1.5 text-sm">Institution name<input required maxLength={160} disabled={!canUpdate} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 disabled:opacity-70" /></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="block space-y-1.5 text-sm">Contact email<input type="email" maxLength={254} disabled={!canUpdate} value={draft.email} onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 disabled:opacity-70" /></label><label className="block space-y-1.5 text-sm">Phone<input maxLength={40} disabled={!canUpdate} value={draft.phone} onChange={(event) => setDraft((current) => ({ ...current, phone: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 disabled:opacity-70" /></label></div>
      <label className="block space-y-1.5 text-sm">Address<textarea rows={3} maxLength={500} disabled={!canUpdate} value={draft.address} onChange={(event) => setDraft((current) => ({ ...current, address: event.target.value }))} className="w-full rounded-md border bg-background px-3 py-2 disabled:opacity-70" /></label>
      <label className="block space-y-1.5 text-sm">Logo URL<input type="url" disabled={!canUpdate} value={draft.logo_url} onChange={(event) => setDraft((current) => ({ ...current, logo_url: event.target.value }))} placeholder="https://..." className="h-10 w-full rounded-md border bg-background px-3 disabled:opacity-70" /></label>
      {canUpdate && <button type="submit" disabled={saving || !draft.name.trim()} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm text-primary-foreground disabled:opacity-60"><Save className="size-4" />{saving ? "Saving..." : "Save institution profile"}</button>}
    </form>}
  </div>;
}
