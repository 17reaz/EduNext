import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, FileText, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { ModuleConfig, ModulePageConfig } from "@/config/school-modules";
import AdminServicePage from "@/features/admin-service/pages/admin-service-page";
import OperationalWorkspacePage from "@/features/module-workspace/pages/operational-workspace-page";
import { supabase } from "@/lib/supabase/client";

type Resource = { schema: string; table: string; label: string };
type RowData = Record<string, unknown> & { id: string };

const resources: Record<string, Record<string, Resource>> = {
  admission: { applicants: { schema: "admission", table: "applicants", label: "Applicants" } },
  discipline: { "incident-reports": { schema: "discipline", table: "incidents", label: "Incidents" } },
  academic: {
    overview: { schema: "academics", table: "academic_sessions", label: "Academic sessions" },
    routines: { schema: "academics", table: "class_routines", label: "Class routines" },
    "teacher-assignments": { schema: "academics", table: "teacher_assignments", label: "Teacher assignments" },
    "lesson-plans": { schema: "academics", table: "lesson_plans", label: "Lesson plans" },
  },
  exam: {
    "exam-management": { schema: "assessment", table: "exams", label: "Exams" },
    "marks-evaluation": { schema: "assessment", table: "marks", label: "Marks" },
  },
  accounts: {
    "payment-collections": { schema: "finance", table: "payments", label: "Payments" },
    "expenses-disbursements": { schema: "finance", table: "expenses", label: "Expenses" },
  },
  inventory: {
    "items-stock": { schema: "inventory", table: "items", label: "Inventory items" },
    "stock-operations": { schema: "inventory", table: "stock_movements", label: "Stock movements" },
  },
  hr: { attendance: { schema: "operations", table: "attendance_records", label: "Attendance records" } },
  library: {
    catalogue: { schema: "library", table: "books", label: "Books" },
    circulation: { schema: "library", table: "loans", label: "Book loans" },
  },
  transport: {
    "transport-requests": { schema: "transport", table: "routes", label: "Transport routes" },
    "passenger-assignments": { schema: "transport", table: "vehicles", label: "Vehicles" },
  },
  "material-distribution": { distribution: { schema: "inventory", table: "stock_movements", label: "Distribution movements" } },
  "admin-service": { "service-requests": { schema: "admin_service", table: "requests", label: "Service requests" } },
  resources: { documents: { schema: "resources", table: "documents", label: "Documents" } },
  communications: { messages: { schema: "communications", table: "messages", label: "Messages" } },
  alumni: { records: { schema: "alumni", table: "records", label: "Alumni records" } },
};

function PageHeading({ module, page }: { module: ModuleConfig; page: ModulePageConfig }) {
  return <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="flex items-start gap-3"><Link to="/app" className="mt-1 rounded-md border p-2 text-muted-foreground hover:bg-muted" aria-label="Back to dashboard"><ArrowLeft className="size-4" /></Link><div><p className="text-xs font-medium text-muted-foreground">{module.title} / {page.title}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{page.title}</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{module.description}</p></div></div>
    <span className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground"><FileText className="size-4" /> Supabase workspace</span>
  </div>;
}

function GenericModulePageView({ module, page, schoolId }: { module: ModuleConfig; page: ModulePageConfig; schoolId: string }) {
  const resource = resources[module.slug]?.[page.slug];
  const [rows, setRows] = useState<RowData[]>([]);
  const [json, setJson] = useState("{}");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!resource || !schoolId) return;
    setLoading(true);
    setError("");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- module schema/table names are runtime registry entries.
    const client = (supabase as any).schema(resource.schema).from(resource.table);
    const { data, error: queryError } = await client.select("*").eq("school_id", schoolId).limit(100);
    if (queryError) setError(queryError.message);
    else setRows((data ?? []) as RowData[]);
    setLoading(false);
  }, [resource, schoolId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load performs the asynchronous table request.
  useEffect(() => { void load(); }, [load]);

  const visibleRows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(needle));
  }, [rows, search]);

  function beginEdit(row: RowData) {
    const draft = Object.fromEntries(
      Object.entries(row).filter(([key]) => !["id", "school_id", "created_at"].includes(key)),
    );
    setJson(JSON.stringify(draft, null, 2));
    setEditingId(row.id);
    setNotice("");
  }

  function resetEditor() {
    setJson("{}");
    setEditingId(null);
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resource || !schoolId) return;
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(json) as Record<string, unknown>;
      if (!payload || Array.isArray(payload) || typeof payload !== "object") throw new Error("Enter a JSON object.");
      delete payload.id;
      delete payload.school_id;
      delete payload.created_at;
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Invalid JSON.");
      return;
    }
    setSaving(true);
    setError("");
    setNotice("");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- module schema/table names are runtime registry entries.
    const client = (supabase as any).schema(resource.schema).from(resource.table);
    const query = editingId
      ? client.update(payload).eq("id", editingId).eq("school_id", schoolId)
      : client.insert({ ...payload, school_id: schoolId });
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) { setError(saveError.message); return; }
    setNotice(editingId ? "Record updated." : "Record created.");
    resetEditor();
    await load();
  }

  async function deleteRecord(id: string) {
    if (!resource || !schoolId || !window.confirm("Delete this record? This cannot be undone.")) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- module schema/table names are runtime registry entries.
    const client = (supabase as any).schema(resource.schema).from(resource.table);
    const { error: deleteError } = await client.delete().eq("id", id).eq("school_id", schoolId);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Record deleted."); await load(); }
  }

  return <div className="space-y-6">
    <PageHeading module={module} page={page} />
    {resource ? <>
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Total records</p><p className="mt-2 text-2xl font-semibold tabular-nums">{rows.length}</p></article>
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Data source</p><p className="mt-2 text-sm font-semibold">{resource.schema}.{resource.table}</p></article>
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Workspace scope</p><p className="mt-2 text-sm font-semibold">Current school only</p></article>
      </section>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <section className="min-w-0 overflow-hidden rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="text-sm font-semibold">{resource.label}</h3><p className="mt-1 text-xs text-muted-foreground">Records are filtered by school_id and protected by Supabase RLS.</p></div><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs hover:bg-muted"><RefreshCw className="size-3.5" />Refresh</button></div>
          <div className="border-b p-3"><div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search records..." className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div></div>
          {error && <p role="alert" className="m-3 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">{error}</p>}
          {notice && <p className="m-3 rounded-md border bg-muted p-3 text-xs">{notice}</p>}
          <div className="divide-y">
            {loading ? <p className="p-8 text-center text-sm text-muted-foreground">Loading records...</p> : visibleRows.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No records found for this school.</p> : visibleRows.map((row) => <article key={row.id} className="flex items-start justify-between gap-3 p-4"><pre className="min-w-0 flex-1 overflow-hidden whitespace-pre-wrap break-words text-xs text-muted-foreground">{JSON.stringify(row, null, 2)}</pre><div className="flex shrink-0 gap-1"><button type="button" onClick={() => beginEdit(row)} className="rounded-md border p-2 hover:bg-muted" aria-label="Edit record"><Pencil className="size-3.5" /></button><button type="button" onClick={() => void deleteRecord(row.id)} className="rounded-md border p-2 text-destructive hover:bg-destructive/10" aria-label="Delete record"><Trash2 className="size-3.5" /></button></div></article>)}
          </div>
        </section>
        <section className="rounded-lg border bg-card p-4">
          <div className="mb-3 flex items-center justify-between"><div><h3 className="text-sm font-semibold">{editingId ? "Edit record" : "Create record"}</h3><p className="mt-1 text-xs text-muted-foreground">Enter the record fields as JSON. school_id is assigned automatically.</p></div>{editingId && <button type="button" onClick={resetEditor} className="rounded-md border p-2 hover:bg-muted" aria-label="Cancel edit"><X className="size-4" /></button>}</div>
          <form onSubmit={(event) => void saveRecord(event)} className="space-y-3">
            <textarea value={json} onChange={(event) => setJson(event.target.value)} rows={16} spellCheck={false} className="w-full rounded-md border bg-background p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-ring" aria-label="Record JSON" />
            <button type="submit" disabled={saving || !schoolId} className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60"><Plus className="size-4" />{saving ? "Saving..." : editingId ? "Save changes" : "Create record"}</button>
          </form>
        </section>
      </div>
    </> : <section className="rounded-lg border bg-card p-8 text-center"><FileText className="mx-auto size-8 text-muted-foreground" /><h3 className="mt-3 text-sm font-semibold">Data connection pending</h3><p className="mx-auto mt-1 max-w-xl text-xs text-muted-foreground">This page blueprint is ready. Its dedicated workflow and table mapping will be connected in a later module slice.</p></section>}
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>Permission key: <code className="rounded bg-muted px-1.5 py-1">{page.permissionKey}</code></span><Link to="/app" className="inline-flex items-center gap-1 hover:text-foreground">Dashboard <ArrowUpRight className="size-3" /></Link></div>
  </div>;
}

const operationalPages: Record<string, string[]> = {
  "acl-system": ["audit-trail", "institutions", "print-template-catalog", "payment-gateways", "attendance-connections", "critical-alerts", "feature-announcements", "bank-logs"],
  inventory: ["purchases", "fixed-assets", "depreciation", "reports", "settings"],
  library: ["browse-books", "patrons", "overdue", "reports", "settings"],
  transport: ["fuel", "maintenance", "reports", "settings"],
  accounts: ["vouchers", "reports", "settings"],
  communications: ["templates", "newsletters", "settings"],
  "material-distribution": ["reports", "settings"],
  alumni: ["applications"],
  resources: ["documents", "settings"],
};

export default function ModulePageView(props: { module: ModuleConfig; page: ModulePageConfig; schoolId: string }) {
  if (props.module.slug === "admin-service") {
    return <AdminServicePage schoolId={props.schoolId} pageSlug={props.page.slug} />;
  }
  if (operationalPages[props.module.slug]?.includes(props.page.slug)) {
    return <OperationalWorkspacePage
      moduleKey={props.module.slug}
      pageKey={props.page.slug}
      pageTitle={props.page.title}
      schoolId={props.schoolId}
    />;
  }
  return <GenericModulePageView {...props} />;
}
