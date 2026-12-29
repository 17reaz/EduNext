import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, ArrowDownToLine, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types/json.types";

type WorkspaceRow = {
  id: string;
  title: string;
  status: string;
  summary: string | null;
  record_data: Json;
  created_at: string;
  updated_at: string;
  operation?: string;
  module_key?: string;
  page_key?: string;
  actor_id?: string | null;
  record_id?: string;
};
type Field = { key: string; label: string; type?: "text" | "number" | "date" | "email" | "textarea" | "select"; options?: string[]; required?: boolean };
type PageDefinition = { label: string; fields: Field[]; report?: boolean; audit?: boolean; settings?: boolean };

const text = (key: string, label: string, required = false): Field => ({ key, label, required });
const date = (key: string, label: string, required = false): Field => ({ key, label, type: "date", required });
const number = (key: string, label: string, required = false): Field => ({ key, label, type: "number", required });
const email = (key: string, label: string, required = false): Field => ({ key, label, type: "email", required });
const textarea = (key: string, label: string, required = false): Field => ({ key, label, type: "textarea", required });
const select = (key: string, label: string, options: string[], required = false): Field => ({ key, label, type: "select", options, required });

const definitions: Record<string, Record<string, PageDefinition>> = {
  "acl-system": {
    "audit-trail": { label: "Audit Trail", audit: true, fields: [] },
    institutions: { label: "Institutions", fields: [text("institution_code", "Institution code", true), text("contact_person", "Contact person"), email("email", "Email"), text("phone", "Phone"), text("address", "Address"), select("status", "Status", ["active", "trial", "suspended", "inactive"])] },
    "print-template-catalog": { label: "Print template catalog", fields: [select("template_type", "Template type", ["receipt", "invoice", "admit-card", "certificate", "id-card", "letter"], true), text("template_code", "Template code", true), textarea("template_content", "Template content"), select("status", "Status", ["draft", "published", "archived"])] },
    "payment-gateways": { label: "Payment gateways", fields: [select("provider", "Provider", ["manual", "sslcommerz", "bkash", "nagad", "stripe", "other"], true), text("merchant_reference", "Merchant reference (non-secret)"), select("mode", "Mode", ["sandbox", "live"]), select("status", "Status", ["disabled", "configured", "testing"])] },
    "attendance-connections": { label: "Attendance connections", fields: [select("device_type", "Device type", ["biometric", "rfid", "mobile", "api", "other"], true), text("device_name", "Device name", true), text("location", "Location"), text("integration_reference", "Integration reference"), select("status", "Status", ["active", "inactive", "error"])] },
    "critical-alerts": { label: "Critical alerts", fields: [select("severity", "Severity", ["low", "medium", "high", "critical"], true), text("source", "Source", true), textarea("details", "Alert details", true), select("status", "Status", ["open", "acknowledged", "resolved"])] },
    "feature-announcements": { label: "Feature announcements", fields: [text("audience", "Audience", true), date("publish_date", "Publish date", true), date("expiry_date", "Expiry date"), textarea("content", "Announcement", true), select("status", "Status", ["draft", "published", "archived"])] },
    "bank-logs": { label: "Bank logs", fields: [text("bank_name", "Bank", true), text("statement_reference", "Statement reference", true), date("transaction_date", "Transaction date", true), number("debit", "Debit"), number("credit", "Credit"), select("reconciliation_status", "Reconciliation", ["pending", "matched", "unmatched", "review"])] }
  },
  inventory: {
    purchases: { label: "Purchases", fields: [text("purchase_no", "Purchase number", true), text("supplier", "Supplier", true), date("purchase_date", "Purchase date"), number("amount", "Amount"), select("status", "Status", ["draft", "ordered", "received", "cancelled"]), textarea("notes", "Notes")] },
    "fixed-assets": { label: "Fixed assets", fields: [text("asset_code", "Asset code", true), text("category", "Category"), date("purchase_date", "Purchase date"), number("purchase_cost", "Purchase cost", true), number("useful_life_years", "Useful life (years)", true), number("salvage_value", "Salvage value"), select("status", "Status", ["active", "disposed", "written-off"])] },
    depreciation: { label: "Depreciation", fields: [text("asset_code", "Asset code", true), date("period_start", "Period start"), date("period_end", "Period end"), number("opening_value", "Opening book value"), number("depreciation_amount", "Depreciation amount"), number("closing_value", "Closing book value"), select("method", "Method", ["straight-line", "reducing-balance"]), select("status", "Status", ["calculated", "posted", "reversed"])] },
    reports: { label: "Inventory reports", report: true, fields: [] },
    settings: { label: "Inventory settings", settings: true, fields: [text("default_store", "Default store"), text("default_unit", "Default unit"), number("low_stock_threshold", "Default low-stock threshold"), select("valuation_method", "Stock valuation", ["FIFO", "weighted-average"]), select("allow_negative_stock", "Allow negative stock", ["no", "yes"])] }
  },
  library: {
    "browse-books": { label: "Browse books", fields: [text("title", "Book title", true), text("isbn", "ISBN"), text("author", "Author"), text("publisher", "Publisher"), text("category", "Category"), number("available_copies", "Available copies")] },
    patrons: { label: "Patrons", fields: [text("patron_code", "Patron ID", true), text("full_name", "Full name", true), email("email", "Email"), text("phone", "Phone"), select("patron_type", "Patron type", ["student", "teacher", "staff"]), select("status", "Status", ["active", "suspended", "inactive"])] },
    overdue: { label: "Overdue books", fields: [text("patron_code", "Patron ID", true), text("book_title", "Book title", true), date("issued_date", "Issued date", true), date("due_date", "Due date", true), number("fine_amount", "Fine amount"), select("status", "Status", ["overdue", "returned", "waived"])] },
    reports: { label: "Library reports", report: true, fields: [] },
    settings: { label: "Library settings", settings: true, fields: [number("loan_period_days", "Loan period (days)"), number("max_active_loans", "Maximum active loans"), number("fine_per_day", "Fine per overdue day"), number("renewal_limit", "Renewal limit"), text("library_hours", "Library hours")] }
  },
  transport: {
    fuel: { label: "Fuel records", fields: [text("vehicle_registration", "Vehicle registration", true), date("fuel_date", "Fuel date", true), number("quantity_litres", "Quantity (litres)", true), number("unit_price", "Price per litre", true), number("odometer", "Odometer"), text("supplier", "Supplier"), textarea("notes", "Notes")] },
    maintenance: { label: "Vehicle maintenance", fields: [text("vehicle_registration", "Vehicle registration", true), text("service_type", "Service type", true), date("service_date", "Service date", true), number("cost", "Cost"), date("next_service_date", "Next service date"), select("status", "Status", ["scheduled", "in-progress", "completed", "cancelled"]), textarea("notes", "Notes")] },
    reports: { label: "Transport reports", report: true, fields: [] },
    settings: { label: "Transport settings", settings: true, fields: [number("fuel_alert_litres", "Fuel alert threshold (litres)"), number("maintenance_alert_days", "Maintenance alert (days)"), number("default_monthly_fee", "Default monthly fee"), text("currency", "Currency")] }
  },
  accounts: {
    vouchers: { label: "Vouchers", fields: [text("voucher_no", "Voucher number", true), select("voucher_type", "Voucher type", ["payment", "receipt", "journal", "contra"], true), date("voucher_date", "Voucher date", true), text("account_head", "Account head", true), text("payee", "Payee"), number("debit", "Debit"), number("credit", "Credit"), textarea("narration", "Narration"), select("status", "Status", ["draft", "posted", "cancelled"])] },
    reports: { label: "Accounts reports", report: true, fields: [] },
    settings: { label: "Accounts settings", settings: true, fields: [text("currency", "Currency"), text("financial_year_start", "Financial year start (MM-DD)"), select("voucher_approval", "Voucher approval", ["required", "not-required"]), select("allow_backdated_entries", "Allow backdated entries", ["no", "yes"])] }
  },
  communications: {
    templates: { label: "Message templates", fields: [text("template_code", "Template code", true), select("channel", "Channel", ["email", "sms", "internal", "push"], true), text("subject", "Subject"), textarea("body", "Template body", true), select("status", "Status", ["draft", "active", "archived"])] },
    newsletters: { label: "Newsletters", fields: [text("issue_name", "Issue name", true), date("publish_date", "Publish date", true), text("audience", "Audience", true), textarea("content", "Newsletter content", true), select("status", "Status", ["draft", "scheduled", "published", "archived"])] },
    settings: { label: "Communications settings", settings: true, fields: [text("sender_name", "Sender name"), email("reply_to_email", "Reply-to email"), number("daily_sms_limit", "Daily SMS limit"), select("parent_notifications", "Parent notifications", ["enabled", "disabled"]), select("newsletter_approval", "Newsletter approval", ["required", "not-required"])] }
  },
  "material-distribution": {
    reports: { label: "Material distribution reports", report: true, fields: [] },
    settings: { label: "Material distribution settings", settings: true, fields: [text("default_store", "Default store"), select("issue_approval", "Issue approval", ["required", "not-required"]), select("return_tracking", "Return tracking", ["enabled", "disabled"]), text("fiscal_year", "Fiscal year")] }
  },
  alumni: {
    applications: { label: "Alumni applications", fields: [text("applicant_name", "Applicant name", true), email("email", "Email", true), text("phone", "Phone", true), number("graduation_year", "Graduation year", true), text("student_reference", "Student reference"), textarea("purpose", "Application purpose"), select("status", "Status", ["submitted", "under-review", "approved", "rejected"])] }
  },
  resources: {
    documents: { label: "Documents", fields: [text("document_code", "Document code", true), select("category", "Category", ["policy", "academic", "administrative", "form", "other"], true), text("storage_path", "Storage path", true), textarea("description", "Description", true), select("visibility", "Visibility", ["school", "staff", "private"]), select("status", "Status", ["active", "archived"])] },
    settings: { label: "Resources settings", settings: true, fields: [text("default_category", "Default category"), number("max_file_size_mb", "Maximum file size (MB)"), text("allowed_extensions", "Allowed file extensions"), select("staff_uploads", "Staff uploads", ["enabled", "disabled"])] }
  }
};

function asText(value: unknown) {
  return value == null ? "" : String(value);
}

function validateWorkspaceDraft(moduleKey: string, pageKey: string, draft: Record<string, unknown>, fields: Field[]) {
  for (const field of fields) {
    const value = asText(draft[field.key]).trim();
    if (field.required && !value) return field.label + " is required.";
    if (field.type === "email" && value && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value)) return "Enter a valid " + field.label.toLowerCase() + ".";
    if (field.type === "number" && value && (!Number.isFinite(Number(value)) || Number(value) < 0)) return field.label + " must be a non-negative number.";
    if (field.type === "date" && value && Number.isNaN(Date.parse(value))) return "Enter a valid " + field.label.toLowerCase() + ".";
  }
  const n = (key: string) => Number(draft[key] ?? 0);
  if (moduleKey === "inventory" && pageKey === "fixed-assets") {
    if (n("useful_life_years") <= 0) return "Useful life must be greater than zero.";
    if (n("salvage_value") > n("purchase_cost")) return "Salvage value cannot exceed purchase cost.";
  }
  if (moduleKey === "inventory" && pageKey === "depreciation") {
    if (draft.period_start && draft.period_end && String(draft.period_end) < String(draft.period_start)) return "Period end cannot be before period start.";
    if (n("depreciation_amount") > n("opening_value")) return "Depreciation cannot exceed opening book value.";
    if (draft.opening_value != null && draft.depreciation_amount != null && draft.closing_value != null &&
      Math.abs(n("closing_value") - (n("opening_value") - n("depreciation_amount"))) > 0.01) return "Closing value must equal opening value minus depreciation.";
  }
  if (moduleKey === "accounts" && pageKey === "vouchers") {
    const debit = n("debit"), credit = n("credit");
    if ((debit > 0) === (credit > 0)) return "Enter either a debit or a credit amount, not both.";
  }
  if (moduleKey === "acl-system" && pageKey === "bank-logs") {
    if (n("debit") > 0 && n("credit") > 0) return "A bank transaction cannot be both debit and credit.";
    if (n("debit") === 0 && n("credit") === 0) return "Enter a debit or credit amount.";
  }
  if ((moduleKey === "communications" && pageKey === "newsletters" || moduleKey === "acl-system" && pageKey === "feature-announcements") &&
    draft.publish_date && draft.expiry_date && String(draft.expiry_date) < String(draft.publish_date)) return "Expiry date cannot be before publish date.";
  return null;
}

const UUID_TEXT_PATTERN = /[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i;

function safeWorkspaceSummary(row: WorkspaceRow, audit: boolean) {
  if (audit) return row.actor_id ? "Actor: Authenticated user · Activity recorded" : "System activity recorded";
  if (row.summary) {
    const safeSummary = row.summary.replace(new RegExp(UUID_TEXT_PATTERN.source, "gi"), "").trim();
    if (safeSummary) return safeSummary;
  }
  return Object.entries((row.record_data ?? {}) as Record<string, unknown>)
    .filter(([key, value]) => !/(^id$|_id$)/i.test(key) && !new RegExp("^" + UUID_TEXT_PATTERN.source + "$", "i").test(asText(value)))
    .map(([key, value]) => key.replaceAll("_", " ") + ": " + asText(value).replace(new RegExp(UUID_TEXT_PATTERN.source, "gi"), "").trim())
    .filter((entry) => !entry.endsWith(": "))
    .join(" · ");
}

export default function OperationalWorkspacePage({ moduleKey, pageKey, pageTitle, schoolId }: {
  moduleKey: string; pageKey: string; pageTitle: string; schoolId: string;
}) {
  const definition = definitions[moduleKey]?.[pageKey];
  const [rows, setRows] = useState<WorkspaceRow[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!definition || !schoolId) return;
    setLoading(true);
    setError("");
    if (definition.settings) {
      const { data, error: queryError } = await supabase.schema("operations").from("module_workspace_settings")
        .select("settings").eq("school_id", schoolId).eq("module_key", moduleKey).eq("page_key", "settings").maybeSingle();
      if (queryError) setError(queryError.message);
      else { const saved = (data?.settings as Record<string, unknown> | undefined) ?? {}; setSettings(saved); setDraft(saved); }
    } else {
      if (moduleKey === "material-distribution" && definition.report) {
        const [issued, requests, returns, dispositions] = await Promise.all([
          supabase.schema("inventory").from("material_distributions").select("id,distribution_no,quantity,returned_quantity,issued_on,created_at,status").eq("school_id", schoolId).order("issued_on", { ascending: false }).limit(500),
          supabase.schema("inventory").from("material_requests").select("id,request_no,quantity,request_date,status,created_at").eq("school_id", schoolId).order("request_date", { ascending: false }).limit(500),
          supabase.schema("inventory").from("material_returns").select("id,quantity,returned_on,condition,created_at").eq("school_id", schoolId).order("returned_on", { ascending: false }).limit(500),
          supabase.schema("inventory").from("material_dispositions").select("id,quantity,condition,status,disposition,created_at").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(500),
        ]);
        const failure = issued.error ?? requests.error ?? returns.error ?? dispositions.error;
        if (failure) setError(failure.message);
        else {
          const reportRows: WorkspaceRow[] = [
            ...(issued.data ?? []).map((row) => ({ id: row.id, title: "Issue · " + row.distribution_no, status: row.status, summary: "Issued " + row.quantity + " · Returned " + row.returned_quantity, record_data: { type: "issue", ...row } as unknown as Json, created_at: row.created_at, updated_at: row.created_at })),
            ...(requests.data ?? []).map((row) => ({ id: row.id, title: "Request · " + row.request_no, status: row.status, summary: "Requested quantity " + row.quantity, record_data: { type: "request", ...row } as unknown as Json, created_at: row.created_at, updated_at: row.created_at })),
            ...(returns.data ?? []).map((row) => ({ id: row.id, title: "Return", status: row.condition, summary: "Returned " + row.quantity + " · " + row.returned_on, record_data: { type: "return", ...row } as unknown as Json, created_at: row.created_at, updated_at: row.created_at })),
            ...(dispositions.data ?? []).map((row) => ({ id: row.id, title: "Disposition · " + row.condition, status: row.status, summary: (row.disposition ?? "Awaiting decision") + " · quantity " + row.quantity, record_data: { type: "disposition", ...row } as unknown as Json, created_at: row.created_at, updated_at: row.created_at })),
          ];
          reportRows.sort((a,b) => b.created_at.localeCompare(a.created_at));
          setRows(reportRows);
        }
      } else if (definition.audit) {
        const { data, error: queryError } = await supabase.schema("operations").from("module_workspace_events").select("*")
          .eq("school_id", schoolId)
          .order("created_at", { ascending: false }).limit(500);
        if (queryError) setError(queryError.message);
        else setRows((data ?? []) as unknown as WorkspaceRow[]);
      } else {
        let query = supabase.schema("operations").from("module_workspace_records").select("*")
          .eq("school_id", schoolId).eq("module_key", moduleKey).order("created_at", { ascending: false })
          .limit(200).is("archived_at", null);
        if (!definition.report) query = query.eq("page_key", pageKey);
        const { data, error: queryError } = await query;
        if (queryError) setError(queryError.message);
        else setRows((data ?? []) as WorkspaceRow[]);
      }
    }
    setLoading(false);
  }, [definition, schoolId, moduleKey, pageKey]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes this page with its Supabase workspace asynchronously.
  useEffect(() => { void load(); }, [load]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(term));
  }, [rows, search]);

  const report = useMemo(() => ({
    total: rows.length,
    active: rows.filter((row) => row.status === "active" || row.status === "published" || row.status === "posted").length,
    pending: rows.filter((row) => ["draft", "pending", "submitted", "under-review", "scheduled"].includes(row.status)).length,
    closed: rows.filter((row) => ["completed", "resolved", "returned", "archived", "cancelled"].includes(row.status)).length
  }), [rows]);

  function edit(row: WorkspaceRow) {
    setDraft({ title: row.title, status: row.status, summary: row.summary ?? "", ...(row.record_data as Record<string, unknown>) });
    setEditingId(row.id);
    setNotice("");
  }
  function reset() {
    setDraft({});
    setEditingId(null);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!definition || !schoolId) return;
    const validationError = validateWorkspaceDraft(moduleKey, pageKey, draft, definition.fields);
    if (validationError) { setError(validationError); return; }
    setSaving(true);
    setError("");
    setNotice("");
    if (definition.settings) {
      const { error: saveError } = await supabase.schema("operations").from("module_workspace_settings").upsert({
        school_id: schoolId, module_key: moduleKey, page_key: "settings", settings: { ...settings, ...draft } as Json
      }, { onConflict: "school_id,module_key,page_key" });
      if (saveError) setError(saveError.message);
      else { const merged = { ...settings, ...draft }; setSettings(merged); setDraft(merged); setNotice("Settings saved."); }
    } else {
      const title = asText(draft.title).trim();
      if (!title) {
        setError("A title is required.");
        setSaving(false);
        return;
      }
      const recordData = Object.fromEntries(Object.entries(draft).filter(([key]) => !["title", "status", "summary"].includes(key)));
      const payload = { title, status: asText(draft.status) || "active", summary: asText(draft.summary) || null, record_data: recordData as Json };
      const request = editingId
        ? supabase.schema("operations").from("module_workspace_records").update(payload).eq("id", editingId).eq("school_id", schoolId).eq("module_key", moduleKey).eq("page_key", pageKey)
        : supabase.schema("operations").from("module_workspace_records").insert({ ...payload, school_id: schoolId, module_key: moduleKey, page_key: pageKey });
      const { error: saveError } = await request;
      if (saveError) setError(saveError.message);
      else { setNotice(editingId ? "Record updated." : "Record created."); reset(); await load(); }
    }
    setSaving(false);
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this record? This action is recorded in the audit trail.")) return;
    const { error: deleteError } = await supabase.schema("operations").from("module_workspace_records").delete()
      .eq("id", id).eq("school_id", schoolId).eq("module_key", moduleKey).eq("page_key", pageKey);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Record deleted."); await load(); }
  }

  function exportCsv() {
    const headers = definition.audit
      ? ["operation", "module_key", "page_key", "actor", "created_at"]
      : ["title", "status", "summary", "module_key", "page_key", "record_data", "created_at"];
    const cell = (value: unknown) => '"' + asText(typeof value === "object" ? JSON.stringify(value) : value).replaceAll('"', '""') + '"';
    const csv = [
      headers.join(","),
      ...visibleRows.map((row) => headers.map((key) => key === "actor"
        ? cell(row.actor_id ? "Authenticated user" : "System")
        : cell((row as unknown as Record<string, unknown>)[key])).join(","))
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = moduleKey + "-" + pageKey + ".csv"; anchor.click(); URL.revokeObjectURL(url);
  }

  if (!definition) return <section className="rounded-lg border p-6 text-sm text-muted-foreground">This workspace is not configured yet.</section>;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs text-muted-foreground">{moduleKey.replaceAll("-", " ")} / {pageTitle}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{definition.label}</h2><p className="mt-1 text-sm text-muted-foreground">{definition.settings ? "Configure school-level defaults in this prototype workspace." : definition.report ? "Read-only summary across this module’s saved workspace records." : definition.audit ? "Immutable audit log for changes made in this prototype workspace." : "Prototype operational workspace. School-scoped records persist, but dedicated domain workflows are still being completed."}</p></div>
      <div className="flex items-center gap-2"><span className="rounded-md border bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">Prototype · Workflow pending</span><button type="button" onClick={() => void load()} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"><RefreshCw className="size-4" />Refresh</button></div>
    </div>

    {error && <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</div>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}

    {definition.settings ? <form onSubmit={(event) => void save(event)} className="max-w-3xl space-y-4 rounded-lg border bg-card p-4 sm:p-6">
      {definition.fields.map((field) => <label key={field.key} className="block space-y-1.5"><span className="text-sm font-medium">{field.label}</span>
        {field.type === "textarea" ? <textarea value={asText(draft[field.key] ?? settings[field.key])} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} rows={4} className="w-full rounded-md border bg-background px-3 py-2 text-sm" /> :
          field.type === "select" ? <select value={asText(draft[field.key] ?? settings[field.key])} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select...</option>{field.options?.map((option) => <option key={option} value={option}>{option}</option>)}</select> :
          <input type={field.type ?? "text"} value={asText(draft[field.key] ?? settings[field.key])} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 text-sm" />}
      </label>)}
      <button type="submit" disabled={saving || loading} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving ? "Saving..." : "Save settings"}</button>
    </form> : <>
      {definition.report && <div className="grid gap-3 sm:grid-cols-4">{[["Total records", report.total], ["Active / posted", report.active], ["Pending", report.pending], ["Completed / closed", report.closed]].map(([label, value]) => <article key={String(label)} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p></article>)}</div>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search records..." className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm" /></div>
        <div className="flex gap-2">{!definition.audit && !definition.report && <button type="button" onClick={() => { reset(); setDraft({ status: "active" }); }} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"><Plus className="size-4" />New record</button>}{(definition.report || definition.audit) && <button type="button" onClick={exportCsv} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm"><ArrowDownToLine className="size-4" />Export CSV</button>}</div>
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        {loading ? <p className="p-10 text-center text-sm text-muted-foreground">Loading {definition.label.toLowerCase()}...</p> : visibleRows.length === 0 ? <div className="p-10 text-center"><p className="text-sm font-medium">No records yet</p><p className="mt-1 text-xs text-muted-foreground">Records created here will be saved to this school's workspace.</p></div> :
          <div className="divide-y">{visibleRows.map((row) => <article key={row.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-medium">{definition.audit ? row.operation + " · " + row.module_key + "/" + row.page_key : row.title}</h3><span className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">{row.status ?? row.operation}</span></div>
              <p className="mt-1 text-sm text-muted-foreground">{safeWorkspaceSummary(row, Boolean(definition.audit))}</p>
              <p className="mt-2 text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</p>
            </div>
            {!definition.audit && !definition.report && <div className="flex shrink-0 gap-1"><button type="button" onClick={() => edit(row)} className="rounded-md border p-2 hover:bg-muted" aria-label="Edit record"><Pencil className="size-4" /></button><button type="button" onClick={() => void remove(row.id)} className="rounded-md border p-2 text-destructive hover:bg-destructive/10" aria-label="Delete record"><Trash2 className="size-4" /></button></div>}
          </article>)}</div>}
      </div>

      {!definition.audit && !definition.report && <form onSubmit={(event) => void save(event)} className="space-y-4 rounded-lg border bg-card p-4 sm:p-6">
        <div className="flex items-center justify-between"><div><h3 className="font-semibold">{editingId ? "Edit record" : "Create record"}</h3><p className="mt-1 text-xs text-muted-foreground">Prototype record store · school-scoped access is enforced by Supabase policies.</p></div>{editingId && <button type="button" onClick={reset} className="rounded-md border p-2" aria-label="Cancel editing"><X className="size-4" /></button>}</div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1.5 text-sm font-medium">Title<input required maxLength={180} value={asText(draft.title)} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">Status<select value={asText(draft.status) || "active"} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-normal"><option value="active">Active</option><option value="draft">Draft</option><option value="pending">Pending</option><option value="submitted">Submitted</option><option value="under-review">Under review</option><option value="published">Published</option><option value="completed">Completed</option><option value="archived">Archived</option><option value="cancelled">Cancelled</option></select></label>
          <label className="space-y-1.5 text-sm font-medium sm:col-span-2">Summary<textarea value={asText(draft.summary)} onChange={(event) => setDraft((current) => ({ ...current, summary: event.target.value }))} rows={2} className="w-full rounded-md border bg-background px-3 py-2 font-normal" /></label>
          {definition.fields.map((field) => <label key={field.key} className="space-y-1.5 text-sm font-medium">{field.label}
            {field.type === "textarea" ? <textarea required={field.required} value={asText(draft[field.key])} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} rows={3} className="w-full rounded-md border bg-background px-3 py-2 font-normal" /> :
              field.type === "select" ? <select required={field.required} value={asText(draft[field.key])} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-normal"><option value="">Select...</option>{field.options?.map((option) => <option key={option} value={option}>{option}</option>)}</select> :
              <input required={field.required} type={field.type ?? "text"} value={asText(draft[field.key])} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-normal" />}
          </label>)}
        </div>
        <button type="submit" disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving ? "Saving..." : editingId ? "Save changes" : "Create record"}</button>
      </form>}
    </>}
  </div>;
}
