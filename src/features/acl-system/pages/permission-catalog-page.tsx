import { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, ShieldCheck } from "lucide-react";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { listSchoolPermissionCatalog, type SchoolPermission } from "@/features/staff/staff-api";

export default function PermissionCatalogPage({ schoolId }: { schoolId: string }) {
  const access = useSchoolPermissions(schoolId);
  const canView = access.can("acl-system.permission_catalog.view" as never) || access.can("roles.view" as never) || access.can("roles.manage" as never);
  const [permissions, setPermissions] = useState<SchoolPermission[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!schoolId || access.loading || !canView) { setLoading(false); return; }
    setLoading(true); setError("");
    try { setPermissions(await listSchoolPermissionCatalog(schoolId)); }
    catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Unable to load permission catalog."); }
    finally { setLoading(false); }
  }, [schoolId, access.loading, canView]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return permissions.filter((permission) => !term || [permission.permission_key, permission.description, permission.permission_group].some((value) => value?.toLowerCase().includes(term)));
  }, [permissions, search]);

  const groups = useMemo(() => filtered.reduce<Record<string, SchoolPermission[]>>((result, permission) => {
    (result[permission.permission_group] ??= []).push(permission);
    return result;
  }, {}), [filtered]);

  if (access.loading || loading) return <p className="p-8 text-sm text-muted-foreground">Loading permission catalog...</p>;
  if (!canView) return <div className="rounded-lg border p-8 text-center"><ShieldCheck className="mx-auto size-8" /><h2 className="mt-3 font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">You cannot view the permission catalog.</p></div>;

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">ACL & System / Authorization</p><h2 className="mt-1 text-2xl font-semibold">Permission catalog</h2><p className="mt-1 text-sm text-muted-foreground">Registered permission keys used by navigation, page actions and database policies.</p></div><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><RefreshCw className="size-4" />Refresh</button></header>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    <section className="grid gap-3 sm:grid-cols-3"><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Registered permissions</p><p className="mt-2 text-2xl font-semibold tabular-nums">{permissions.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Permission groups</p><p className="mt-2 text-2xl font-semibold tabular-nums">{new Set(permissions.map((permission) => permission.permission_group)).size}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Filtered results</p><p className="mt-2 text-2xl font-semibold tabular-nums">{filtered.length}</p></article></section>
    <div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search permission key, module or description..." className="h-10 w-full rounded-md border bg-background pl-9 pr-3 text-sm" /></div>
    <div className="space-y-3">{Object.entries(groups).map(([group, items]) => <section key={group} className="overflow-hidden rounded-lg border bg-card"><div className="flex items-center justify-between border-b bg-muted/40 px-4 py-3"><h3 className="text-sm font-semibold capitalize">{group.replaceAll("_", " ")}</h3><span className="text-xs text-muted-foreground">{items.length} permissions</span></div><div className="divide-y">{items.map((permission) => <article key={permission.permission_key} className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(260px,0.9fr)_1.1fr]"><code className="break-all text-xs font-medium">{permission.permission_key}</code><p className="text-xs text-muted-foreground">{permission.description || "No description provided."}</p></article>)}</div></section>)}</div>
    {filtered.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No matching permissions.</p>}
  </div>;
}
