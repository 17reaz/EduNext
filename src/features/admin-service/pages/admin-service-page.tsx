import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { useConfirmDialog, usePromptDialog } from "@/components/ui/confirm-dialog-provider";
import { supabase } from "@/lib/supabase/client";

type Service = {
  id: string; service_code: string; name: string; description: string | null;
  category: string; default_fee: number; requires_approval: boolean; estimated_days: number; is_active: boolean;
};
type CollectionRequestLabel = { id: string; request_no: string; title: string; requester_name: string | null; fee_amount: number; status: string; collected_amount: number; outstanding_amount: number };
type ServiceRequest = {
  id: string; request_no: string; service_id: string | null; title: string; description: string | null;
  requester_name: string | null; requester_contact: string | null; requested_for: string;
  status: string; priority: string; due_date: string | null; fee_amount: number;
  created_at: string; completed_at: string | null; assigned_to: string | null;
  approver_id: string | null; approval_status: string; approved_by: string | null;
  approved_at: string | null; approval_note: string | null;
};
type Collection = {
  id: string; request_id: string; receipt_no: string; amount: number; payment_method: string;
  transaction_reference: string | null; status: string; collected_at: string; reversal_reason: string | null;
};
type RequestEvent = {
  id: string; request_id: string; event_type: string; from_status: string | null;
  to_status: string | null; note: string | null; created_at: string;
};
type Settings = {
  allow_external_requesters: boolean; default_priority: string;
  require_collection_before_completion: boolean;
};
type StaffUser = { user_id: string; full_name: string; employee_code: string; designation: string | null };
type SlaAlert = { id: string; request_id: string; alert_type: "due_soon" | "overdue"; due_date: string; acknowledged_at: string | null };
type Props = { schoolId: string; pageSlug: string };

const ADMIN_SERVICE_PAGE_SIZE = 50;
const emptyRequest = {
  service_id: "", requester_name: "", requester_contact: "", requested_for: "other",
  priority: "normal", due_date: "", description: "",
};
const money = (amount: number) => new Intl.NumberFormat("en-BD", {
  style: "currency", currency: "BDT", maximumFractionDigits: 2,
}).format(Number(amount) || 0);
const readable = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function AdminServicePage({ schoolId, pageSlug }: Props) {
  const confirmDialog = useConfirmDialog();
  const promptDialog = usePromptDialog();
  // Supabase custom schemas are registered at runtime and are not yet in generated Database types.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = useMemo(() => (supabase as any).schema("admin_service"), []);
  const access = useSchoolPermissions(schoolId);
  const [services, setServices] = useState<Service[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [requestPage, setRequestPage] = useState(0);
  const [collectionPage, setCollectionPage] = useState(0);
  const [eventPage, setEventPage] = useState(0);
  const [requestTotal, setRequestTotal] = useState(0);
  const [collectionTotal, setCollectionTotal] = useState(0);
  const [eventTotal, setEventTotal] = useState(0);
  const [dashboardSummary, setDashboardSummary] = useState({ total_requests: 0, awaiting_action: 0, collected_total: 0, outstanding_total: 0 });
  const [collectionRequestLabels, setCollectionRequestLabels] = useState<CollectionRequestLabel[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [events, setEvents] = useState<RequestEvent[]>([]);
  const [staff, setStaff] = useState<StaffUser[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [slaAlerts, setSlaAlerts] = useState<SlaAlert[]>([]);
  const [settings, setSettings] = useState<Settings>({
    allow_external_requesters: true, default_priority: "normal",
    require_collection_before_completion: false,
  });
  const [requestDraft, setRequestDraft] = useState(emptyRequest);
  const [priorityTouched, setPriorityTouched] = useState(false);
  const [collectionDraft, setCollectionDraft] = useState({
    request_id: "", amount: "", payment_method: "cash", transaction_reference: "", notes: "",
  });
  const [serviceDraft, setServiceDraft] = useState({
    id: "", service_code: "", name: "", description: "", category: "General",
    default_fee: "0", requires_approval: false, estimated_days: "3", is_active: true,
  });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedRequest, setSelectedRequest] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const permissionKeys = access.permissions;
  const canView = permissionKeys.some((key) => [
    "admin-service.service_requests.view", "admin-service.overview.view",
    "admin-service.view", "admin-service.manage.manage",
    "admin-service.collections.view", "admin-service.settings.view",
  ].includes(key));
  const canViewRequestDetails = permissionKeys.some((key) => [
    "admin-service.service_requests.view", "admin-service.overview.view",
    "admin-service.view", "admin-service.manage.manage",
  ].includes(key));
  const canCreate = permissionKeys.some((key) => [
    "admin-service.create", "admin-service.create.create", "admin-service.manage.manage",
  ].includes(key));
  const canUpdate = permissionKeys.some((key) => [
    "admin-service.update", "admin-service.update.update", "admin-service.manage.manage",
  ].includes(key));
  const load = useCallback(async () => {
    if (!schoolId || !canView) { setLoading(false); return; }
    setLoading(true);
    setError("");
    const { data: authData } = await supabase.auth.getUser();
    setCurrentUserId(authData.user?.id ?? null);
    if (canViewRequestDetails) await db.rpc("generate_sla_alerts", { p_school_id: schoolId });
    const [serviceResult, requestResult, collectionResult, eventResult, settingsResult, staffResult, alertResult, requestLabelResult, summaryResult] = await Promise.all([
      (canViewRequestDetails || permissionKeys.includes("admin-service.settings.view"))
        ? db.from("service_catalogue").select("id,service_code,name,description,category,default_fee,requires_approval,estimated_days,is_active").eq("school_id", schoolId).order("name")
        : Promise.resolve({ data: [], error: null }),
      canViewRequestDetails
        ? db.from("requests").select("id,request_no,service_id,title,description,requester_name,requester_contact,requested_for,status,priority,due_date,fee_amount,created_at,completed_at,assigned_to,approver_id,approval_status,approved_by,approved_at,approval_note",{count:"exact"}).eq("school_id", schoolId).order("created_at", { ascending: false }).order("id",{ascending:false}).range(requestPage*ADMIN_SERVICE_PAGE_SIZE,(requestPage+1)*ADMIN_SERVICE_PAGE_SIZE-1)
        : Promise.resolve({ data: [], error: null, count: 0 }),
      db.from("collections").select("id,request_id,receipt_no,amount,payment_method,transaction_reference,status,collected_at,reversal_reason",{count:"exact"}).eq("school_id", schoolId).order("collected_at", { ascending: false }).order("id",{ascending:false}).range(collectionPage*ADMIN_SERVICE_PAGE_SIZE,(collectionPage+1)*ADMIN_SERVICE_PAGE_SIZE-1),
      canViewRequestDetails
        ? (selectedRequest
          ? db.from("request_events").select("id,request_id,event_type,from_status,to_status,note,created_at",{count:"exact"}).eq("school_id", schoolId).eq("request_id",selectedRequest).order("created_at", { ascending: false }).order("id",{ascending:false}).range(eventPage*ADMIN_SERVICE_PAGE_SIZE,(eventPage+1)*ADMIN_SERVICE_PAGE_SIZE-1)
          : db.from("request_events").select("id,request_id,event_type,from_status,to_status,note,created_at",{count:"exact"}).eq("school_id", schoolId).order("created_at", { ascending: false }).order("id",{ascending:false}).range(eventPage*ADMIN_SERVICE_PAGE_SIZE,(eventPage+1)*ADMIN_SERVICE_PAGE_SIZE-1))
        : Promise.resolve({ data: [], error: null, count: 0 }),
      canViewRequestDetails || permissionKeys.includes("admin-service.settings.view")
        ? db.from("school_settings").select("settings").eq("school_id", schoolId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      canViewRequestDetails
        ? supabase.rpc("get_admin_service_staff", { p_school_id: schoolId })
        : Promise.resolve({ data: [], error: null }),
      canViewRequestDetails
        ? db.from("sla_alerts").select("id,request_id,alert_type,due_date,acknowledged_at").eq("school_id", schoolId).is("acknowledged_at", null).order("due_date").limit(100)
        : Promise.resolve({ data: [], error: null }),
      !canViewRequestDetails && permissionKeys.includes("admin-service.collections.view") && pageSlug === "collections"
        ? (supabase as unknown as {
          rpc: (functionName: string, args: { p_school_id: string }) => Promise<{
            data: CollectionRequestLabel[] | null;
            error: { message: string } | null;
          }>;
        }).rpc("get_admin_service_collection_request_labels", { p_school_id: schoolId })
        : Promise.resolve({ data: [], error: null }),
      (supabase as unknown as {
        rpc: (functionName: string, args: { p_school_id: string }) => Promise<{
          data: typeof dashboardSummary | null;
          error: { message: string } | null;
        }>;
      }).rpc("get_admin_service_dashboard_summary", { p_school_id: schoolId }),
    ]);
    const failed = [serviceResult, requestResult, collectionResult, eventResult, settingsResult, summaryResult].find((result) => result.error);
    if (failed?.error) setError(failed.error.message);
    setServices((serviceResult.data ?? []) as Service[]);
    setRequests((requestResult.data ?? []) as ServiceRequest[]);
    setRequestTotal(requestResult.count ?? 0);
    setCollectionTotal(collectionResult.count ?? 0);
    setEventTotal(eventResult.count ?? 0);
    if (summaryResult.data) setDashboardSummary(summaryResult.data as typeof dashboardSummary);
    setCollectionRequestLabels((requestLabelResult.data ?? []) as CollectionRequestLabel[]);
    setCollections((collectionResult.data ?? []) as Collection[]);
    setEvents((eventResult.data ?? []) as RequestEvent[]);
    setStaff((staffResult.data ?? []) as StaffUser[]);
    setSlaAlerts((alertResult.data ?? []) as SlaAlert[]);
    if (settingsResult.data?.settings) {
      setSettings((current) => ({ ...current, ...(settingsResult.data.settings as Partial<Settings>) }));
    }
    setLoading(false);
  }, [schoolId, canView, db, requestPage, collectionPage, eventPage, selectedRequest]);

  useEffect(() => { void Promise.resolve().then(() => load()); }, [load]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reset the activity pagination when the selected request changes.
  useEffect(() => { setEventPage(0); }, [selectedRequest]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronize the default priority after remote settings load.
    if (!priorityTouched) setRequestDraft((current) => ({ ...current, priority: settings.default_priority || "normal" }));
  }, [settings.default_priority, priorityTouched]);

  const serviceById = useMemo(() => new Map(services.map((service) => [service.id, service])), [services]);
  const requestById = useMemo(() => new Map(
    [...requests, ...collectionRequestLabels].map((request) => [request.id, request]),
  ), [requests, collectionRequestLabels]);
  const filteredRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((request) => {
      const matchesStatus = statusFilter === "all" || request.status === statusFilter;
      const matchesQuery = !query || [
        request.request_no, request.title, request.requester_name, request.requester_contact,
      ].some((value) => (value ?? "").toLowerCase().includes(query));
      return matchesStatus && matchesQuery;
    });
  }, [requests, search, statusFilter]);

  const collectedFor = (requestId: string) => Number(collectionRequestLabels.find((item) => item.id === requestId)?.collected_amount ?? 0);
  const totalCollected = Number(dashboardSummary.collected_total ?? 0);
  const outstanding = Number(dashboardSummary.outstanding_total ?? 0);
  const pendingCount = Number(dashboardSummary.awaiting_action ?? 0);
  const pageTitle = pageSlug === "collections" ? "Collections" : pageSlug === "settings" ? "Settings" : "Service requests";

  async function run(action: () => Promise<{ error: { message: string } | null }>, success: string) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await action();
      if (result.error) throw new Error(result.error.message);
      setNotice(success);
      await load();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "The action could not be completed.");
    } finally {
      setSaving(false);
    }
  }

  async function createRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;
    const service = serviceById.get(requestDraft.service_id);
    if (!service || !requestDraft.requester_name.trim()) {
      setError("Select a service and enter the requester name.");
      return;
    }
    if (!settings.allow_external_requesters && ["visitor", "other"].includes(requestDraft.requested_for)) {
      setError("External requesters are disabled in Admin Service settings.");
      return;
    }
    await run(async () => db.from("requests").insert({
      school_id: schoolId,
      service_id: service.id,
      title: service.name,
      description: requestDraft.description.trim() || null,
      requester_name: requestDraft.requester_name.trim(),
      requester_contact: requestDraft.requester_contact.trim() || null,
      requested_for: requestDraft.requested_for,
      priority: requestDraft.priority,
      due_date: requestDraft.due_date || null,
      fee_amount: Number(service.default_fee) || 0,
      status: service.requires_approval ? "waiting" : "open",
    }), "Service request created.");
    setRequestDraft({ ...emptyRequest, priority: settings.default_priority || "normal" });
    setPriorityTouched(false);
  }

  async function assignToMe(request: ServiceRequest) {
    if (!canUpdate) return;
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data.user) {
      setError(userError?.message || "Sign in again to assign this request.");
      return;
    }
    await run(async () => db.from("requests").update({
      assigned_to: data.user.id, updated_at: new Date().toISOString(),
    }).eq("school_id", schoolId).eq("id", request.id), "Request assigned to you.");
  }

  async function assignStaff(request: ServiceRequest, field: "assigned_to" | "approver_id", userId: string) {
    if (!canUpdate) return;
    await run(async () => db.from("requests").update({ [field]: userId || null, updated_at: new Date().toISOString() }).eq("school_id", schoolId).eq("id", request.id), field === "approver_id" ? "Approver updated." : "Staff assignment updated.");
  }

  async function decideApproval(request: ServiceRequest, decision: "approved" | "rejected") {
    const currentUser = (await supabase.auth.getUser()).data.user?.id;
    if (!canUpdate && request.approver_id !== currentUser) return;
    const note = await promptDialog({ title: decision === "rejected" ? "Reason for rejection" : "Approval note", message: decision === "rejected" ? "Enter a reason for rejecting this request." : "Add an optional note for the approval record.", placeholder: "Enter note", required: decision === "rejected", confirmLabel: decision === "rejected" ? "Reject request" : "Approve request" });
    if (note === null) return;
    if (decision === "rejected" && !note.trim()) { setError("A rejection reason is required."); return; }
    await run(async () => { const { error } = await db.rpc("decide_request_approval", { p_school_id: schoolId, p_request_id: request.id, p_decision: decision, p_note: note.trim() || null }); return { error }; }, decision === "approved" ? "Request approved." : "Request rejected.");
  }

  async function acknowledgeAlert(alert: SlaAlert) {
    await run(async () => db.from("sla_alerts").update({ acknowledged_at: new Date().toISOString() }).eq("school_id", schoolId).eq("id", alert.id), "SLA alert acknowledged.");
  }

  function exportCsv(kind: "requests" | "collections") {
    const rows = kind === "requests" ? filteredRequests.map((request) => ({ request_no: request.request_no, title: request.title, requester: request.requester_name ?? "", status: request.status, priority: request.priority, due_date: request.due_date ?? "", fee_bdt: request.fee_amount, paid_bdt: collectedFor(request.id), assigned_to: staff.find((member) => member.user_id === request.assigned_to)?.full_name ?? "", approval_status: request.approval_status ?? "" })) : collections.map((item) => ({ receipt_no: item.receipt_no, request_no: requestById.get(item.request_id)?.request_no ?? "", amount_bdt: item.amount, payment_method: item.payment_method, status: item.status, transaction_reference: item.transaction_reference ?? "", collected_at: item.collected_at, reversal_reason: item.reversal_reason ?? "" }));
    if (!rows.length) { setNotice("There are no rows to export."); return; }
    const columns = Object.keys(rows[0]);
    const cell = (value: unknown) => { const raw = String(value ?? ""); const safe = ["=", "+", "-", "@"].some((prefix) => raw.startsWith(prefix)) ? "'" + raw : raw; return `"${safe.replaceAll('"','""')}"`; };
    const csv = [columns.join(","), ...rows.map((row) => columns.map((key) => cell(row[key as keyof typeof row])).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = `admin-service-${kind}-${new Date().toISOString().slice(0,10)}.csv`; link.click(); URL.revokeObjectURL(url);
  }

  function printReceipt(item: Collection) {
    const request = requestById.get(item.request_id);
    const safe = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
    const popup = window.open("", "_blank", "width=760,height=800");
    if (!popup) { setError("Allow pop-ups to print the receipt."); return; }
    popup.document.write(`<!doctype html><html><head><title>${safe(item.receipt_no)}</title><style>body{font:14px Arial,sans-serif;color:#111;padding:36px;max-width:680px;margin:auto}h1{font-size:22px}.muted{color:#555}.line{border-top:1px solid #ddd;margin:22px 0}dl{display:grid;grid-template-columns:180px 1fr;gap:12px}dt{color:#555}dd{margin:0;font-weight:600}.amount{font-size:26px;font-weight:700;margin:24px 0}@media print{button{display:none}}</style></head><body><h1>Payment receipt</h1><p class="muted">Admin Service · School copy</p><div class="line"></div><dl><dt>Receipt number</dt><dd>${safe(item.receipt_no)}</dd><dt>Request number</dt><dd>${safe(request?.request_no ?? "—")}</dd><dt>Requester</dt><dd>${safe(request?.requester_name ?? "—")}</dd><dt>Service</dt><dd>${safe(request?.title ?? "—")}</dd><dt>Payment method</dt><dd>${safe(readable(item.payment_method))}</dd><dt>Transaction reference</dt><dd>${safe(item.transaction_reference ?? "—")}</dd><dt>Date</dt><dd>${safe(new Date(item.collected_at).toLocaleString())}</dd><dt>Status</dt><dd>${safe(readable(item.status))}</dd></dl><p class="amount">${safe(money(Number(item.amount)))}</p><p class="muted">Thank you. Keep this receipt for your records.</p><div class="line"></div><button onclick="window.print()">Print receipt</button></body></html>`);
    popup.document.close();
  }

  async function updateStatus(request: ServiceRequest, status: string) {
    if (!canUpdate) return;
    if (status === "completed" && settings.require_collection_before_completion &&
      Number(request.fee_amount) > collectedFor(request.id)) {
      setError("This school requires full collection before a request can be completed.");
      return;
    }
    await run(async () => db.from("requests").update({
      status, completed_at: status === "completed" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("school_id", schoolId).eq("id", request.id), "Request status updated.");
  }

  async function collectPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) return;
    const amount = Number(collectionDraft.amount);
    const request = collectionRequestLabels.find((item) => item.id === collectionDraft.request_id);
    if (!request || !Number.isFinite(amount) || amount <= 0) {
      setError("Select a request and enter a valid amount greater than zero.");
      return;
    }
    if (amount > Math.max(0, Number(request.outstanding_amount)) + 0.0001) {
      setError("The collection cannot exceed the outstanding service fee.");
      return;
    }
    await run(async () => db.from("collections").insert({
      school_id: schoolId, request_id: request.id, amount,
      payment_method: collectionDraft.payment_method,
      transaction_reference: collectionDraft.transaction_reference.trim() || null,
      notes: collectionDraft.notes.trim() || null,
    }), "Payment collected. Receipt number generated.");
    setCollectionDraft({ request_id: "", amount: "", payment_method: "cash", transaction_reference: "", notes: "" });
  }

  async function reverseCollection(item: Collection, status: "void" | "refunded") {
    if (!canUpdate || !(await confirmDialog({ title: "Confirm receipt " + status + "?", message: "Receipt " + item.receipt_no + " will be " + status + ".", confirmLabel: status === "void" ? "Void receipt" : "Refund receipt", destructive: true }))) return;
    const reason = await promptDialog({ title: "Reason for " + status, message: "Enter a reason for this receipt action.", placeholder: "Reason", required: true, confirmLabel: "Continue" });
    if (!reason?.trim()) return;
    await run(async () => db.from("collections").update({
      status, reversal_reason: reason.trim(), reversed_at: new Date().toISOString(),
    }).eq("school_id", schoolId).eq("id", item.id), "Receipt " + status + ".");
  }

  function editService(service: Service) {
    setServiceDraft({
      id: service.id, service_code: service.service_code, name: service.name,
      description: service.description ?? "", category: service.category,
      default_fee: String(service.default_fee), requires_approval: service.requires_approval,
      estimated_days: String(service.estimated_days), is_active: service.is_active,
    });
  }

  async function saveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate && !serviceDraft.id) return;
    if (!canUpdate && serviceDraft.id) return;
    const payload = {
      service_code: serviceDraft.service_code.trim().toUpperCase(),
      name: serviceDraft.name.trim(), description: serviceDraft.description.trim() || null,
      category: serviceDraft.category.trim() || "General",
      default_fee: Number(serviceDraft.default_fee), requires_approval: serviceDraft.requires_approval,
      estimated_days: Number(serviceDraft.estimated_days), is_active: serviceDraft.is_active,
      updated_at: new Date().toISOString(),
    };
    if (!payload.service_code || !payload.name || !Number.isFinite(payload.default_fee) ||
      payload.default_fee < 0 || !Number.isInteger(payload.estimated_days) ||
      payload.estimated_days < 0 || payload.estimated_days > 365) {
      setError("Enter a service code, name, non-negative fee and valid turnaround days.");
      return;
    }
    await run(async () => serviceDraft.id
      ? db.from("service_catalogue").update(payload).eq("school_id", schoolId).eq("id", serviceDraft.id)
      : db.from("service_catalogue").insert({ ...payload, school_id: schoolId }),
    serviceDraft.id ? "Service updated." : "Service added.");
    setServiceDraft({ id: "", service_code: "", name: "", description: "", category: "General", default_fee: "0", requires_approval: false, estimated_days: "3", is_active: true });
  }

  async function toggleService(service: Service) {
    if (!canUpdate) return;
    await run(async () => db.from("service_catalogue").update({
      is_active: !service.is_active, updated_at: new Date().toISOString(),
    }).eq("school_id", schoolId).eq("id", service.id), "Service availability updated.");
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canUpdate) return;
    await run(async () => db.from("school_settings").upsert({
      school_id: schoolId, settings, updated_by: (await supabase.auth.getUser()).data.user?.id ?? null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "school_id" }), "Admin Service settings saved.");
  }

  if (access.loading || loading) return <div className="rounded-lg border bg-card p-8 text-sm text-muted-foreground">Loading Admin Service...</div>;
  if (!canView) return <div className="rounded-lg border bg-card p-8 text-sm text-muted-foreground">You do not have permission to view Admin Service.</div>;

  return <section className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Administration / Admin Service</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">{pageTitle}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Manage school service requests, approvals, payments and service configuration.</p>
      </div>
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => exportCsv(pageSlug === "collections" ? "collections" : "requests")} className="rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted">Export CSV</button><button type="button" onClick={() => void load()} disabled={loading} className="rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted disabled:opacity-50">Refresh</button></div>
    </header>

    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}

    {slaAlerts.length > 0 && <section className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">SLA reminders</h3><p className="text-xs text-muted-foreground">Requests due today/tomorrow or already overdue.</p></div><span className="text-xs font-medium">{slaAlerts.length} pending</span></div><div className="mt-3 divide-y">{slaAlerts.map((alert) => <div key={alert.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span><strong>{requestById.get(alert.request_id)?.request_no ?? "Request"}</strong> · {alert.alert_type === "overdue" ? "Overdue" : "Due soon"} · {alert.due_date}</span><button type="button" onClick={() => void acknowledgeAlert(alert)} className="text-xs text-primary hover:underline">Acknowledge</button></div>)}</div></section>}

    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Total requests</p><p className="mt-2 text-2xl font-semibold tabular-nums">{requestTotal}</p></article>
      <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Awaiting action</p><p className="mt-2 text-2xl font-semibold tabular-nums">{pendingCount}</p></article>
      <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Collected</p><p className="mt-2 text-2xl font-semibold tabular-nums">{money(totalCollected)}</p></article>
      <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Outstanding</p><p className="mt-2 text-2xl font-semibold tabular-nums">{money(outstanding)}</p></article>
    </div>

    {pageSlug === "service-requests" && <>
      {canCreate && <form onSubmit={(event) => void createRequest(event)} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="space-y-1 text-sm"><span className="font-medium">Service *</span><select required value={requestDraft.service_id} onChange={(event) => setRequestDraft((current) => ({ ...current, service_id: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3"><option value="">Choose service</option>{services.filter((service) => service.is_active).map((service) => <option key={service.id} value={service.id}>{service.name} · {money(Number(service.default_fee))}</option>)}</select></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Requester name *</span><input required value={requestDraft.requester_name} onChange={(event) => setRequestDraft((current) => ({ ...current, requester_name: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Contact</span><input value={requestDraft.requester_contact} onChange={(event) => setRequestDraft((current) => ({ ...current, requester_contact: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Requested for</span><select value={requestDraft.requested_for} onChange={(event) => setRequestDraft((current) => ({ ...current, requested_for: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3">{["student","parent","staff",...(settings.allow_external_requesters ? ["visitor","other"] : [])].map((value) => <option key={value} value={value}>{readable(value)}</option>)}</select></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Priority</span><select value={requestDraft.priority} onChange={(event) => { setPriorityTouched(true); setRequestDraft((current) => ({ ...current, priority: event.target.value })); }} className="h-10 w-full rounded-md border bg-background px-3">{["low","normal","high","urgent"].map((value) => <option key={value} value={value}>{readable(value)}</option>)}</select></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Due date</span><input type="date" value={requestDraft.due_date} onChange={(event) => setRequestDraft((current) => ({ ...current, due_date: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        <label className="space-y-1 text-sm sm:col-span-2"><span className="font-medium">Request details</span><textarea rows={2} value={requestDraft.description} onChange={(event) => setRequestDraft((current) => ({ ...current, description: event.target.value }))} className="w-full rounded-md border bg-background px-3 py-2" /></label>
        <div className="flex items-end"><button disabled={saving || services.every((service) => !service.is_active)} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : "Create request"}</button></div>
      </form>}

      <div className="flex flex-wrap gap-2">
        <input aria-label="Search service requests" placeholder="Search request no, requester..." value={search} onChange={(event) => setSearch(event.target.value)} className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm sm:max-w-sm" />
        <select aria-label="Filter request status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm"><option value="all">All statuses</option>{["open","in_progress","waiting","completed","rejected","cancelled","closed"].map((value) => <option key={value} value={value}>{readable(value)}</option>)}</select>
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-4 py-3">Request</th><th className="px-4 py-3">Requester</th><th className="px-4 py-3">Priority</th><th className="px-4 py-3">Fee / paid</th><th className="px-4 py-3">Due</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr></thead>
          <tbody className="divide-y">{filteredRequests.map((request) => <tr key={request.id} className="align-top">
            <td className="px-4 py-3"><p className="font-medium">{request.request_no}</p><p className="text-xs text-muted-foreground">{request.title}</p><button type="button" onClick={() => setSelectedRequest(selectedRequest === request.id ? "" : request.id)} className="mt-1 text-xs text-primary hover:underline">{selectedRequest === request.id ? "Hide activity" : "View activity"}</button></td>
            <td className="px-4 py-3"><p>{request.requester_name || "—"}</p><p className="text-xs text-muted-foreground">{request.requester_contact || readable(request.requested_for)}</p></td>
            <td className="px-4 py-3">{readable(request.priority)}</td>
            <td className="px-4 py-3"><p>{money(Number(request.fee_amount))}</p><p className="text-xs text-muted-foreground">Paid {money(collectedFor(request.id))}</p></td>
            <td className="px-4 py-3">{request.due_date || "—"}</td>
            <td className="px-4 py-3"><span className="rounded-full border px-2 py-1 text-xs">{readable(request.status)}</span></td>
            <td className="px-4 py-3"><div className="flex flex-col items-start gap-2"><select aria-label={"Update status for " + request.request_no} disabled={!canUpdate || saving} value={request.status} onChange={(event) => void updateStatus(request, event.target.value)} className="h-9 rounded-md border bg-background px-2 text-xs"><option value={request.status}>{readable(request.status)}</option>{["open","in_progress","waiting","completed","rejected","cancelled","closed"].filter((value) => value !== request.status).map((value) => <option key={value} value={value}>{readable(value)}</option>)}</select>{canUpdate && <><button type="button" onClick={() => void assignToMe(request)} className="text-xs text-primary hover:underline">Assign to me</button><select aria-label={"Assign staff for " + request.request_no} disabled={saving} value={request.assigned_to ?? ""} onChange={(event) => void assignStaff(request,"assigned_to",event.target.value)} className="h-8 w-full rounded-md border bg-background px-2 text-xs"><option value="">Unassigned</option>{staff.map((member) => <option key={member.user_id} value={member.user_id}>{member.full_name} · {member.employee_code}</option>)}</select>{request.approval_status !== "approved" && request.approval_status !== "rejected" && <select aria-label={"Assign approver for " + request.request_no} disabled={saving} value={request.approver_id ?? ""} onChange={(event) => void assignStaff(request,"approver_id",event.target.value)} className="h-8 w-full rounded-md border bg-background px-2 text-xs"><option value="">No approver</option>{staff.map((member) => <option key={member.user_id} value={member.user_id}>{member.full_name} · {member.employee_code}</option>)}</select>}</>}{request.approval_status === "pending" && (canUpdate || request.approver_id === currentUserId) && <div className="flex w-full gap-2"><button type="button" onClick={() => void decideApproval(request,"approved")} className="text-xs text-emerald-700 hover:underline">Approve</button><button type="button" onClick={() => void decideApproval(request,"rejected")} className="text-xs text-destructive hover:underline">Reject</button></div>}</div></td>
          </tr>)}
          {filteredRequests.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-muted-foreground">No service requests found. Create a request or change the filters.</td></tr>}</tbody>
        </table></div>
        {selectedRequest && <div className="border-t bg-muted/20 p-4"><h3 className="text-sm font-semibold">Request activity · {requestById.get(selectedRequest)?.request_no}</h3><div className="mt-3 space-y-2">{events.filter((event) => event.request_id === selectedRequest).map((event) => <div key={event.id} className="flex flex-wrap justify-between gap-2 text-xs"><span>{readable(event.event_type)}{event.from_status && event.to_status ? " · " + readable(event.from_status) + " → " + readable(event.to_status) : event.note ? " · " + event.note : ""}</span><time className="text-muted-foreground">{new Date(event.created_at).toLocaleString()}</time></div>)}{events.every((event) => event.request_id !== selectedRequest) && <p className="text-xs text-muted-foreground">No activity recorded yet.</p>}<div className="mt-3 flex items-center justify-between"><span className="text-xs text-muted-foreground">Page {eventPage+1} · {eventTotal} activity events</span><div className="flex gap-2"><button type="button" className="rounded-md border px-2 py-1 text-xs disabled:opacity-50" disabled={eventPage===0||saving} onClick={()=>setEventPage((v)=>Math.max(0,v-1))}>Previous</button><button type="button" className="rounded-md border px-2 py-1 text-xs disabled:opacity-50" disabled={(eventPage+1)*ADMIN_SERVICE_PAGE_SIZE>=eventTotal||saving} onClick={()=>setEventPage((v)=>v+1)}>Next</button></div></div></div></div>}
      </div>
    </>}

    {pageSlug === "collections" && <>
      {canCreate && <form onSubmit={(event) => void collectPayment(event)} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 xl:grid-cols-5">
        <label className="space-y-1 text-sm xl:col-span-2"><span className="font-medium">Service request *</span><select required value={collectionDraft.request_id} onChange={(event) => setCollectionDraft((current) => ({ ...current, request_id: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3"><option value="">Choose request</option>{collectionRequestLabels.filter((request) => ["open","in_progress"].includes(request.status) && Number(request.outstanding_amount) > 0).map((request) => <option key={request.id} value={request.id}>{request.request_no} · {request.title} · Due {money(Number(request.outstanding_amount))}</option>)}</select></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Amount *</span><input required min="0.01" step="0.01" type="number" value={collectionDraft.amount} onChange={(event) => setCollectionDraft((current) => ({ ...current, amount: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Payment method</span><select value={collectionDraft.payment_method} onChange={(event) => setCollectionDraft((current) => ({ ...current, payment_method: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3">{["cash","bank_transfer","card","mobile_banking","cheque","other"].map((value) => <option key={value} value={value}>{readable(value)}</option>)}</select></label>
        <label className="space-y-1 text-sm"><span className="font-medium">Transaction reference</span><input value={collectionDraft.transaction_reference} onChange={(event) => setCollectionDraft((current) => ({ ...current, transaction_reference: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        <label className="space-y-1 text-sm sm:col-span-2 xl:col-span-4"><span className="font-medium">Notes</span><input value={collectionDraft.notes} onChange={(event) => setCollectionDraft((current) => ({ ...current, notes: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
        <div className="flex items-end"><button disabled={saving || collectionRequestLabels.length === 0} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : "Record collection"}</button></div>
      </form>}
      <div className="overflow-hidden rounded-lg border bg-card"><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-4 py-3">Receipt</th><th className="px-4 py-3">Request</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr></thead><tbody className="divide-y">
        {collections.map((item) => <tr key={item.id}><td className="px-4 py-3 font-medium"><button type="button" onClick={() => printReceipt(item)} className="text-primary hover:underline">{item.receipt_no}</button></td><td className="px-4 py-3">{requestById.get(item.request_id)?.request_no || "—"}<p className="text-xs text-muted-foreground">{requestById.get(item.request_id)?.title || "Service request"}</p></td><td className="px-4 py-3">{money(Number(item.amount))}</td><td className="px-4 py-3">{readable(item.payment_method)}</td><td className="px-4 py-3">{new Date(item.collected_at).toLocaleDateString()}</td><td className="px-4 py-3">{readable(item.status)}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => printReceipt(item)} className="text-xs text-primary hover:underline">Print</button>{item.status === "collected" && canUpdate && <><button type="button" onClick={() => void reverseCollection(item,"void")} className="text-xs text-destructive hover:underline">Void</button><button type="button" onClick={() => void reverseCollection(item,"refunded")} className="text-xs text-destructive hover:underline">Refund</button></>}{item.status !== "collected" && <span className="text-xs text-muted-foreground">{item.reversal_reason || "—"}</span>}</div></td></tr>)}
        {collections.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No collections recorded yet.</td></tr>}
      </tbody></table></div></div>
    </>}

    {pageSlug === "settings" && <>
      <form onSubmit={(event) => void saveService(event)} className="space-y-3 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Service catalogue</h3><p className="text-xs text-muted-foreground">Configure the services your school provides and their standard fees.</p></div>{serviceDraft.id && <button type="button" onClick={() => setServiceDraft({ id: "", service_code: "", name: "", description: "", category: "General", default_fee: "0", requires_approval: false, estimated_days: "3", is_active: true })} className="text-xs text-muted-foreground hover:underline">Cancel edit</button>}</div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="space-y-1 text-sm"><span className="font-medium">Code *</span><input required disabled={Boolean(serviceDraft.id)} value={serviceDraft.service_code} onChange={(event) => setServiceDraft((current) => ({ ...current, service_code: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium">Service name *</span><input required value={serviceDraft.name} onChange={(event) => setServiceDraft((current) => ({ ...current, name: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium">Category</span><input value={serviceDraft.category} onChange={(event) => setServiceDraft((current) => ({ ...current, category: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium">Default fee (BDT)</span><input type="number" min="0" step="0.01" value={serviceDraft.default_fee} onChange={(event) => setServiceDraft((current) => ({ ...current, default_fee: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="space-y-1 text-sm"><span className="font-medium">Turnaround days</span><input type="number" min="0" max="365" value={serviceDraft.estimated_days} onChange={(event) => setServiceDraft((current) => ({ ...current, estimated_days: event.target.value }))} className="h-10 w-full rounded-md border bg-background px-3" /></label>
          <label className="flex items-center gap-2 pt-5 text-sm"><input type="checkbox" checked={serviceDraft.requires_approval} onChange={(event) => setServiceDraft((current) => ({ ...current, requires_approval: event.target.checked }))} /> Requires approval</label>
          <label className="flex items-center gap-2 pt-5 text-sm"><input type="checkbox" checked={serviceDraft.is_active} onChange={(event) => setServiceDraft((current) => ({ ...current, is_active: event.target.checked }))} /> Available for requests</label>
          <div className="flex items-end"><button disabled={saving || (!canCreate && !serviceDraft.id) || (!canUpdate && Boolean(serviceDraft.id))} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{serviceDraft.id ? "Save service" : "Add service"}</button></div>
          <label className="space-y-1 text-sm sm:col-span-2 xl:col-span-4"><span className="font-medium">Description</span><textarea rows={2} value={serviceDraft.description} onChange={(event) => setServiceDraft((current) => ({ ...current, description: event.target.value }))} className="w-full rounded-md border bg-background px-3 py-2" /></label>
        </div>
      </form>
      <div className="overflow-hidden rounded-lg border bg-card"><div className="overflow-x-auto"><table className="w-full min-w-[700px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Service</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Fee</th><th className="px-4 py-3">Approval</th><th className="px-4 py-3">Availability</th><th className="px-4 py-3">Action</th></tr></thead><tbody className="divide-y">
        {services.map((service) => <tr key={service.id}><td className="px-4 py-3 font-mono text-xs">{service.service_code}</td><td className="px-4 py-3"><p className="font-medium">{service.name}</p><p className="text-xs text-muted-foreground">{service.description || "—"}</p></td><td className="px-4 py-3">{service.category}</td><td className="px-4 py-3">{money(Number(service.default_fee))}</td><td className="px-4 py-3">{service.requires_approval ? "Required" : "Not required"}</td><td className="px-4 py-3">{service.is_active ? "Active" : "Inactive"}</td><td className="px-4 py-3"><div className="flex gap-2">{canUpdate && <button type="button" onClick={() => editService(service)} className="text-xs text-primary hover:underline">Edit</button>}{canUpdate && <button type="button" onClick={() => void toggleService(service)} className="text-xs text-muted-foreground hover:underline">{service.is_active ? "Disable" : "Enable"}</button>}</div></td></tr>)}
        {services.length === 0 && <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No services configured.</td></tr>}
      </tbody></table></div></div>

      <form onSubmit={(event) => void saveSettings(event)} className="space-y-4 rounded-lg border bg-card p-4">
        <div><h3 className="font-semibold">Request and collection rules</h3><p className="text-xs text-muted-foreground">School-level operational defaults.</p></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.allow_external_requesters} onChange={(event) => setSettings((current) => ({ ...current, allow_external_requesters: event.target.checked }))} /> Allow requests from visitors and external requesters</label>
        <label className="space-y-1 text-sm"><span className="font-medium">Default priority</span><select value={settings.default_priority} onChange={(event) => setSettings((current) => ({ ...current, default_priority: event.target.value }))} className="h-10 w-full max-w-xs rounded-md border bg-background px-3">{["low","normal","high","urgent"].map((value) => <option key={value} value={value}>{readable(value)}</option>)}</select></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.require_collection_before_completion} onChange={(event) => setSettings((current) => ({ ...current, require_collection_before_completion: event.target.checked }))} /> Require full service fee collection before completion</label>
        <button disabled={!canUpdate || saving} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving ? "Saving..." : "Save settings"}</button>
      </form>
    </>}
  <div className="flex items-center justify-between border-t p-3"><span className="text-xs text-muted-foreground">Page {requestPage+1} · {requestTotal} total</span><div className="flex gap-2"><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={requestPage===0||saving} onClick={()=>setRequestPage((v)=>Math.max(0,v-1))}>Previous</button><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={(requestPage+1)*ADMIN_SERVICE_PAGE_SIZE>=requestTotal||saving} onClick={()=>setRequestPage((v)=>v+1)}>Next</button></div></div><div className="flex items-center justify-between border-t p-3"><span className="text-xs text-muted-foreground">Page {collectionPage+1} · {collectionTotal} total</span><div className="flex gap-2"><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={collectionPage===0||saving} onClick={()=>setCollectionPage((v)=>Math.max(0,v-1))}>Previous</button><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={(collectionPage+1)*ADMIN_SERVICE_PAGE_SIZE>=collectionTotal||saving} onClick={()=>setCollectionPage((v)=>v+1)}>Next</button></div></div></section>;
}
