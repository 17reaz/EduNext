import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowUpRight, FileText, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { Link } from "react-router-dom";
import type { ModuleConfig, ModulePageConfig } from "@/config/school-modules";
import AdminServicePage from "@/features/admin-service/pages/admin-service-page";
import ResourcesWorkspacePage from "@/features/resources/pages/resources-workspace-page";
import CommunicationsPage from "@/features/communications/pages/communications-page";
import OperationalWorkspacePage from "@/features/module-workspace/pages/operational-workspace-page";
import { supabase } from "@/lib/supabase/client";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { SCHOOL_PERMISSIONS } from "@/lib/rbac/permissions";

type ResourceField = { key: string; label: string; type?: "text" | "number" | "date" | "textarea" | "select"; required?: boolean; lookup?: "bookCopies" | "students" | "vehicles" | "routes" | "items" | "bankAccounts" | "distributions" | "requests"; options?: string[] };
type Resource = { schema: string; table: string; label: string; fields?: ResourceField[]; immutable?: boolean };
type RowData = Record<string, unknown> & { id: string };
const MODULE_PAGE_SIZE = 50;

const resources: Record<string, Record<string, Resource>> = {
  "acl-system": {
    "print-template-catalog": { schema: "operations", table: "print_templates", label: "Print templates", fields: [
      { key: "template_type", label: "Template type", type: "select", options: ["receipt", "invoice", "admit-card", "certificate", "id-card", "letter"], required: true },
      { key: "template_code", label: "Template code", required: true },
      { key: "template_content", label: "Template content / markup", type: "textarea", required: true },
      { key: "status", label: "Status", type: "select", options: ["draft", "published", "archived"], required: true },
    ] },
    "payment-gateways": { schema: "operations", table: "payment_gateway_configs", label: "Payment gateway configurations", fields: [
      { key: "provider", label: "Provider", type: "select", options: ["manual", "sslcommerz", "bkash", "nagad", "stripe", "other"], required: true },
      { key: "merchant_reference", label: "Merchant / account reference" },
      { key: "mode", label: "Mode", type: "select", options: ["sandbox", "live"], required: true },
      { key: "status", label: "Configuration status", type: "select", options: ["disabled", "pending_credentials", "testing", "active"], required: true },
      { key: "credential_reference", label: "Server-side secret reference (never enter the secret)" },
      { key: "notes", label: "Notes", type: "textarea" },
    ] },
    "attendance-connections": { schema: "operations", table: "attendance_connections", label: "Attendance device connections", fields: [
      { key: "device_type", label: "Connection type", type: "select", options: ["biometric", "rfid", "mobile", "api", "other"], required: true },
      { key: "device_name", label: "Device / connection name", required: true },
      { key: "location", label: "Location" },
      { key: "integration_reference", label: "Server-side integration reference" },
      { key: "status", label: "Status", type: "select", options: ["active", "inactive", "error"], required: true },
      { key: "notes", label: "Notes", type: "textarea" },
    ] },
    "critical-alerts": { schema: "operations", table: "critical_alerts", label: "Critical alerts", fields: [
      { key: "severity", label: "Severity", type: "select", options: ["low", "medium", "high", "critical"], required: true },
      { key: "source", label: "Source", required: true },
      { key: "details", label: "Alert details", type: "textarea", required: true },
      { key: "status", label: "Status", type: "select", options: ["open", "acknowledged", "resolved"], required: true },
      { key: "resolution_note", label: "Resolution note", type: "textarea" },
    ] },
    "feature-announcements": { schema: "operations", table: "feature_announcements", label: "Feature announcements", fields: [
      { key: "audience", label: "Audience", type: "select", options: ["all", "staff", "students", "parents", "teachers"], required: true },
      { key: "publish_date", label: "Publish date", type: "date", required: true },
      { key: "expiry_date", label: "Expiry date", type: "date" },
      { key: "content", label: "Announcement", type: "textarea", required: true },
      { key: "status", label: "Status", type: "select", options: ["draft", "published", "archived"], required: true },
    ] },
    "bank-logs": { schema: "finance", table: "bank_statement_lines", label: "Bank statement logs", immutable: true, fields: [
      { key: "bank_account_id", label: "Bank account", type: "select", lookup: "bankAccounts", required: true },
      { key: "transaction_date", label: "Transaction date", type: "date", required: true },
      { key: "description", label: "Description", required: true },
      { key: "reference", label: "Reference" },
      { key: "amount", label: "Amount (+/-)", type: "number", required: true },
    ] },
  },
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
  transport: {
    "transport-requests": { schema: "transport", table: "routes", label: "Routes & stops", fields: [{ key: "name", label: "Route name", required: true }, { key: "start_point", label: "Starting point" }, { key: "end_point", label: "Destination" }, { key: "monthly_fee", label: "Monthly fee", type: "number", required: true }, { key: "vehicle_id", label: "Assigned vehicle", type: "select", lookup: "vehicles" }, { key: "status", label: "Status", type: "select", options: ["active", "inactive", "suspended"] }] },
    "passenger-assignments": { schema: "transport", table: "passenger_assignments", label: "Passenger assignments", fields: [{ key: "student_id", label: "Student", type: "select", lookup: "students", required: true }, { key: "route_id", label: "Route", type: "select", lookup: "routes", required: true }, { key: "vehicle_id", label: "Vehicle", type: "select", lookup: "vehicles", required: true }, { key: "pickup_point", label: "Pickup point" }, { key: "dropoff_point", label: "Drop-off point" }, { key: "status", label: "Assignment status", type: "select", options: ["active", "completed", "cancelled"], required: true }, { key: "notes", label: "Notes", type: "textarea" }] },
  },
  "material-distribution": {
    "approval-history": { schema: "inventory", table: "material_request_approval_history", label: "Request approval history", immutable: true },
    dispositions: { schema: "inventory", table: "material_dispositions", label: "Damaged / lost dispositions", immutable: true, fields: [{ key: "disposition", label: "Disposition decision", type: "select", options: ["repair","write_off","lost_confirmed","returned_to_vendor"], required: true }, { key: "decision_note", label: "Decision note", type: "textarea", required: true }] },
    distribution: { schema: "inventory", table: "material_distributions", label: "Material issue register", immutable: true, fields: [{ key: "distribution_no", label: "Distribution number", required: true }, { key: "student_id", label: "Recipient student", type: "select", lookup: "students", required: true }, { key: "item_id", label: "Material item", type: "select", lookup: "items", required: true }, { key: "request_id", label: "Approved request (optional)", type: "select", lookup: "requests" }, { key: "quantity", label: "Quantity issued", type: "number", required: true }, { key: "issued_on", label: "Issue date", type: "date", required: true }, { key: "reference", label: "Reference" }, { key: "notes", label: "Notes", type: "textarea" }] },
    "items-stock": { schema: "inventory", table: "items", label: "Distribution item catalogue", fields: [{ key: "sku", label: "Item code", required: true }, { key: "name", label: "Item name", required: true }, { key: "category", label: "Category", required: true }, { key: "unit", label: "Unit", required: true }, { key: "reorder_level", label: "Low-stock alert level", type: "number", required: true }, { key: "average_cost", label: "Average unit cost", type: "number" }, { key: "description", label: "Description", type: "textarea" }] },
    requests: { schema: "inventory", table: "material_requests", label: "Student material requests", fields: [{ key: "request_no", label: "Request number", required: true }, { key: "student_id", label: "Student", type: "select", lookup: "students", required: true }, { key: "item_id", label: "Requested item", type: "select", lookup: "items", required: true }, { key: "quantity", label: "Quantity", type: "number", required: true }, { key: "request_date", label: "Request date", type: "date", required: true }, { key: "required_by", label: "Required by", type: "date" }, { key: "reason", label: "Reason", type: "textarea" }] },
    returns: { schema: "inventory", table: "material_returns", label: "Material returns", immutable: true, fields: [{ key: "distribution_id", label: "Issued material", type: "select", lookup: "distributions", required: true }, { key: "quantity", label: "Quantity returned", type: "number", required: true }, { key: "returned_on", label: "Return date", type: "date", required: true }, { key: "condition", label: "Condition", type: "select", options: ["good","damaged","lost"], required: true }, { key: "notes", label: "Notes", type: "textarea" }] },
  },
  "admin-service": { "service-requests": { schema: "admin_service", table: "requests", label: "Service requests" } },
  resources: { documents: { schema: "resources", table: "documents", label: "Documents" } },
  communications: { messages: { schema: "communications", table: "messages", label: "Messages" } },
  alumni: { records: { schema: "alumni", table: "records", label: "Alumni records" } },
};


const INTERNAL_FIELD_PATTERN = /(^id$|_id$|^school_id$|^created_at$|^updated_at$|^deleted_at$)/i;
const ACTOR_ATTRIBUTION_FIELDS = new Set(["created_by", "uploaded_by", "requested_by", "approved_by", "reviewed_by", "assigned_by", "collected_by", "actor_id", "decided_by", "reported_by", "issued_by", "returned_by", "published_by"]);
const UUID_VALUE_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isInternalField(key: string) {
  return INTERNAL_FIELD_PATTERN.test(key) || ACTOR_ATTRIBUTION_FIELDS.has(key);
}

function isUuidValue(value: unknown): boolean {
  return typeof value === "string" && UUID_VALUE_PATTERN.test(value.trim());
}

function toDisplayValue(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (isUuidValue(value)) return null;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    const items = value.map(toDisplayValue).filter((item): item is string => item !== null);
    return items.length ? items.join(", ") : null;
  }
  if (typeof value === "object") {
    const visible = Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => !isInternalField(key))
        .map(([key, item]) => [key, toDisplayValue(item)])
        .filter((entry): entry is [string, string] => entry[1] !== null),
    );
    return Object.keys(visible).length ? Object.entries(visible).map(([key, item]) => `${key.replaceAll("_", " ")}: ${item}`).join(" · ") : null;
  }
  return null;
}

function getDisplayEntries(row: RowData) {
  return Object.entries(row)
    .filter(([key]) => !isInternalField(key))
    .map(([key, value]) => ({ key, value: toDisplayValue(value) }))
    .filter((entry): entry is { key: string; value: string } => entry.value !== null);
}

function formatFieldLabel(key: string) {
  return key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getRecordHeading(entries: ReturnType<typeof getDisplayEntries>, fallback: string) {
  const heading = entries.find(({ key }) => /^(title|name|full_name|student_name|book_title|code|student_code|reference_no|request_number)$/i.test(key));
  return heading?.value ?? `${fallback.replace(/s$/i, "")} record`;
}

function PageHeading({ module, page }: { module: ModuleConfig; page: ModulePageConfig }) {
  return <div className="flex flex-wrap items-start justify-between gap-4">
    <div className="flex items-start gap-3"><Link to="/app" className="mt-1 rounded-md border p-2 text-muted-foreground hover:bg-muted" aria-label="Back to dashboard"><ArrowLeft className="size-4" /></Link><div><p className="text-xs font-medium text-muted-foreground">{module.title} / {page.title}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{page.title}</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{module.description}</p></div></div>
    <span className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-xs text-muted-foreground"><FileText className="size-4" /> Supabase workspace</span>
  </div>;
}

function GenericModulePageView({ module, page, schoolId }: { module: ModuleConfig; page: ModulePageConfig; schoolId: string }) {
  const resource = resources[module.slug]?.[page.slug];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- bank account lookup is outside the generated Finance type set.
  const db = supabase as any;
  const access = useSchoolPermissions(schoolId);
  const canView = access.can(page.permissionKey as never);
  const canCreate = access.can(page.permissionKey.replace(/\.view$/, ".create") as never);
  const canUpdate = access.can(page.permissionKey.replace(/\.view$/, ".update") as never);
  const canDelete = access.can(page.permissionKey.replace(/\.view$/, ".delete") as never);
  const canReviewStudents = access.can(SCHOOL_PERMISSIONS.studentReviewManage);
  const [rows, setRows] = useState<RowData[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [json, setJson] = useState("{}");
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [lookups, setLookups] = useState<Record<string, { value: string; label: string }[]>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!resource || !schoolId || access.loading || !canView) return;
    setLoading(true);
    setError("");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- module schema/table names are runtime registry entries.
    const client = (supabase as any).schema(resource.schema).from(resource.table);
    const from = pageIndex * MODULE_PAGE_SIZE;
    const { data, error: queryError, count } = await client.select("*", { count: "exact" })
      .eq("school_id", schoolId)
      .order("id", { ascending: true })
      .range(from, from + MODULE_PAGE_SIZE - 1);
    if (queryError) setError(queryError.message);
    else {
      let nextRows = (data ?? []) as RowData[];
      setTotalCount(count ?? 0);
      setHasMore((from + nextRows.length) < (count ?? 0));
      if (resource.schema === "inventory" && ["material_distributions","material_requests","material_returns","material_request_approval_history","material_dispositions"].includes(resource.table) && nextRows.length) {
        const studentIds = [...new Set(nextRows.map((row) => String(row.student_id ?? "")).filter(Boolean))];
        const itemIds = [...new Set(nextRows.map((row) => String(row.item_id ?? "")).filter(Boolean))];
        const distributionIds = [...new Set(nextRows.map((row) => String(row.distribution_id ?? "")).filter(Boolean))];
        const requestIds = [...new Set(nextRows.map((row) => String(row.request_id ?? "")).filter(Boolean))];
        const actorIds = [...new Set(nextRows.flatMap((row) => [row.actor_id,row.decided_by,row.reported_by]).map((value) => String(value ?? "")).filter(Boolean))];
        const [studentsResult, itemsResult, distributionsResult, requestsResult, actorsResult] = await Promise.all([
          studentIds.length ? supabase.schema("people").from("students").select("id,student_code,first_name,last_name").eq("school_id", schoolId).in("id", studentIds) : Promise.resolve({ data: [], error: null }),
          itemIds.length ? supabase.schema("inventory").from("items").select("id,name,sku").eq("school_id", schoolId).in("id", itemIds) : Promise.resolve({ data: [], error: null }),
          distributionIds.length ? db.schema("inventory").from("material_distributions").select("id,distribution_no").eq("school_id", schoolId).in("id", distributionIds) : Promise.resolve({ data: [], error: null }),
          requestIds.length ? db.schema("inventory").from("material_requests").select("id,request_no").eq("school_id", schoolId).in("id", requestIds) : Promise.resolve({ data: [], error: null }),
          actorIds.length ? supabase.schema("identity").from("profiles").select("id,full_name").in("id", actorIds) : Promise.resolve({ data: [], error: null }),
        ]);
        if (studentsResult.error) setError(studentsResult.error.message);
        if (itemsResult.error) setError(itemsResult.error.message);
        const studentNames = new Map((studentsResult.data ?? []).map((v) => [v.id, [v.student_code, [v.first_name,v.last_name].filter(Boolean).join(" ")].filter(Boolean).join(" · ")]));
        const itemNames = new Map((itemsResult.data ?? []).map((v) => [v.id, (v.sku ? v.sku + " · " : "") + v.name]));
        const distributionNames = new Map((distributionsResult.data ?? []).map((v: { id: string; distribution_no: string }) => [v.id, v.distribution_no]));
        const requestNames = new Map((requestsResult.data ?? []).map((v: { id: string; request_no: string }) => [v.id, v.request_no]));
        const actorNames = new Map((actorsResult.data ?? []).map((v) => [v.id, v.full_name || "School staff"]));
        nextRows = nextRows.map((row) => ({ ...row, student: studentNames.get(String(row.student_id)) ?? null, item: itemNames.get(String(row.item_id)) ?? null, distribution: distributionNames.get(String(row.distribution_id)) ?? null, request: requestNames.get(String(row.request_id)) ?? null, actor: actorNames.get(String(row.actor_id)) ?? null, decided_by_name: actorNames.get(String(row.decided_by)) ?? null, reported_by_name: actorNames.get(String(row.reported_by)) ?? null }));
      }
      if (resource.table === "bank_statement_lines" && nextRows.length) {
        const accountIds = [...new Set(nextRows.map((row) => String(row.bank_account_id ?? "")).filter(Boolean))];
        const { data: accounts, error: accountError } = await db.schema("finance").from("bank_accounts").select("id,account_name,bank_name").eq("school_id", schoolId).in("id", accountIds);
        if (accountError) setError(accountError.message);
        const names = new Map((accounts ?? []).map((account: { id: string; account_name: string; bank_name: string | null }) => [account.id, account.account_name + (account.bank_name ? " · " + account.bank_name : "")]));
        nextRows = nextRows.map((row) => ({ ...row, bank_account_name: names.get(String(row.bank_account_id)) ?? "Bank account" }));
      }
      setRows(nextRows);
    }
    const next: Record<string, { value: string; label: string }[]> = {};
    for (const key of [...new Set((resource.fields ?? []).map((field) => field.lookup).filter(Boolean))]) {
      if (key === "bookCopies") {
        const { data: values, error } = await supabase.schema("library").from("book_copies").select("id,accession_no,status").eq("school_id", schoolId).eq("status", "available").limit(500);
        if (error) setError(error.message);
        next.bookCopies = (values ?? []).map((v) => ({ value: v.id, label: v.accession_no + " · " + v.status }));
      } else if (key === "students") {
        const { data: values, error } = await supabase.schema("people").from("students").select("id,student_code,first_name,last_name").eq("school_id", schoolId).eq("status", "active").limit(1000);
        if (error) setError(error.message);
        next.students = (values ?? []).map((v) => ({ value: v.id, label: v.student_code + " · " + [v.first_name, v.last_name].filter(Boolean).join(" ") }));
      } else if (key === "vehicles") {
        const { data: values, error } = await supabase.schema("transport").from("vehicles").select("id,registration_no,vehicle_type").eq("school_id", schoolId).eq("status", "active").limit(300);
        if (error) setError(error.message);
        next.vehicles = (values ?? []).map((v) => ({ value: v.id, label: v.registration_no + (v.vehicle_type ? " · " + v.vehicle_type : "") }));
      } else if (key === "routes") {
        const { data: values, error } = await supabase.schema("transport").from("routes").select("id,name,vehicle_id").eq("school_id", schoolId).eq("status", "active").limit(300);
        if (error) setError(error.message);
        next.routes = (values ?? []).map((v) => ({ value: v.id, label: v.name }));
      } else if (key === "items") {
        const { data: values, error } = await supabase.schema("inventory").from("items").select("id,sku,name,unit").eq("school_id", schoolId).eq("is_active", true).limit(1000);
        if (error) setError(error.message);
        next.items = (values ?? []).map((v) => ({ value: v.id, label: (v.sku ? v.sku + " · " : "") + v.name + " (" + v.unit + ")" }));
      } else if (key === "requests") {
        const { data: values, error } = await db.schema("inventory").from("material_requests").select("id,request_no,student_id,item_id,quantity").eq("school_id", schoolId).eq("status", "approved").order("request_date", { ascending: false }).limit(500);
        if (error) setError(error.message);
        next.requests = (values ?? []).map((v: { id: string; request_no: string; quantity: number }) => ({ value: v.id, label: v.request_no + " · qty " + v.quantity }));
      } else if (key === "distributions") {
        const { data: values, error } = await db.schema("inventory").from("material_distributions").select("id,distribution_no,student_id,item_id,quantity,returned_quantity").eq("school_id", schoolId).order("issued_on", { ascending: false }).limit(500);
        if (error) setError(error.message);
        next.distributions = (values ?? []).filter((v: { quantity: number; returned_quantity: number }) => Number(v.quantity) > Number(v.returned_quantity)).map((v: { id: string; distribution_no: string; quantity: number; returned_quantity: number }) => ({ value: v.id, label: v.distribution_no + " · outstanding " + (Number(v.quantity) - Number(v.returned_quantity)) }));
      } else if (key === "bankAccounts") {
        const { data: values, error } = await db.schema("finance").from("bank_accounts").select("id,account_name,bank_name").eq("school_id", schoolId).limit(300);
        if (error) setError(error.message);
        next.bankAccounts = (values ?? []).map((v: { id: string; account_name: string; bank_name: string | null }) => ({ value: v.id, label: v.account_name + (v.bank_name ? " · " + v.bank_name : "") }));
      }
    }
    setLookups(next);
    setLoading(false);
  }, [resource, schoolId, access.loading, canView, db, pageIndex]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load performs the asynchronous table request.
  useEffect(() => { void load(); }, [load]);

  const visibleRows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(needle));
  }, [rows, search]);

  function beginEdit(row: RowData) {
    const draft = Object.fromEntries(
      Object.entries(row).filter(([key, value]) => !isInternalField(key) && !isUuidValue(value)),
    );
    setJson(JSON.stringify(draft, null, 2));
    setDraft(Object.fromEntries((resource?.fields ?? []).map((field) => [field.key, row[field.key] ?? ""])));
    setEditingId(row.id);
    setNotice("");
  }

  function resetEditor() {
    setJson("{}");
    setDraft({});
    setEditingId(null);
  }

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!resource || !schoolId) return;
    if (editingId ? !canUpdate : !canCreate) { setError("You do not have permission to save this record."); return; }
    let payload: Record<string, unknown>;
    if (resource.fields?.length) {
      payload = {};
      for (const field of resource.fields) {
        if (isStudentWorkflowField(field.key)) continue;
        const value = draft[field.key] == null ? "" : String(draft[field.key]).trim();
        if (field.required && !value) { setError(field.label + " is required."); return; }
        if (!value) continue;
        if (field.type === "number") {
          const parsed = Number(value);
          if (!Number.isFinite(parsed) || (parsed < 0 && resource.table !== "bank_statement_lines")) { setError(field.label + " must be a valid number."); return; }
          payload[field.key] = parsed;
        } else payload[field.key] = value;
      }
      if (resource.table === "loans" && String(payload.due_at ?? "") < String(payload.issued_at ?? "")) { setError("Due date cannot be before issue date."); return; }
      if (resource.table === "stock_movements" && Number(payload.quantity) <= 0) { setError("Movement quantity must be greater than zero."); return; }
    } else {
      try {
        payload = JSON.parse(json) as Record<string, unknown>;
        if (!payload || Array.isArray(payload) || typeof payload !== "object") throw new Error("Enter a JSON object.");
        for (const key of Object.keys(payload)) if (isInternalField(key)) delete payload[key];
      } catch (parseError) {
        setError(parseError instanceof Error ? parseError.message : "Invalid JSON.");
        return;
      }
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
    if (!resource || !schoolId || resource.immutable || !canDelete || !window.confirm("Delete this record? This cannot be undone.")) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- module schema/table names are runtime registry entries.
    const client = (supabase as any).schema(resource.schema).from(resource.table);
    const { error: deleteError } = await client.delete().eq("id", id).eq("school_id", schoolId);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Record deleted."); await load(); }
  }

  function isStudentWorkflowField(key: string) {
    if (resource?.table === "student_service_applications") return ["status","reviewed_by","reviewed_at","review_note"].includes(key);
    if (resource?.table === "student_sibling_links") return ["verification_status","verified_by","verified_at"].includes(key);
    if (resource?.table === "student_profile_update_requests") return ["status","requested_by","reviewed_by","reviewed_at","review_note"].includes(key);
    return false;
  }

  async function decideStudentWorkflow(row: RowData, decision: "approved" | "rejected") {
    if (!resource || !schoolId || !canReviewStudents) return;
    const isSibling = resource.table === "student_sibling_links";
    const note = window.prompt(decision === "approved" ? "Review note (optional):" : "Rejection reason (required):", "");
    if (note === null) return;
    if (decision === "rejected" && !note.trim()) { setError("A rejection reason is required."); return; }
    setSaving(true);
    setError("");
    let result: { error: { message: string } | null };
    if (resource.table === "student_service_applications") {
      result = await db.rpc("review_student_service_application", {
        p_school_id: schoolId, p_application_id: row.id, p_decision: decision, p_review_note: note.trim() || null,
      });
    } else if (isSibling) {
      result = await db.rpc("verify_student_sibling_link", {
        p_school_id: schoolId, p_link_id: row.id, p_decision: decision === "approved" ? "verified" : "rejected", p_review_note: note.trim() || null,
      });
    } else {
      result = await db.rpc("review_student_profile_update_request", {
        p_school_id: schoolId, p_request_id: row.id, p_decision: decision, p_review_note: note.trim() || null,
      });
    }
    setSaving(false);
    if (result.error) setError(result.error.message);
    else { setNotice(isSibling ? (decision === "approved" ? "Sibling link verified." : "Sibling link rejected.") : "Student request " + decision + "."); await load(); }
  }

  async function decideRequest(row: RowData, status: "approved" | "rejected") {
    const note = window.prompt(status === "approved" ? "Approval note (optional):" : "Rejection reason (required):", "");
    if (note === null) return;
    if (status === "rejected" && !note.trim()) { setError("A rejection reason is required."); return; }
    const { error: decisionError } = await db.schema("inventory").from("material_requests")
      .update({ status, decision_note: note.trim() || null }).eq("school_id", schoolId).eq("id", row.id).eq("status", "submitted");
    if (decisionError) setError(decisionError.message);
    else { setNotice("Request " + status + "."); await load(); }
  }

  async function resolveDisposition(row: RowData) {
    const decision = String(draft.disposition ?? "");
    const note = String(draft.decision_note ?? "").trim();
    if (!decision || !note) { setError("Choose a disposition and enter a decision note."); return; }
    const { error: decisionError } = await db.schema("inventory").from("material_dispositions")
      .update({ status: "resolved", disposition: decision, decision_note: note }).eq("school_id", schoolId).eq("id", row.id).eq("status", "pending");
    if (decisionError) setError(decisionError.message);
    else { setNotice("Disposition recorded."); resetEditor(); await load(); }
  }

  function printSlip(row: RowData, kind: "issue" | "return") {
    const safe = (value: unknown) => {
      const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
      return String(value ?? "").replace(/[&<>"']/g, (char) => escapes[char] ?? char);
    };
    const title = kind === "issue" ? "Material issue slip" : "Material return slip";
    const fields = Object.entries(row).filter(([key, value]) => !isInternalField(key) && value != null && !isUuidValue(value))
      .map(([key, value]) => "<tr><th>" + safe(formatFieldLabel(key)) + "</th><td>" + safe(value) + "</td></tr>").join("");
    const popup = window.open("", "_blank", "width=800,height=700");
    if (!popup) { setError("Allow pop-ups to print this slip."); return; }
    popup.document.write("<!doctype html><html><head><title>" + title + "</title><style>body{font:14px Arial,sans-serif;padding:32px;color:#111}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{border:1px solid #ccc;padding:10px;text-align:left}th{width:32%;background:#f5f5f5}.sign{display:flex;justify-content:space-between;margin-top:80px}</style></head><body><h1>" + title + "</h1><p>EduNex · " + safe(module.title) + "</p><table>" + fields + "</table><div class='sign'><span>Received by: __________________</span><span>Authorized by: __________________</span></div><script>window.onload=()=>window.print()</script></body></html>");
    popup.document.close();
  }

  if (access.loading) return <p className="p-8 text-sm text-muted-foreground">Checking page permissions...</p>;
  if (!canView) return <section className="rounded-lg border bg-card p-8 text-center"><h3 className="font-semibold">Access restricted</h3><p className="mt-1 text-sm text-muted-foreground">Your assigned school roles do not grant access to this page.</p></section>;

  return <div className="space-y-6">
    <PageHeading module={module} page={page} />
    {resource ? <>
      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Total records</p><p className="mt-2 text-2xl font-semibold tabular-nums">{totalCount}</p></article>
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Data source</p><p className="mt-2 text-sm font-semibold">{resource.schema}.{resource.table}</p></article>
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Workspace scope</p><p className="mt-2 text-sm font-semibold">Current school only</p></article>
      </section>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <section className="min-w-0 overflow-hidden rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="text-sm font-semibold">{resource.label}</h3><p className="mt-1 text-xs text-muted-foreground">Records are filtered by school_id and protected by Supabase RLS.</p></div><button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs hover:bg-muted"><RefreshCw className="size-3.5" />Refresh</button></div>
          <div className="border-b p-3"><div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={search} onChange={(event) => { setSearch(event.target.value); setPageIndex(0); }} placeholder="Search this page..." className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></div></div>
          {error && <p role="alert" className="m-3 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">{error}</p>}
          {notice && <p className="m-3 rounded-md border bg-muted p-3 text-xs">{notice}</p>}
          <div className="divide-y">
            {loading ? <p className="p-8 text-center text-sm text-muted-foreground">Loading records...</p> : visibleRows.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No records found for this school.</p> : visibleRows.map((row) => {
              const entries = getDisplayEntries(row);
              const heading = getRecordHeading(entries, resource.label);
              return <article key={row.id} className="flex items-start justify-between gap-3 p-4">
                <div className="min-w-0 flex-1 space-y-3">
                  <h4 className="truncate text-sm font-semibold text-foreground">{heading}</h4>
                  {entries.length > 0 ? <dl className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
                    {entries.filter(({ key }) => !/^(title|name|full_name|student_name|book_title|code|student_code|reference_no|request_number)$/i.test(key)).map(({ key, value }) => <div key={key} className="min-w-0">
                      <dt className="text-[11px] font-medium capitalize text-muted-foreground">{formatFieldLabel(key)}</dt>
                      <dd className="break-words text-xs text-foreground">{value}</dd>
                    </div>)}
                  </dl> : <p className="text-xs text-muted-foreground">No displayable details.</p>}
                </div>
                {(resource.table === "material_distributions" || resource.table === "material_returns") && <button type="button" onClick={() => printSlip(row, resource.table === "material_distributions" ? "issue" : "return")} className="rounded-md border px-2 py-1 text-xs hover:bg-muted">Print slip</button>}
                {canReviewStudents && resource.table === "student_service_applications" && row.status === "pending" && <div className="flex shrink-0 gap-1"><button type="button" onClick={() => void decideStudentWorkflow(row,"approved")} className="rounded-md border px-2 py-1 text-xs hover:bg-muted">Approve</button><button type="button" onClick={() => void decideStudentWorkflow(row,"rejected")} className="rounded-md border px-2 py-1 text-xs text-destructive hover:bg-destructive/10">Reject</button></div>}
                {canReviewStudents && resource.table === "student_sibling_links" && row.verification_status === "pending" && <div className="flex shrink-0 gap-1"><button type="button" onClick={() => void decideStudentWorkflow(row,"approved")} className="rounded-md border px-2 py-1 text-xs hover:bg-muted">Verify</button><button type="button" onClick={() => void decideStudentWorkflow(row,"rejected")} className="rounded-md border px-2 py-1 text-xs text-destructive hover:bg-destructive/10">Reject</button></div>}
                {canReviewStudents && resource.table === "student_profile_update_requests" && row.status === "pending" && <div className="flex shrink-0 gap-1"><button type="button" onClick={() => void decideStudentWorkflow(row,"approved")} className="rounded-md border px-2 py-1 text-xs hover:bg-muted">Approve</button><button type="button" onClick={() => void decideStudentWorkflow(row,"rejected")} className="rounded-md border px-2 py-1 text-xs text-destructive hover:bg-destructive/10">Reject</button></div>}
                {resource.table === "material_requests" && row.status === "submitted" && canUpdate && <div className="flex shrink-0 gap-1"><button type="button" onClick={() => void decideRequest(row,"approved")} className="rounded-md border px-2 py-1 text-xs hover:bg-muted">Approve</button><button type="button" onClick={() => void decideRequest(row,"rejected")} className="rounded-md border px-2 py-1 text-xs text-destructive hover:bg-destructive/10">Reject</button></div>}
                {resource.table === "material_dispositions" && row.status === "pending" && canUpdate && <button type="button" onClick={() => { setDraft({ disposition: "", decision_note: "" }); setEditingId(row.id); setError(""); }} className="rounded-md border px-2 py-1 text-xs hover:bg-muted">Resolve</button>}
                {!resource.immutable && (canUpdate || canDelete) && <div className="flex shrink-0 gap-1">
                  {canUpdate && resource.table !== "material_dispositions" && resource.table !== "student_service_applications" && resource.table !== "student_profile_update_requests" && <button type="button" onClick={() => beginEdit(row)} className="rounded-md border p-2 hover:bg-muted" aria-label="Edit record"><Pencil className="size-3.5" /></button>}
                  {canDelete && <button type="button" onClick={() => void deleteRecord(row.id)} className="rounded-md border p-2 text-destructive hover:bg-destructive/10" aria-label="Delete record"><Trash2 className="size-3.5" /></button>}
                </div>}
              </article>;
            })}
          </div>
        <div className="flex items-center justify-between border-t p-3">
            <span className="text-xs text-muted-foreground">Page {pageIndex + 1} · {rows.length} shown · {totalCount} total</span>
            <div className="flex gap-2">
              <button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={pageIndex === 0 || loading} onClick={() => setPageIndex((current) => Math.max(0, current - 1))}>Previous</button>
              <button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={!hasMore || loading} onClick={() => setPageIndex((current) => current + 1)}>Next</button>
            </div>
          </div>
          </section>
        {(resource.table === "material_dispositions" ? Boolean(editingId && canUpdate) : resource.table === "material_request_approval_history" ? false : (canCreate || (editingId && canUpdate))) && <section className="rounded-lg border bg-card p-4">
          <div className="mb-3 flex items-center justify-between"><div><h3 className="text-sm font-semibold">{editingId ? "Edit record" : "Create record"}</h3><p className="mt-1 text-xs text-muted-foreground">Enter the record fields as JSON. school_id is assigned automatically.</p></div>{editingId && <button type="button" onClick={resetEditor} className="rounded-md border p-2 hover:bg-muted" aria-label="Cancel edit"><X className="size-4" /></button>}</div>
          <form onSubmit={(event) => void saveRecord(event)} className="space-y-3">
            {resource.fields?.length ? resource.fields.filter((field) => !isStudentWorkflowField(field.key)).map((field) => <label key={field.key} className="block space-y-1.5 text-sm font-medium">{field.label}
              {field.type === "textarea" ? <textarea value={String(draft[field.key] ?? "")} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} rows={3} className="w-full rounded-md border bg-background px-3 py-2 font-normal" /> :
                field.type === "select" ? <select required={field.required} value={String(draft[field.key] ?? "")} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-normal"><option value="">Select...</option>{(field.options ?? lookups[field.lookup ?? ""]?.map((item) => item.value + "|" + item.label) ?? []).map((option) => { const [value, label] = option.includes("|") ? option.split("|", 2) : [option, option]; return <option key={value} value={value}>{label}</option>; })}</select> :
                <input required={field.required} type={field.type ?? "text"} step={field.type === "number" ? "any" : undefined} value={String(draft[field.key] ?? "")} onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3 font-normal" />}
            </label>) : <textarea value={json} onChange={(event) => setJson(event.target.value)} rows={16} spellCheck={false} className="w-full rounded-md border bg-background p-3 font-mono text-xs outline-none focus:ring-2 focus:ring-ring" aria-label="Record JSON" />}
            {resource.table === "material_dispositions" && editingId ? <button type="button" onClick={() => void resolveDisposition(rows.find((row) => row.id === editingId) ?? ({ id: editingId } as RowData))} disabled={saving} className="inline-flex h-9 w-full items-center justify-center rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground">Save disposition</button> : <button type="submit" disabled={saving || !schoolId || Boolean(resource.immutable && editingId)} className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-60"><Plus className="size-4" />{saving ? "Saving..." : editingId ? "Save changes" : "Create record"}</button>}
            {resource.immutable && <p className="text-xs text-muted-foreground">{resource.table === "bank_statement_lines" ? "Bank statement lines are append-only. Use Accounts → Reconciliation to match or correct statement entries." : "Ledger entries are append-only. Correct mistakes with a compensating entry; edit and delete are disabled."}</p>}
          </form>
        </section>}
      </div>
    </> : <section className="rounded-lg border bg-card p-8 text-center"><FileText className="mx-auto size-8 text-muted-foreground" /><h3 className="mt-3 text-sm font-semibold">Data connection pending</h3><p className="mx-auto mt-1 max-w-xl text-xs text-muted-foreground">This page blueprint is ready. Its dedicated workflow and table mapping will be connected in a later module slice.</p></section>}
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>Permission key: <code className="rounded bg-muted px-1.5 py-1">{page.permissionKey}</code></span><Link to="/app" className="inline-flex items-center gap-1 hover:text-foreground">Dashboard <ArrowUpRight className="size-3" /></Link></div>
  </div>;
}

const operationalPages: Record<string, string[]> = {
  transport: ["fuel", "maintenance", "reports", "settings"],
  "material-distribution": ["reports", "settings"],
};

export default function ModulePageView(props: { module: ModuleConfig; page: ModulePageConfig; schoolId: string }) {
  if (props.module.slug === "communications") {
    return <CommunicationsPage schoolId={props.schoolId} pageSlug={props.page.slug} />;
  }
  if (props.module.slug === "resources") {
    return <ResourcesWorkspacePage schoolId={props.schoolId} pageSlug={props.page.slug} />;
  }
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
