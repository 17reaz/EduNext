import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownToLine, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { supabase } from "@/lib/supabase/client";

type AuditRow = { id: string; source: string; action: string; entity: string; actor: string; created_at: string; summary: string; searchable: string };

function toSummary(row: Record<string, unknown>, source: string) {
  if (source === "workspace") return [row.module_key, row.page_key, row.operation].filter(Boolean).join(" · ");
  const metadata = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
  const oldData = (metadata.old && typeof metadata.old === "object" ? metadata.old : {}) as Record<string, unknown>;
  const newData = (metadata.new && typeof metadata.new === "object" ? metadata.new : {}) as Record<string, unknown>;
  const changed = [...new Set([...Object.keys(oldData), ...Object.keys(newData)])].filter((key) => !["id", "school_id", "created_at", "updated_at", "created_by", "updated_by"].includes(key) && JSON.stringify(oldData[key]) !== JSON.stringify(newData[key]));
  return changed.length ? "Changed: " + changed.slice(0, 8).join(", ") : String(row.entity_type ?? "System event");
}

export default function AuditTrailPage({ schoolId }: { schoolId: string }) {
  const access = useSchoolPermissions(schoolId);
  const canView = access.can("acl-system.audit_trail.view" as never);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!schoolId || access.loading || !canView) { setLoading(false); return; }
    setLoading(true); setError("");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- platform and operations are dynamic exposed schemas.
    const db = supabase as any;
    const [platformResult, workspaceResult] = await Promise.all([
      db.schema("platform").from("audit_logs").select("id,action,entity_type,actor_id,metadata,created_at").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(500),
      db.schema("operations").from("module_workspace_events").select("id,module_key,page_key,operation,actor_id,created_at").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(500),
    ]);
    if (platformResult.error || workspaceResult.error) {
      const failures = [platformResult.error, workspaceResult.error].filter(Boolean).map((failure: { message: string }) => failure.message);
      setError("Audit trail is incomplete because one or more event sources failed to load: " + failures.join("; "));
      setRows([]);
      setLoading(false);
      return;
    }
    const platformRows: AuditRow[] = (platformResult.data ?? []).map((row: Record<string, unknown>) => {
      const summary = toSummary(row, "platform");
      return { id: "platform-" + String(row.id), source: "System", action: String(row.action ?? "event"), entity: String(row.entity_type ?? "System"), actor: row.actor_id ? "Authenticated user" : "System", created_at: String(row.created_at ?? ""), summary, searchable: JSON.stringify(row).toLowerCase() };
    });
    const workspaceRows: AuditRow[] = (workspaceResult.data ?? []).map((row: Record<string, unknown>) => {
      const summary = toSummary(row, "workspace");
      return { id: "workspace-" + String(row.id), source: "Workspace", action: String(row.operation ?? "event"), entity: String(row.module_key ?? "Module") + " / " + String(row.page_key ?? ""), actor: row.actor_id ? "Authenticated user" : "System", created_at: String(row.created_at ?? ""), summary, searchable: JSON.stringify(row).toLowerCase() };
    });
    setRows([...platformRows, ...workspaceRows].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    setLoading(false);
  }, [schoolId, access.loading, canView]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => !term || row.searchable.includes(term) || row.entity.toLowerCase().includes(term));
  }, [rows, search]);

  function exportCsv() {
    const quote = (value: string) => '"' + value.replaceAll('"', '""') + '"';
    const csv = ["Timestamp,Source,Action,Entity,Actor,Summary", ...filtered.map((row) => [row.created_at, row.source, row.action, row.entity, row.actor, row.summary].map(quote).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "edunex-audit-trail.csv"; anchor.click(); URL.revokeObjectURL(url);
  }

  if (access.loading || loading) return <p className="p-8 text-sm text-muted-foreground">Loading audit history...</p>;
  if (!canView) return <div className="rounded-lg border p-8 text-center"><ShieldCheck className="mx-auto size-8" /><h2 className="mt-3 font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">You do not have permission to inspect audit history.</p></div>;

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">ACL & System / Security</p><h2 className="mt-1 text-2xl font-semibold">Audit trail</h2><p className="mt-1 text-sm text-muted-foreground">Immutable system and workspace events for this school.</p></div><div className="flex gap-2"><button type="button" onClick={exportCsv} disabled={!filtered.length} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm disabled:opacity-50"><ArrowDownToLine className="size-4" />Export CSV</button><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><RefreshCw className="size-4" />Refresh</button></div></header>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <section className="grid gap-3 sm:grid-cols-3"><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Events loaded</p><p className="mt-2 text-2xl font-semibold tabular-nums">{rows.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">System events</p><p className="mt-2 text-2xl font-semibold tabular-nums">{rows.filter((row) => row.source === "System").length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Workspace events</p><p className="mt-2 text-2xl font-semibold tabular-nums">{rows.filter((row) => row.source === "Workspace").length}</p></article></section>
    <div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search actions, modules or records..." className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" /></div>
    <section className="overflow-hidden rounded-lg border bg-card"><div className="divide-y">{filtered.map((row) => <article key={row.id} className="grid gap-2 p-4 sm:grid-cols-[150px_1fr]"><div><p className="text-xs font-medium">{new Date(row.created_at).toLocaleString()}</p><p className="mt-1 text-[11px] text-muted-foreground">{row.source} · {row.actor}</p></div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-md border px-2 py-0.5 text-[11px] font-medium uppercase">{row.action}</span><span className="text-sm font-medium">{row.entity}</span></div><p className="mt-1 break-words text-xs text-muted-foreground">{row.summary}</p></div></article>)}{filtered.length===0&&<p className="p-10 text-center text-sm text-muted-foreground">No audit events match this search.</p>}</div></section>
    <p className="text-xs text-muted-foreground">Audit records are read-only. User identifiers and internal database IDs are not displayed.</p>
  </div>;
}
