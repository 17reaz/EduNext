import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, ClipboardCheck, MessageCircle, Plus, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { FormSurface } from "@/components/ui/form-surface";
import type { ModuleConfig, ModulePageConfig } from "@/config/school-modules";
import { supabase } from "@/lib/supabase/client";

type Student = { id: string; student_code: string; first_name: string; last_name: string | null };
type Incident = { id: string; student_id: string; incident_date: string; category: string; severity: string; description: string; action_taken: string | null; status: string; location: string | null; witnesses: string | null; resolution_notes: string | null; created_at: string };
type Inspection = { id: string; student_id: string; inspection_date: string; bag_status: string; uniform_status: string; id_card_status: string; grooming_status: string; findings: string | null; action_taken: string | null; follow_up_date: string | null; status: string };
type ParentContact = { id: string; student_id: string; incident_id: string | null; contacted_at: string; contact_method: string; contact_person: string; outcome: string; notes: string | null; follow_up_date: string | null };
type Draft = Record<string, string>;
const today = () => new Date().toLocaleDateString("en-CA");
const DISCIPLINE_PAGE_SIZE = 50;
const emptyDraft: Draft = { student_id: "", incident_date: today(), category: "Disruptive behaviour", severity: "medium", location: "", witnesses: "", description: "", action_taken: "", status: "open", bag_status: "pass", uniform_status: "pass", id_card_status: "pass", grooming_status: "pass", findings: "", follow_up_date: "", inspection_date: today(), contact_method: "phone", contact_person: "", outcome: "contacted", notes: "", incident_id: "", contacted_at: new Date().toISOString().slice(0,16) };
const statusStyle: Record<string,string> = { open: "bg-amber-500/10 text-amber-700 dark:text-amber-300", under_review: "bg-blue-500/10 text-blue-700 dark:text-blue-300", resolved: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300", closed: "bg-muted text-muted-foreground", follow_up: "bg-amber-500/10 text-amber-700 dark:text-amber-300", completed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" };
const inputClass = "mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring";
const textClass = "mt-1 min-h-24 w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring";
const labelClass = "block text-xs font-medium text-muted-foreground";
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- schema names are fixed module registry values.
const schema = (name: string) => (supabase as any).schema(name);

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={labelClass}>{label}{children}</label>;
}
function Stat({ label, value, icon: Icon }: { label: string; value: number; icon: typeof ShieldCheck }) {
  return <article className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between text-muted-foreground"><span className="text-xs">{label}</span><Icon className="size-4" /></div><p className="mt-2 text-2xl font-semibold tabular-nums">{value.toLocaleString()}</p></article>;
}
function Badge({ value }: { value: string }) {
  return <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-medium capitalize ${statusStyle[value] ?? "bg-muted text-muted-foreground"}`}>{value.replaceAll("_"," ")}</span>;
}

export default function DisciplinePage({ schoolId, module, page }: { schoolId: string; module: ModuleConfig; page: ModulePageConfig }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [contacts, setContacts] = useState<ParentContact[]>([]);
  const [pageIndex, setPageIndex] = useState(0);
  const [incidentTotal, setIncidentTotal] = useState(0);
  const [inspectionTotal, setInspectionTotal] = useState(0);
  const [contactTotal, setContactTotal] = useState(0);
  const [unresolvedTotal, setUnresolvedTotal] = useState(0);
  const [followUpsTotal, setFollowUpsTotal] = useState(0);
  const [overdueFollowUpsTotal, setOverdueFollowUpsTotal] = useState(0);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true); setError("");
    const from = pageIndex * DISCIPLINE_PAGE_SIZE;
    const asOf = today();
    const [
      activeStudentsResult, incidentResult, inspectionResult, contactResult,
      unresolvedResult, pendingInspectionResult, pendingContactResult,
      overdueInspectionResult, overdueContactResult,
    ] = await Promise.all([
      schema("people").from("students").select("id,student_code,first_name,last_name").eq("school_id",schoolId).eq("status","active").order("first_name").limit(2000),
      schema("discipline").from("incidents").select("id,student_id,incident_date,category,severity,description,action_taken,status,location,witnesses,resolution_notes,created_at",{count:"exact"}).eq("school_id",schoolId).order("incident_date",{ascending:false}).order("id",{ascending:false}).range(from,from+DISCIPLINE_PAGE_SIZE-1),
      schema("discipline").from("student_inspections").select("*",{count:"exact"}).eq("school_id",schoolId).order("inspection_date",{ascending:false}).order("id",{ascending:false}).range(from,from+DISCIPLINE_PAGE_SIZE-1),
      schema("discipline").from("parent_contacts").select("*",{count:"exact"}).eq("school_id",schoolId).order("contacted_at",{ascending:false}).order("id",{ascending:false}).range(from,from+DISCIPLINE_PAGE_SIZE-1),
      schema("discipline").from("incidents").select("id",{count:"exact",head:true}).eq("school_id",schoolId).in("status",["open","under_review"]),
      schema("discipline").from("student_inspections").select("id",{count:"exact",head:true}).eq("school_id",schoolId).eq("status","follow_up"),
      schema("discipline").from("parent_contacts").select("id",{count:"exact",head:true}).eq("school_id",schoolId).or("outcome.eq.follow_up_required,follow_up_date.not.is.null"),
      schema("discipline").from("student_inspections").select("id",{count:"exact",head:true}).eq("school_id",schoolId).eq("status","follow_up").lt("follow_up_date",asOf),
      schema("discipline").from("parent_contacts").select("id",{count:"exact",head:true}).eq("school_id",schoolId).or("outcome.eq.follow_up_required,follow_up_date.not.is.null").lt("follow_up_date",asOf),
    ]);
    const failure = activeStudentsResult.error || incidentResult.error || inspectionResult.error || contactResult.error
      || unresolvedResult.error || pendingInspectionResult.error || pendingContactResult.error
      || overdueInspectionResult.error || overdueContactResult.error;
    if (failure) setError(failure.message);
    else {
      const nextIncidents = (incidentResult.data ?? []) as Incident[];
      const nextInspections = (inspectionResult.data ?? []) as Inspection[];
      const nextContacts = (contactResult.data ?? []) as ParentContact[];
      const referencedIds = Array.from(new Set([...nextIncidents, ...nextInspections, ...nextContacts].map((item) => item.student_id)));
      const referencedResult = referencedIds.length
        ? await schema("people").from("students").select("id,student_code,first_name,last_name").eq("school_id",schoolId).in("id",referencedIds)
        : { data: [], error: null };
      if (referencedResult.error) setError(referencedResult.error.message);
      else {
        const studentMap = new Map<string, Student>();
        for (const student of [...(activeStudentsResult.data ?? []), ...(referencedResult.data ?? [])] as Student[]) studentMap.set(student.id, student);
        setStudents(Array.from(studentMap.values()));
        setIncidents(nextIncidents);
        setInspections(nextInspections);
        setContacts(nextContacts);
        setIncidentTotal(incidentResult.count ?? 0);
        setInspectionTotal(inspectionResult.count ?? 0);
        setContactTotal(contactResult.count ?? 0);
        setUnresolvedTotal(unresolvedResult.count ?? 0);
        setFollowUpsTotal((pendingInspectionResult.count ?? 0) + (pendingContactResult.count ?? 0));
        setOverdueFollowUpsTotal((overdueInspectionResult.count ?? 0) + (overdueContactResult.count ?? 0));
      }
    }
    setLoading(false);
  }, [schoolId, pageIndex]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes the component with remote Supabase records.
  useEffect(() => { void load(); }, [load]);

  const studentNames = useMemo(() => new Map(students.map((student) => [student.id, `${student.first_name} ${student.last_name ?? ""} · ${student.student_code}`] )), [students]);
  const unresolved = unresolvedTotal;
  const followUps = followUpsTotal;
  const overdueFollowUps = overdueFollowUpsTotal;
  const totalCount = page.slug === "incident-reports" ? incidentTotal : page.slug === "weekly-bag-uniform-check" ? inspectionTotal : contactTotal;
  const rows = page.slug === "incident-reports" ? incidents : page.slug === "weekly-bag-uniform-check" ? inspections : contacts;
  const filtered = rows.filter((row) => JSON.stringify(row).toLowerCase().includes(search.toLowerCase()) || (studentNames.get(row.student_id) ?? "").toLowerCase().includes(search.toLowerCase()));

  function setValue(key: string, value: string) { setDraft((current) => ({ ...current, [key]: value })); }
  function openCreate() { setDraft({ ...emptyDraft, incident_date: today(), inspection_date: today(), contacted_at: new Date().toISOString().slice(0,16) }); setOpen(true); setError(""); setNotice(""); }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.student_id) { setError("Select a student."); return; }
    if (page.slug === "weekly-bag-uniform-check" && draft.follow_up_date && draft.follow_up_date < draft.inspection_date) {
      setError("Follow-up date cannot be before the inspection date."); return;
    }
    if (page.slug === "parent-communications" && draft.follow_up_date && draft.follow_up_date < draft.contacted_at.slice(0, 10)) {
      setError("Follow-up date cannot be before the contact date."); return;
    }
    setSaving(true); setError(""); setNotice("");
    let result;
    if (page.slug === "incident-reports") {
      if (!draft.category.trim() || !draft.description.trim()) { setSaving(false); setError("Category and description are required."); return; }
      result = await schema("discipline").from("incidents").insert({
        school_id: schoolId, student_id: draft.student_id, incident_date: draft.incident_date, category: draft.category.trim(),
        severity: draft.severity, location: draft.location.trim() || null, witnesses: draft.witnesses.trim() || null, description: draft.description.trim(),
        action_taken: draft.action_taken.trim() || null, status: draft.status,
      });
    } else if (page.slug === "weekly-bag-uniform-check") {
      result = await schema("discipline").from("student_inspections").insert({
        school_id: schoolId, student_id: draft.student_id, inspection_date: draft.inspection_date,
        bag_status: draft.bag_status, uniform_status: draft.uniform_status, id_card_status: draft.id_card_status,
        grooming_status: draft.grooming_status, findings: draft.findings.trim() || null, action_taken: draft.action_taken.trim() || null,
        follow_up_date: draft.follow_up_date || null, status: draft.follow_up_date ? "follow_up" : "completed",
      });
    } else {
      if (!draft.contact_person.trim()) { setSaving(false); setError("Contact person is required."); return; }
      result = await schema("discipline").from("parent_contacts").insert({
        school_id: schoolId, student_id: draft.student_id, incident_id: draft.incident_id || null,
        contacted_at: new Date(draft.contacted_at).toISOString(), contact_method: draft.contact_method,
        contact_person: draft.contact_person.trim(), outcome: draft.outcome, notes: draft.notes.trim() || null,
        follow_up_date: draft.follow_up_date || null,
      });
    }
    setSaving(false);
    if (result.error) { setError(result.error.message); return; }
    setOpen(false); setNotice("Record saved successfully."); await load();
  }

  async function updateIncidentStatus(item: Incident, status: string) {
    setError(""); setNotice("");
    const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
    if (status === "resolved" || status === "closed") patch.resolved_at = new Date().toISOString();
    else patch.resolved_at = null;
    const { error: updateError } = await schema("discipline").from("incidents").update(patch).eq("id",item.id).eq("school_id",schoolId);
    if (updateError) setError(updateError.message);
    else { setNotice("Incident status updated."); await load(); }
  }

  const title = page.title;
  const isOverview = page.slug === "overview";
  const isIncidents = page.slug === "incident-reports";
  const isInspection = page.slug === "weekly-bag-uniform-check";

  return <div className="space-y-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-medium text-muted-foreground">{module.title} / {title}</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1><p className="mt-1 text-sm text-muted-foreground">Manage student conduct, inspections and parent follow-up for this school.</p></div>
      <div className="flex gap-2"><button type="button" onClick={() => void load()} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"><RefreshCw className="size-4"/>Refresh</button>{!isOverview && <button type="button" onClick={openCreate} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"><Plus className="size-4"/>New record</button>}</div>
    </div>
    <nav className="flex flex-wrap gap-1 border-b pb-2">{module.pages.map((item) => <Link key={item.slug} to={item.route} className={`rounded-md px-3 py-2 text-xs ${item.slug===page.slug?"bg-primary/10 font-semibold text-foreground":"text-muted-foreground hover:bg-muted"}`}>{item.title}</Link>)}</nav>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Stat label="Total incidents" value={incidents.length} icon={AlertTriangle}/>
      <Stat label="Open / under review" value={unresolved} icon={ShieldCheck}/>
      <Stat label="Student inspections" value={inspections.length} icon={ClipboardCheck}/>
      <Stat label="Follow-ups pending" value={followUps} icon={MessageCircle}/>
      <Stat label="Overdue follow-ups" value={overdueFollowUps} icon={AlertTriangle}/>
    </section>
    {isOverview ? <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-lg border bg-card"><div className="flex items-center justify-between border-b p-4"><div><h2 className="text-sm font-semibold">Recent incidents</h2><p className="mt-1 text-xs text-muted-foreground">Latest reports requiring attention</p></div><Link to="/app?module=discipline&page=incident-reports" className="text-xs text-primary hover:underline">View all</Link></div>
        {incidents.slice(0,6).map((item)=><article key={item.id} className="flex items-start justify-between gap-3 border-b p-4 last:border-0"><div className="min-w-0"><p className="text-sm font-medium">{studentNames.get(item.student_id) ?? "Student record"}</p><p className="mt-1 text-xs text-muted-foreground">{item.category} · {item.incident_date}</p></div><Badge value={item.status}/></article>)}
        {!loading && incidents.length===0 && <p className="p-8 text-center text-sm text-muted-foreground">No incidents recorded yet.</p>}
      </section>
      <section className="rounded-lg border bg-card"><div className="border-b p-4"><h2 className="text-sm font-semibold">Recent inspections</h2><p className="mt-1 text-xs text-muted-foreground">Bag, uniform, ID card and grooming checks</p></div>
        {inspections.slice(0,6).map((item)=><article key={item.id} className="flex items-start justify-between gap-3 border-b p-4 last:border-0"><div><p className="text-sm font-medium">{studentNames.get(item.student_id) ?? "Student record"}</p><p className="mt-1 text-xs text-muted-foreground">{item.inspection_date} · Bag {item.bag_status} · Uniform {item.uniform_status}</p></div><Badge value={item.status}/></article>)}
        {!loading && inspections.length===0 && <p className="p-8 text-center text-sm text-muted-foreground">No inspections recorded yet.</p>}
      </section>
    </div> : <section className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h2 className="text-sm font-semibold">{isIncidents?"Incident register":isInspection?"Weekly inspection register":"Parent communication history"}</h2><p className="mt-1 text-xs text-muted-foreground">{filtered.length} records · current school only</p></div><div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><input value={search} onChange={(event)=>setSearch(event.target.value)} placeholder="Search student or record..." className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm"/></div></div>
      {loading ? <p className="p-10 text-center text-sm text-muted-foreground">Loading discipline records...</p> : filtered.length===0 ? <div className="p-10 text-center"><Users className="mx-auto size-7 text-muted-foreground"/><p className="mt-2 text-sm font-medium">No records found</p><p className="mt-1 text-xs text-muted-foreground">Create a new record to get started.</p></div> :
      <div className="divide-y">{filtered.map((row) => {
        if (isIncidents) { const item=row as Incident; return <article key={item.id} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto]"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-semibold">{studentNames.get(item.student_id)??"Student record"}</p><Badge value={item.status}/><Badge value={item.severity}/></div><p className="mt-1 text-xs text-muted-foreground">{item.category} · {item.incident_date}{item.location? ` · ${item.location}`:""}</p><p className="mt-2 whitespace-pre-wrap text-sm">{item.description}</p>{item.witnesses&&<p className="mt-1 text-xs text-muted-foreground">Witnesses: {item.witnesses}</p>}{item.action_taken&&<p className="mt-1 text-xs text-muted-foreground">Action: {item.action_taken}</p>}{item.resolution_notes&&<p className="mt-1 rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">Resolution notes: {item.resolution_notes}</p>}</div><div className="flex flex-wrap items-center gap-2"><select aria-label="Incident status" value={item.status} onChange={(event)=>void updateIncidentStatus(item,event.target.value)} className="h-9 rounded-md border bg-background px-2 text-xs"><option value="open">Open</option><option value="under_review">Under review</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></div></article>; }
        if (isInspection) { const item=row as Inspection; return <article key={item.id} className="p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold">{studentNames.get(item.student_id)??"Student record"}</p><p className="mt-1 text-xs text-muted-foreground">{item.inspection_date} · Bag: {item.bag_status} · Uniform: {item.uniform_status} · ID: {item.id_card_status} · Grooming: {item.grooming_status}</p></div><Badge value={item.status}/></div>{item.findings&&<p className="mt-2 text-sm">{item.findings}</p>}{item.follow_up_date&&<p className="mt-1 text-xs text-muted-foreground">Follow-up: {item.follow_up_date}</p>}</article>; }
        const item=row as ParentContact; return <article key={item.id} className="p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm font-semibold">{studentNames.get(item.student_id)??"Student record"} · {item.contact_person}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(item.contacted_at).toLocaleString()} · {item.contact_method.replaceAll("_"," ")}</p></div><Badge value={item.outcome}/></div>{item.notes&&<p className="mt-2 text-sm">{item.notes}</p>}{item.follow_up_date&&<p className="mt-1 text-xs text-muted-foreground">Follow-up: {item.follow_up_date}</p>}</article>;
      })}</div>}
    <div className="flex items-center justify-between border-t p-3">
        <span className="text-xs text-muted-foreground">Page {pageIndex + 1} · {rows.length} shown · {totalCount} total</span>
        <div className="flex gap-2">
          <button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={pageIndex === 0 || loading} onClick={() => setPageIndex((current) => Math.max(0, current - 1))}>Previous</button>
          <button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={(pageIndex + 1) * DISCIPLINE_PAGE_SIZE >= totalCount || loading} onClick={() => setPageIndex((current) => current + 1)}>Next</button>
        </div>
      </div>
      </section>}
    <FormSurface open={open} onOpenChange={setOpen} size="wide">
      <form onSubmit={(event)=>void save(event)} className="space-y-4 p-5">
        <div><h2 className="text-lg font-semibold">{isIncidents?"Report a student incident":isInspection?"Record weekly inspection":"Log parent communication"}</h2><p className="mt-1 text-xs text-muted-foreground">The record will be saved under the selected school.</p></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Student"><select required value={draft.student_id} onChange={(event)=>setValue("student_id",event.target.value)} className={inputClass}><option value="">Select student</option>{students.map((student)=><option key={student.id} value={student.id}>{student.first_name} {student.last_name??""} · {student.student_code}</option>)}</select></Field>
          {isIncidents ? <>
            <Field label="Incident date"><input required type="date" value={draft.incident_date} onChange={(event)=>setValue("incident_date",event.target.value)} className={inputClass}/></Field>
            <Field label="Category"><select value={draft.category} onChange={(event)=>setValue("category",event.target.value)} className={inputClass}>{["Disruptive behaviour","Bullying","Fighting","Attendance concern","Property damage","Academic misconduct","Uniform violation","Other"].map((v)=><option key={v}>{v}</option>)}</select></Field>
            <Field label="Severity"><select value={draft.severity} onChange={(event)=>setValue("severity",event.target.value)} className={inputClass}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></Field>
            <Field label="Location"><input value={draft.location} onChange={(event)=>setValue("location",event.target.value)} placeholder="e.g. Classroom 6A" className={inputClass}/></Field>
            <Field label="Witnesses (optional)"><input value={draft.witnesses} onChange={(event)=>setValue("witnesses",event.target.value)} placeholder="Names of witnesses" className={inputClass}/></Field>
            <div className="sm:col-span-2"><Field label="Description"><textarea required value={draft.description} onChange={(event)=>setValue("description",event.target.value)} className={textClass}/></Field></div>
            <div className="sm:col-span-2"><Field label="Immediate action taken"><textarea value={draft.action_taken} onChange={(event)=>setValue("action_taken",event.target.value)} className={textClass}/></Field></div>
          </> : isInspection ? <>
            <Field label="Inspection date"><input required type="date" value={draft.inspection_date} onChange={(event)=>setValue("inspection_date",event.target.value)} className={inputClass}/></Field>
            {(["bag_status","uniform_status","id_card_status","grooming_status"] as const).map((key)=><Field key={key} label={key.replace("_status","").replaceAll("_"," ")}><select value={draft[key]} onChange={(event)=>setValue(key,event.target.value)} className={inputClass}><option value="pass">Pass</option><option value="issue">Issue found</option><option value="not_checked">Not checked</option></select></Field>)}
            <div className="sm:col-span-2"><Field label="Findings"><textarea value={draft.findings} onChange={(event)=>setValue("findings",event.target.value)} className={textClass}/></Field></div>
            <Field label="Action taken"><input value={draft.action_taken} onChange={(event)=>setValue("action_taken",event.target.value)} className={inputClass}/></Field>
            <Field label="Follow-up date"><input type="date" value={draft.follow_up_date} onChange={(event)=>setValue("follow_up_date",event.target.value)} className={inputClass}/></Field>
          </> : <>
            <Field label="Contact date"><input required type="datetime-local" value={draft.contacted_at} onChange={(event)=>setValue("contacted_at",event.target.value)} className={inputClass}/></Field>
            <Field label="Contact method"><select value={draft.contact_method} onChange={(event)=>setValue("contact_method",event.target.value)} className={inputClass}>{["phone","sms","email","meeting","in_person","other"].map((v)=><option key={v} value={v}>{v.replaceAll("_"," ")}</option>)}</select></Field>
            <Field label="Parent / guardian name"><input required value={draft.contact_person} onChange={(event)=>setValue("contact_person",event.target.value)} className={inputClass}/></Field>
            <Field label="Outcome"><select value={draft.outcome} onChange={(event)=>setValue("outcome",event.target.value)} className={inputClass}><option value="contacted">Contacted</option><option value="no_answer">No answer</option><option value="message_left">Message left</option><option value="meeting_scheduled">Meeting scheduled</option><option value="follow_up_required">Follow-up required</option></select></Field>
            <Field label="Related incident (optional)"><select value={draft.incident_id} onChange={(event)=>setValue("incident_id",event.target.value)} className={inputClass}><option value="">None</option>{incidents.filter((item)=>item.student_id===draft.student_id).map((item)=><option key={item.id} value={item.id}>{item.incident_date} · {item.category}</option>)}</select></Field>
            <Field label="Follow-up date"><input type="date" value={draft.follow_up_date} onChange={(event)=>setValue("follow_up_date",event.target.value)} className={inputClass}/></Field>
            <div className="sm:col-span-2"><Field label="Communication notes"><textarea value={draft.notes} onChange={(event)=>setValue("notes",event.target.value)} className={textClass}/></Field></div>
          </>}
        </div>
        {error&&<p role="alert" className="rounded-md bg-destructive/10 p-3 text-xs text-destructive">{error}</p>}
        <div className="flex justify-end gap-2 border-t pt-4"><button type="button" onClick={()=>setOpen(false)} className="h-9 rounded-md border px-4 text-sm">Cancel</button><button type="submit" disabled={saving||students.length===0} className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving?"Saving...":"Save record"}</button></div>
      </form>
    </FormSurface>
  </div>;
}
