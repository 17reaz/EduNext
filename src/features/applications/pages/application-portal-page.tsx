import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, CheckCircle2, GraduationCap, Send } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import type { Tables, TablesInsert } from "@/lib/supabase/database.types";
import ApplicationFormBuilder from "@/features/applications/components/application-form-builder";

type AppType = "student" | "teacher" | "staff" | "alumni";
type Portal = {
  school_id: string; school_name: string; slug: string; logo_url: string | null; address: string | null; phone: string | null;
  is_published: boolean; student_enabled: boolean; teacher_enabled: boolean; staff_enabled: boolean; alumni_enabled: boolean;
  welcome_message: string | null; instructions: string | null; form_fields: Record<string, unknown>;
  classes: { id: string; name: string }[];
};
type Submission = { id: string; application_no: string; application_type: AppType; full_name: string; email: string | null; phone: string | null; status: string; payload: Record<string, unknown>; review_note: string | null; created_at: string };
type DocumentRow = Pick<Tables<"application_documents">,"id"|"submission_id"|"file_name"|"document_type"|"size_bytes"|"storage_path">;
type NotificationRow = Pick<Tables<"application_notification_logs">,"id"|"submission_id"|"channel"|"recipient"|"status"|"subject"|"message_body"|"idempotency_key"|"error_message"|"created_at">;

const types: { id: AppType; title: string; description: string }[] = [
  { id: "student", title: "Student admission", description: "Apply for admission to a class." },
  { id: "teacher", title: "Teacher application", description: "Apply for a teaching position." },
  { id: "staff", title: "Staff application", description: "Apply for a non-teaching position." },
  { id: "alumni", title: "Alumni registration", description: "Reconnect with your school community." },
];
const statusLabel = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const inputClass = "h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring";
const fieldClass = "space-y-1.5 text-sm font-medium";

function PublicApplication({ portal, type }: { portal: Portal; type: AppType }) {
  const [form, setForm] = useState<Record<string, string>>({ full_name: "", email: "", phone: "", date_of_birth: "", gender: "", father_name: "", mother_name: "", guardian_name: "", guardian_phone: "", applied_class_id: "", previous_school: "", present_address: "", position: "", qualification: "", experience: "", passing_year: "", last_class: "", last_roll: "", batch_name: "", city: "", public_profile: "false", message: "" });
  const [honeypot, setHoneypot] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ id: string; application_no: string; documents_uploaded?: number; upload_warning?: string } | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [documentType, setDocumentType] = useState("certificate");
  const config = types.find((item) => item.id === type)!;
  const set = (key: string, value: string) => setForm((old) => ({ ...old, [key]: value }));
  const common = ["full_name", "email", "phone"];
  const fields: Record<AppType, string[]> = {
    student: [...common, "date_of_birth", "gender", "father_name", "mother_name", "guardian_name", "guardian_phone", "applied_class_id", "previous_school", "present_address", "message"],
    teacher: [...common, "date_of_birth", "gender", "position", "qualification", "experience", "present_address", "message"],
    staff: [...common, "date_of_birth", "gender", "position", "qualification", "experience", "present_address", "message"],
    alumni: [...common, "passing_year", "batch_name", "last_class", "last_roll", "city", "present_address", "position", "public_profile", "message"],
  };
  const labels: Record<string, string> = { full_name: "Full name", email: "Email address", phone: "Mobile number", date_of_birth: "Date of birth", gender: "Gender", father_name: "Father's name", mother_name: "Mother's name", guardian_name: "Guardian's name", guardian_phone: "Guardian's phone", applied_class_id: "Applying for class", previous_school: "Previous school", present_address: "Address", position: type === "alumni" ? "Current occupation" : "Position applied for", qualification: "Education / qualification", experience: "Work experience", passing_year: "Year of passing", batch_name: "Batch / graduation group", city: "City", public_profile: "Show my profile in the public alumni directory", last_class: "Last attended class", last_roll: "Last student roll", message: "Additional information" };
  const customFields = Array.isArray(portal.form_fields[type]) ? portal.form_fields[type] as { key: string; label: string; type?: string; options?: string[]; required?: boolean; enabled?: boolean }[] : [];
  const visibleFields = [...fields[type], ...customFields.filter((field) => field.enabled !== false).map((field) => field.key).filter((key) => !fields[type].includes(key))];
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const payload = Object.fromEntries(visibleFields.map((key) => [key, form[key] || ""]));
    const { data, error: submitError } = await supabase.rpc("submit_public_application", { p_school_slug: portal.slug, p_application_type: type, p_payload: payload, p_honeypot: honeypot });
    if (submitError) { setBusy(false); setError(submitError.message); return; }
    const submitted = data as { id: string; application_no: string; upload_token: string };
    let documentsUploaded = 0; let uploadWarning = "";
    for (const file of selectedFiles) {
      const formData = new FormData(); formData.append("submission_id", submitted.id); formData.append("upload_token", submitted.upload_token); formData.append("document_type", documentType); formData.append("file", file);
      const { error: uploadError } = await supabase.functions.invoke("upload-public-application-document", { body: formData });
      if (uploadError) uploadWarning = uploadError.message; else documentsUploaded += 1;
    }
    const { error: notificationError } = await supabase.functions.invoke("application-notification-dispatch", { body: { submission_id: submitted.id, event: "application_submitted", upload_token: submitted.upload_token } });
    if (notificationError && !uploadWarning) uploadWarning = "Application saved, but notification delivery could not be confirmed.";
    setBusy(false);
    setResult({ id: submitted.id, application_no: submitted.application_no, documents_uploaded: documentsUploaded, upload_warning: uploadWarning });
  }
  if (result) return <div className="rounded-xl border bg-card p-8 text-center"><CheckCircle2 className="mx-auto size-12 text-emerald-600" /><h2 className="mt-4 text-xl font-semibold">Application received</h2><p className="mt-2 text-sm text-muted-foreground">Keep this application number to track your status.</p><p className="mt-4 rounded-lg bg-muted p-4 font-mono text-lg font-semibold">{result.application_no}</p>{result.documents_uploaded ? <p className="mt-2 text-sm text-emerald-700">{result.documents_uploaded} document(s) uploaded successfully.</p> : null}{result.upload_warning && <p className="mt-2 text-xs text-amber-700">{result.upload_warning}</p>}<Link className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline" to={`/application-status/${portal.slug}`}>Track application <ArrowRight className="size-4" /></Link></div>;
  return <section className="rounded-xl border bg-card p-5 sm:p-7">
    <div className="mb-6"><p className="text-xs font-semibold uppercase tracking-wider text-primary">Application form</p><h2 className="mt-1 text-xl font-semibold">{config.title}</h2><p className="mt-1 text-sm text-muted-foreground">{config.description}</p></div>
    {portal.instructions && <p className="mb-5 rounded-md bg-muted p-3 text-sm">{portal.instructions}</p>}
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <div className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden" aria-hidden="true"><label>Leave this empty<input tabIndex={-1} autoComplete="off" value={honeypot} onChange={(e) => setHoneypot(e.target.value)} /></label></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {visibleFields.map((key) => <label key={key} className={`${fieldClass} ${["present_address","message","qualification","experience"].includes(key) ? "sm:col-span-2" : ""}`}>
          <span>{customFields.find((field) => field.key === key)?.label || labels[key] || key.replaceAll("_", " ")}{(key === "full_name" || customFields.find((field) => field.key === key)?.required) ? " *" : ""}</span>
          {key === "public_profile" ? <input type="checkbox" checked={form[key] === "true"} onChange={(e)=>set(key,e.target.checked?"true":"false")} className="size-4" /> : key === "applied_class_id" ? <select required value={form[key] ?? ""} onChange={(e) => set(key, e.target.value)} className={inputClass}><option value="">Select class</option>{portal.classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          : key === "gender" ? <select value={form[key]} onChange={(e) => set(key, e.target.value)} className={inputClass}><option value="">Select gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select>
          : customFields.find((field) => field.key === key)?.type === "select" ? <select required={!!customFields.find((field)=>field.key===key)?.required} value={form[key] ?? ""} onChange={(e)=>set(key,e.target.value)} className={inputClass}><option value="">Select an option</option>{(customFields.find((field)=>field.key===key)?.options??[]).map((option)=><option key={option} value={option}>{option}</option>)}</select>
          : (customFields.find((field) => field.key === key)?.type === "textarea" || ["present_address","message","qualification","experience"].includes(key)) ? <textarea required={!!customFields.find((field)=>field.key===key)?.required} value={form[key] ?? ""} onChange={(e) => set(key, e.target.value)} rows={3} className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
          : <input required={key === "full_name" || !!customFields.find((field) => field.key === key)?.required} type={key === "email" ? "email" : key === "date_of_birth" ? "date" : (["text","email","tel","number","date"].includes(customFields.find((field) => field.key === key)?.type ?? "") ? customFields.find((field) => field.key === key)?.type : "text")} value={form[key]} onChange={(e) => set(key, e.target.value)} className={inputClass} />}
        </label>)}
      </div>
      <div className="space-y-2 rounded-lg border p-4"><div><p className="text-sm font-semibold">Supporting documents</p><p className="text-xs text-muted-foreground">Upload CV, certificates, photo or other supporting files. PDF/JPG/PNG/WebP · maximum 10 MB per file.</p></div><div className="grid gap-2 sm:grid-cols-[180px_1fr]"><select value={documentType} onChange={(e)=>setDocumentType(e.target.value)} className={inputClass}><option value="cv">CV / Resume</option><option value="certificate">Certificate</option><option value="photo">Photo</option><option value="other">Other document</option></select><input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={(e)=>setSelectedFiles(Array.from(e.target.files ?? []).slice(0,8))} className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-2 file:text-xs" /></div>{selectedFiles.length>0 && <p className="text-xs text-muted-foreground">{selectedFiles.length} file(s) selected: {selectedFiles.map((file)=>file.name).join(", ")}</p>}</div>
      {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      <button disabled={busy} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-60"><Send className="size-4" />{busy ? "Submitting..." : "Submit application"}</button>
      <p className="text-center text-xs text-muted-foreground">Your information is sent securely to {portal.school_name}.</p>
    </form>
  </section>;
}

function TrackApplication({ portal }: { portal: Portal }) {
  const [number, setNumber] = useState(""); const [contact, setContact] = useState("");
  const [result, setResult] = useState<Record<string, string> | null>(null); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function track(event: FormEvent) { event.preventDefault(); setBusy(true); setError(""); setResult(null); const { data, error: e } = await supabase.rpc("track_public_application", { p_school_slug: portal.slug, p_application_no: number, p_contact: contact }); setBusy(false); if (e) setError(e.message); else if (!data) setError("No application matched those details."); else setResult(data as Record<string, string>); }
  return <section className="mx-auto max-w-xl rounded-xl border bg-card p-6"><h2 className="text-xl font-semibold">Track your application</h2><p className="mt-1 text-sm text-muted-foreground">Enter your application number and the email or phone used when applying.</p><form onSubmit={(e) => void track(e)} className="mt-5 space-y-3"><label className={fieldClass}>Application number<input required value={number} onChange={(e) => setNumber(e.target.value)} className={inputClass} placeholder="APP-2026-00001" /></label><label className={fieldClass}>Email or phone<input required value={contact} onChange={(e) => setContact(e.target.value)} className={inputClass} /></label><button disabled={busy} className="h-10 w-full rounded-md bg-primary text-sm font-semibold text-primary-foreground">{busy ? "Checking..." : "Check status"}</button></form>{error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}{result && <div className="mt-5 rounded-lg bg-muted p-4"><p className="font-semibold">{result.full_name}</p><p className="mt-1 text-xs text-muted-foreground">{result.application_no} · {result.application_type}</p><p className="mt-3 text-sm">Status: <strong>{statusLabel(result.status)}</strong></p>{result.review_note && <p className="mt-2 text-sm text-muted-foreground">Note: {result.review_note}</p>}</div>}</section>;
}

export function PublicApplicationPage() {
  const { schoolSlug = "", type: routeType } = useParams();
  const [portal, setPortal] = useState<Portal | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  useEffect(() => { let active = true; void (async () => { const { data, error: e } = await supabase.rpc("get_public_application_portal", { p_school_slug: schoolSlug }); if (!active) return; if (e) setError(e.message); else setPortal(data as Portal | null); setLoading(false); })(); return () => { active = false; }; }, [schoolSlug]);
  const enabled = useMemo(() => portal ? types.filter((item) => portal[`${item.id}_enabled` as keyof Portal] === true) : [], [portal]);
  const selectedType = types.some((item) => item.id === routeType) ? routeType as AppType : null;
  return <main className="min-h-screen bg-muted/30 text-foreground"><header className="border-b bg-background"><div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-4"><Link to="/" className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground"><GraduationCap className="size-5" /></Link><div><p className="font-semibold">{portal?.school_name ?? "School application portal"}</p><p className="text-xs text-muted-foreground">EduNex public applications</p></div><Link to={`/application-status/${schoolSlug}`} className="ml-auto text-sm font-medium text-primary">Track application</Link></div></header><div className="mx-auto max-w-5xl px-5 py-10">
    {loading ? <div className="h-64 animate-pulse rounded-xl bg-muted" /> : error ? <p role="alert" className="rounded-lg border p-6 text-sm text-destructive">{error}</p> : !portal || !portal.is_published ? <div className="rounded-xl border bg-card p-10 text-center"><h1 className="text-xl font-semibold">Applications are not available</h1><p className="mt-2 text-sm text-muted-foreground">This school has not published its public application portal.</p></div> : <>
      <section className="mb-8 rounded-2xl border bg-card p-6 sm:p-8"><div className="flex items-center gap-4">{portal.logo_url ? <img src={portal.logo_url} alt="" className="size-14 rounded-lg border object-contain p-1" /> : <GraduationCap className="size-10 text-primary" />}<div><p className="text-xs font-semibold uppercase tracking-wider text-primary">Welcome to</p><h1 className="text-2xl font-bold">{portal.school_name}</h1>{portal.address && <p className="mt-1 text-xs text-muted-foreground">{portal.address}</p>}</div></div><p className="mt-5 max-w-2xl text-sm leading-6 text-muted-foreground">{portal.welcome_message || "Start your application or register as a member of our school community."}</p></section>
      {selectedType && enabled.some((item) => item.id === selectedType) ? <><Link to={`/apply/${schoolSlug}`} className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" />All application types</Link><PublicApplication portal={portal} type={selectedType} /></> : <><div className="mb-4 flex items-end justify-between"><div><h2 className="text-lg font-semibold">Choose an application</h2><p className="text-sm text-muted-foreground">Select the option that best describes you.</p></div><span className="text-xs text-muted-foreground">{enabled.length} available</span></div><div className="grid gap-3 sm:grid-cols-2">{enabled.map((item) => <Link key={item.id} to={`/apply/${schoolSlug}/${item.id}`} className="group flex items-center justify-between rounded-xl border bg-card p-5 transition hover:border-primary/50 hover:shadow-sm"><div><h3 className="font-semibold">{item.title}</h3><p className="mt-1 text-sm text-muted-foreground">{item.description}</p></div><ArrowRight className="size-5 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary" /></Link>)}</div></>}
    </>}
    <footer className="mt-10 border-t pt-5 text-center text-xs text-muted-foreground">Powered by EduNex · Secure school application portal</footer>
  </div></main>;
}

export function PublicApplicationStatusPage() {
  const { schoolSlug = "" } = useParams(); const [portal, setPortal] = useState<Portal | null>(null); const [loading, setLoading] = useState(true);
  useEffect(() => { let active = true; void (async () => { const { data } = await supabase.rpc("get_public_application_portal", { p_school_slug: schoolSlug }); if (active) { setPortal(data as Portal | null); setLoading(false); } })(); return () => { active = false; }; }, [schoolSlug]);
  if (loading) return <main className="min-h-screen p-8 text-center text-sm text-muted-foreground">Loading...</main>;
  if (!portal) return <main className="min-h-screen p-8 text-center">School not found.</main>;
  return <main className="min-h-screen bg-muted/30 px-5 py-12"><div className="mx-auto max-w-xl"><Link to={`/apply/${schoolSlug}`} className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft className="size-4" />Back to applications</Link><TrackApplication portal={portal} /></div></main>;
}

export default function ApplicationManagementPage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  type PortalSettings = {
    is_published:boolean; student_enabled:boolean; teacher_enabled:boolean; staff_enabled:boolean; alumni_enabled:boolean;
    welcome_message:string|null; instructions:string|null; form_fields:Record<string,unknown>;
    notification_email:string|null; notification_phone:string|null; max_documents_per_application:number;
    allowed_document_types:string[]; updated_at:string; updated_by:string|null; [key:string]:unknown;
  };
  const [settings, setSettings] = useState<PortalSettings>({ is_published:false,student_enabled:true,teacher_enabled:true,staff_enabled:true,alumni_enabled:true,welcome_message:"",instructions:"",form_fields:{},notification_email:null,notification_phone:null,max_documents_per_application:8,allowed_document_types:["cv","certificate","photo","other"],updated_at:new Date().toISOString(),updated_by:null });
  const [rows, setRows] = useState<Submission[]>([]); const [documents, setDocuments] = useState<Record<string, DocumentRow[]>>({}); const [notificationLogs, setNotificationLogs] = useState<Record<string, NotificationRow[]>>({}); const [schoolSlug, setSchoolSlug] = useState(""); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [filter, setFilter] = useState("all"); const [search, setSearch] = useState(""); const [notes, setNotes] = useState<Record<string,string>>({});
  const load = useCallback(async () => {
    setLoading(true); setError("");
    const [s,a,school,docs,logs] = await Promise.all([
      supabase.from("application_portal_settings").select("*").eq("school_id",schoolId).maybeSingle(),
      supabase.from("application_submissions").select("*").eq("school_id",schoolId).order("created_at",{ascending:false}).limit(500),
      supabase.schema("core").from("schools").select("slug").eq("id",schoolId).maybeSingle(),
      supabase.from("application_documents").select("id,submission_id,file_name,document_type,size_bytes,storage_path").eq("school_id",schoolId),
      supabase.from("application_notification_logs").select("id,submission_id,channel,recipient,status,subject,message_body,idempotency_key,error_message,created_at").eq("school_id",schoolId).order("created_at",{ascending:false}).limit(500),
    ]);
    if(s.error)setError(s.error.message);else if(s.data)setSettings({...s.data,form_fields:(s.data.form_fields??{}) as Record<string,unknown>});
    if(school.data)setSchoolSlug(school.data.slug??"");
    if(a.error)setError(a.error.message);else setRows((a.data??[]) as Submission[]);
    setDocuments((docs.data??[]).reduce<Record<string,DocumentRow[]>>((acc,item)=>{(acc[item.submission_id]??=[]).push(item);return acc;},{}));
    setNotificationLogs((logs.data??[]).reduce<Record<string,NotificationRow[]>>((acc,item)=>{(acc[item.submission_id]??=[]).push(item);return acc;},{}));
    setLoading(false);
  },[schoolId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); },[load]);
  async function saveSettings(event: FormEvent) { event.preventDefault(); setSaving(true); setError(""); const payload={...settings,school_id:schoolId,updated_at:new Date().toISOString()} as TablesInsert<"application_portal_settings">; const {error:e}=await supabase.from("application_portal_settings").upsert(payload); setSaving(false); if(e)setError(e.message);else setNotice("Portal settings saved."); }
  async function sendQueuedNotifications(row: Submission) {
    const queued = (notificationLogs[row.id] ?? []).filter((item) => item.status === "queued");
    if (!queued.length) return;
    setSaving(true); setError(""); let sent = 0; let failed = 0;
    for (const item of queued) {
      let deliveryError: string | null = null; let providerId: string | null = null;
      if (item.channel === "email") {
        const { data, error: invokeError } = await supabase.functions.invoke("send-email", {
          body: { school_id: schoolId, to: item.recipient, subject: item.subject ?? "Application update", text: item.message_body ?? "", idempotency_key: item.idempotency_key },
          headers: item.idempotency_key ? { "Idempotency-Key": item.idempotency_key } : undefined,
        });
        if (invokeError || !data?.success) deliveryError = invokeError?.message ?? data?.error ?? "Email delivery failed.";
        else providerId = data.id ?? null;
      } else {
        const digits = item.recipient.replace(/\\D/g, "");
        const phone = digits.startsWith("880") ? "0" + digits.slice(3) : digits;
        const { data, error: invokeError } = await supabase.functions.invoke("send-sms", {
          body: { school_id: schoolId, to: phone, msg: item.message_body ?? "" },
        });
        if (invokeError || !data?.success) deliveryError = invokeError?.message ?? data?.error ?? "SMS delivery failed.";
        else providerId = data.log_id ?? null;
      }
      const nextStatus = deliveryError ? "failed" : "sent";
      const { error: updateError } = await supabase.from("application_notification_logs").update({
        status: nextStatus, provider_message_id: providerId, error_message: deliveryError,
      }).eq("school_id", schoolId).eq("id", item.id);
      if (deliveryError || updateError) failed += 1; else sent += 1;
    }
    setSaving(false);
    setNotice(sent + " notification(s) accepted; " + failed + " failed. Email permissions and SMS wallet balance are enforced by the existing communication services.");
    await load();
  }
  async function review(row: Submission, status: string) { setSaving(true); setError(""); const { error: e } = await supabase.rpc("review_public_application",{p_school_id:schoolId,p_submission_id:row.id,p_status:status,p_review_note:notes[row.id] || undefined}); setSaving(false); if (e) setError(e.message); else { const { error: notificationError } = await supabase.functions.invoke("application-notification-dispatch", { body: { submission_id: row.id, event: "application_reviewed" } }); setNotice(notificationError ? `${row.application_no} updated; notification could not be confirmed.` : `${row.application_no} updated and notification queued.`); await load(); } }
  const filtered = rows.filter((row) => (filter === "all" || row.status === filter) && (!search || [row.application_no,row.full_name,row.email,row.phone].some((v) => (v ?? "").toLowerCase().includes(search.toLowerCase()))));
  const baseUrl = typeof window !== "undefined" ? window.location.origin : "";
  return <div className="space-y-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">Applications / {pageSlug === "settings" ? "Portal settings" : "Submissions"}</p><h2 className="mt-1 text-2xl font-semibold">{pageSlug === "settings" ? "Public portal settings" : "Public applications"}</h2><p className="mt-1 text-sm text-muted-foreground">Manage public submissions for this school.</p></div><button type="button" onClick={() => void load()} className="rounded-md border px-3 py-2 text-sm">Refresh</button></div>{error && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}{notice && <p className="rounded-md bg-muted p-3 text-sm">{notice}</p>}
  {pageSlug === "settings" ? <form onSubmit={(e) => void saveSettings(e)} className="max-w-3xl space-y-5 rounded-xl border bg-card p-5"><div className="flex items-center justify-between"><div><p className="font-semibold">Publish application portal</p><p className="text-xs text-muted-foreground">Public visitors can apply only when this is enabled.</p></div><input type="checkbox" checked={!!settings.is_published} onChange={(e) => setSettings((s) => ({...s,is_published:e.target.checked}))} className="size-5" /></div><div className="grid gap-3 sm:grid-cols-2">{types.map((item) => <label key={item.id} className="flex items-center justify-between rounded-md border p-3 text-sm"><span>{item.title}</span><input type="checkbox" checked={!!settings[`${item.id}_enabled`]} onChange={(e) => setSettings((s) => ({...s,[item.id+`_enabled`]:e.target.checked}))} /></label>)}</div><label className={fieldClass}>Welcome message<textarea rows={3} value={settings.welcome_message ?? ""} onChange={(e) => setSettings((s) => ({...s,welcome_message:e.target.value}))} className="w-full rounded-md border bg-background p-3 font-normal" /></label><label className={fieldClass}>Application instructions<textarea rows={4} value={settings.instructions ?? ""} onChange={(e) => setSettings((s) => ({...s,instructions:e.target.value}))} className="w-full rounded-md border bg-background p-3 font-normal" /></label><div className="grid gap-3 sm:grid-cols-2"><label className={fieldClass}>Notification email<input type="email" value={settings.notification_email ?? ""} onChange={(e)=>setSettings((s)=>({...s,notification_email:e.target.value}))} className={inputClass} placeholder="admissions@school.edu" /></label><label className={fieldClass}>Notification phone<input value={settings.notification_phone ?? ""} onChange={(e)=>setSettings((s)=>({...s,notification_phone:e.target.value}))} className={inputClass} placeholder="+8801XXXXXXXXX" /></label></div><ApplicationFormBuilder value={settings.form_fields ?? {}} onChange={(form_fields)=>setSettings((s)=>({...s,form_fields}))} /><div className="rounded-md bg-muted p-3 text-sm">Public URL: <Link className="font-medium text-primary underline" to={`/apply/${schoolSlug}`}>{baseUrl}/apply/{schoolSlug || "[school-slug]"}</Link><p className="mt-1 text-xs text-muted-foreground">Share this link from your school website. Replace the slug with your school's URL slug.</p></div><button disabled={saving} className="h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground">{saving ? "Saving..." : "Save portal settings"}</button></form> : <><div className="grid gap-3 sm:grid-cols-4">{[{label:"Total",value:rows.length},{label:"Pending",value:rows.filter((x)=>x.status==="submitted").length},{label:"In review",value:rows.filter((x)=>x.status==="under_review").length},{label:"Approved",value:rows.filter((x)=>x.status==="approved").length}].map((x)=><div key={x.label} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{x.label}</p><p className="mt-1 text-2xl font-semibold">{x.value}</p></div>)}</div><div className="flex flex-wrap gap-2"><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search applicant..." className={`${inputClass} max-w-sm`} /><select value={filter} onChange={(e)=>setFilter(e.target.value)} className="h-10 rounded-md border bg-background px-3 text-sm"><option value="all">All statuses</option>{["submitted","under_review","shortlisted","more_information_required","approved","rejected","withdrawn"].map((x)=><option key={x} value={x}>{statusLabel(x)}</option>)}</select></div><div className="overflow-hidden rounded-xl border bg-card"><div className="divide-y">{loading ? <p className="p-8 text-center text-sm text-muted-foreground">Loading applications...</p> : filtered.length===0 ? <p className="p-8 text-center text-sm text-muted-foreground">No applications found.</p> : filtered.map((row)=><article key={row.id} className="grid gap-3 p-4 lg:grid-cols-[1fr_1fr]"><div><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-primary">{row.application_no}</span><span className="rounded-full bg-muted px-2 py-1 text-[11px]">{statusLabel(row.status)}</span><span className="rounded-full border px-2 py-1 text-[11px] capitalize">{row.application_type}</span></div><h3 className="mt-2 font-semibold">{row.full_name}</h3><p className="mt-1 text-xs text-muted-foreground">{row.email || "No email"} · {row.phone || "No phone"} · {new Date(row.created_at).toLocaleDateString()}</p><details className="mt-2"><summary className="cursor-pointer text-xs text-primary">View submitted details</summary><pre className="mt-2 max-h-48 overflow-auto rounded bg-muted p-3 text-xs">{JSON.stringify(row.payload,null,2)}</pre><div className="mt-3 space-y-2">{(documents[row.id] ?? []).map((doc)=><button key={doc.id} type="button" onClick={async()=>{const {data,error:e}=await supabase.storage.from("application-documents").createSignedUrl(doc.storage_path,300);if(e)setError(e.message);else if(data?.signedUrl)window.open(data.signedUrl,"_blank","noopener,noreferrer");}} className="flex w-full items-center justify-between rounded border px-3 py-2 text-left text-xs hover:bg-muted"><span>{doc.document_type}: {doc.file_name}</span><span>{(doc.size_bytes/1024).toFixed(0)} KB · Download</span></button>)}</div><div className="mt-3 space-y-2"><p className="text-xs text-muted-foreground">Notifications: {(notificationLogs[row.id]??[]).map((log)=>log.channel+" "+log.status+" → "+log.recipient+(log.error_message?" ("+log.error_message+")":"")).join(" · ") || "No notification requests queued."}</p>{(notificationLogs[row.id]??[]).some((log)=>log.status==="queued") && <button type="button" disabled={saving} onClick={()=>void sendQueuedNotifications(row)} className="rounded-md bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{saving?"Sending...":"Send queued notifications"}</button>}</div></details></div><div className="space-y-2"><textarea rows={2} value={notes[row.id] ?? row.review_note ?? ""} onChange={(e)=>setNotes((s)=>({...s,[row.id]:e.target.value}))} placeholder="Internal / applicant-facing review note" className="w-full rounded-md border bg-background p-2 text-xs" /><div className="flex flex-wrap gap-2">{[["under_review","Review"],["shortlisted","Shortlist"],["more_information_required","Request info"],["approved","Approve"],["rejected","Reject"]].map(([status,label])=><button key={status} type="button" disabled={saving} onClick={()=>void review(row,status)} className="rounded-md border px-2.5 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-50">{label}</button>)}</div></div></article>)}</div></div></>}
  </div>;
}
