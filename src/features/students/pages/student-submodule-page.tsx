import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import ModuleLoadingState from "@/components/modules/module-loading-state";
import { Check, Plus, RefreshCw, Search, Settings2, X } from "lucide-react";
import { Link } from "react-router-dom";
import { listSchoolStudents, type StudentRecord } from "@/features/students/student-api";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { SCHOOL_PERMISSIONS } from "@/lib/rbac/permissions";
import { supabase } from "@/lib/supabase/client";
import { SCHOOL_MODULES } from "@/config/school-modules";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";

// The schema-qualified Supabase client is dynamically typed until generated schema types cover these feature tables.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = Record<string, any> & { id: string };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (schema: string, name: string) => (supabase as any).schema(schema).from(name);
type Choice = { id: string; name: string };
const today = () => new Date().toLocaleDateString("en-CA");
const field = "h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const label = "mb-1.5 block text-xs font-medium text-muted-foreground";
const primary = "inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex h-9 items-center justify-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50";
const statusClass = (status: string) => status === "approved" || status === "verified" || status === "active" ? "text-emerald-700 bg-emerald-500/10" : status === "rejected" || status === "revoked" ? "text-destructive bg-destructive/10" : "text-amber-700 bg-amber-500/10";
const titleFor = (slug: string) => SCHOOL_MODULES.find((m) => m.slug === "students")?.pages.find((p) => p.slug === slug)?.title ?? "Students";

function Stat({ title, value, detail }: { title: string; value: number | string; detail: string }) {
  return <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{title}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></article>;
}
function Field({ title, children }: { title: string; children: ReactNode }) {
  return <label className="block min-w-0"><span className={label}>{title}</span>{children}</label>;
}
function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">{children}</div>;
}

export default function StudentSubmodulePage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const confirmDialog = useConfirmDialog();
  const permissions = useSchoolPermissions(schoolId);
  const canViewStudents = permissions.can(SCHOOL_PERMISSIONS.studentsView);
  const canViewDiary = permissions.permissions.some((permission) => [
    "students.diary.view", "students.diary.student.view", "students.diary.parent.view",
  ].includes(permission));
  const canView = canViewStudents || (pageSlug === "diary" && canViewDiary);
  const canCreate = permissions.can(SCHOOL_PERMISSIONS.studentsCreate) || permissions.can(SCHOOL_PERMISSIONS.studentsUpdate);
  const canUpdate = permissions.can(SCHOOL_PERMISSIONS.studentsUpdate);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [diaryTotal, setDiaryTotal] = useState(0);
  const [diaryHasMore, setDiaryHasMore] = useState(false);
  const [loadingMoreDiary, setLoadingMoreDiary] = useState(false);
  const [sessions, setSessions] = useState<Choice[]>([]);
  const [classes, setClasses] = useState<Choice[]>([]);
  const [sections, setSections] = useState<(Choice & { class_id: string })[]>([]);
  const [attendanceRows, setAttendanceRows] = useState<Row[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const set = (key: string, value: string) => setDraft((current) => ({ ...current, [key]: value }));
  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const studentName = (id: string) => {
    const s = studentMap.get(id);
    return s ? [s.first_name, s.last_name].filter(Boolean).join(" ") + " · " + s.student_code : "Unknown student";
  };
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const student = studentMap.get(String(r.student_id ?? ""));
      const name = student ? [student.first_name, student.last_name].filter(Boolean).join(" ") : "";
      return JSON.stringify(r).toLowerCase().includes(q) || name.toLowerCase().includes(q);
    });
  }, [rows, search, studentMap]);

  const load = useCallback(async () => {
    if (!schoolId || !canView) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      if (canViewStudents
        && ["prefects","diary","applications","sibling-verification","profile-update-requests","enrollment","reports","data-checks"].includes(pageSlug)) {
        const studentRows = await listSchoolStudents(schoolId);
        setStudents(studentRows);
      }
      if (pageSlug === "prefects") {
        const { data, error } = await table("people","student_prefects").select("*").eq("school_id",schoolId).order("starts_on",{ascending:false});
        if (error) throw error; setRows((data ?? []) as Row[]);
      } else if (pageSlug === "diary") {
        const [{ data, error, count }, settingsResult] = await Promise.all([
          table("people","student_diary_entries").select("*", { count: "exact" }).eq("school_id",schoolId)
            .order("entry_date",{ascending:false}).order("created_at",{ascending:false}).range(0,49),
          table("people","student_module_settings").select("settings").eq("school_id",schoolId).maybeSingle(),
        ]);
        if (error) throw error;
        if (settingsResult.error) throw settingsResult.error;
        const entries = (data ?? []) as Row[];
        setRows(entries); setDiaryTotal(count ?? entries.length);
        setDiaryHasMore((count ?? entries.length) > entries.length);
        setSettings((settingsResult.data?.settings ?? {}) as Record<string, unknown>);
      } else if (pageSlug === "applications") {
        const { data, error } = await table("people","student_service_applications").select("*").eq("school_id",schoolId).order("submitted_at",{ascending:false});
        if (error) throw error; setRows((data ?? []) as Row[]);
      } else if (pageSlug === "sibling-verification") {
        const { data, error } = await table("people","student_sibling_links").select("*").eq("school_id",schoolId).order("created_at",{ascending:false});
        if (error) throw error; setRows((data ?? []) as Row[]);
      } else if (pageSlug === "profile-update-requests") {
        const { data, error } = await table("people","student_profile_update_requests").select("*").eq("school_id",schoolId).order("created_at",{ascending:false});
        if (error) throw error; setRows((data ?? []) as Row[]);
      } else if (pageSlug === "enrollment") {
        const [e,s,c,sec] = await Promise.all([
          table("people","student_enrollments").select("*").eq("school_id",schoolId).order("enrolled_at",{ascending:false}),
          table("academics","academic_sessions").select("id,name").eq("school_id",schoolId).order("start_date",{ascending:false}),
          table("academics","classes").select("id,name").eq("school_id",schoolId).order("numeric_level"),
          table("academics","sections").select("id,name,class_id").eq("school_id",schoolId).order("name"),
        ]);
        for (const result of [e,s,c,sec]) if (result.error) throw result.error;
        setRows((e.data ?? []) as Row[]); setSessions((s.data ?? []) as Choice[]);
        setClasses((c.data ?? []) as Choice[]); setSections((sec.data ?? []) as (Choice & {class_id:string})[]);
      } else if (pageSlug === "reports") {
        const [e,a,p] = await Promise.all([
          table("people","student_enrollments").select("*").eq("school_id",schoolId),
          table("operations","attendance_records").select("*").eq("school_id",schoolId).gte("attendance_date",new Date(Date.now()-30*86400000).toLocaleDateString("en-CA")),
          table("people","student_service_applications").select("*").eq("school_id",schoolId),
        ]);
        for (const result of [e,a,p]) if (result.error) throw result.error;
        setRows((e.data ?? []) as Row[]); setAttendanceRows((a.data ?? []) as Row[]);
        setSettings({ applications: p.data ?? [] });
      } else if (pageSlug === "data-checks") {
        const [e,g] = await Promise.all([
          table("people","student_enrollments").select("*").eq("school_id",schoolId),
          table("people","student_guardians").select("student_id,guardian_id,is_primary").eq("school_id",schoolId),
        ]);
        for (const result of [e,g]) if (result.error) throw result.error;
        setRows((e.data ?? []) as Row[]); setSettings({ guardians: g.data ?? [] });
      } else if (pageSlug === "settings") {
        const { data, error } = await table("people","student_module_settings").select("settings").eq("school_id",schoolId).maybeSingle();
        if (error) throw error;
        setSettings((data?.settings ?? {}) as Record<string, unknown>);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load this student workspace.");
    } finally { setLoading(false); }
  }, [schoolId, canView, canViewStudents, pageSlug]);

  useEffect(() => { void Promise.resolve().then(() => load()); }, [load]);

  async function loadMoreDiary() {
    if (pageSlug !== "diary" || !diaryHasMore || loadingMoreDiary) return;
    setLoadingMoreDiary(true);
    try {
      const { data, error, count } = await table("people","student_diary_entries")
        .select("*", { count: "exact" }).eq("school_id",schoolId)
        .order("entry_date",{ascending:false}).order("created_at",{ascending:false})
        .range(rows.length, rows.length + 49);
      if (error) throw error;
      const nextRows = (data ?? []) as Row[];
      setRows((current) => [...current, ...nextRows]);
      const loaded = rows.length + nextRows.length;
      setDiaryTotal(count ?? loaded);
      setDiaryHasMore((count ?? loaded) > loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load older diary entries.");
    } finally {
      setLoadingMoreDiary(false);
    }
  }

  async function run(action: () => Promise<unknown>, success: string) {
    setSaving(true); setError(""); setNotice("");
    try { await action(); setNotice(success); setDraft({}); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "The action could not be completed."); }
    finally { setSaving(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canCreate) { setError("You do not have permission to create student records."); return; }
    if (pageSlug === "prefects") {
      await run(async () => {
        if (!draft.student_id || !draft.title?.trim()) throw new Error("Select a student and enter the prefect role.");
        const { error } = await table("people","student_prefects").insert({ school_id:schoolId, student_id:draft.student_id, title:draft.title.trim(), starts_on:draft.starts_on || today(), ends_on:draft.ends_on || null, notes:draft.notes || null });
        if (error) throw error;
      }, "Prefect assignment saved.");
    } else if (pageSlug === "diary") {
      await run(async () => {
        const title = draft.title?.trim() ?? "";
        const content = draft.content?.trim() ?? "";
        if (!title || !content) throw new Error("Diary title and entry are required.");
        if (title.length > 160) throw new Error("Diary title must be 160 characters or fewer.");
        if (content.length > 10000) throw new Error("Diary entry must be 10,000 characters or fewer.");
        const { error } = await table("people","student_diary_entries").insert({ school_id:schoolId, student_id:draft.student_id || null, entry_date:draft.entry_date || today(), title, content, category:draft.category || "general", visibility:draft.visibility || String(settings.default_diary_visibility ?? "staff") });
        if (error) throw error;
      }, "Diary entry published.");
    } else if (pageSlug === "applications") {
      await run(async () => {
        if (!draft.student_id || !draft.application_type?.trim()) throw new Error("Select a student and application type.");
        const { error } = await table("people","student_service_applications").insert({ school_id:schoolId, student_id:draft.student_id, application_type:draft.application_type.trim(), details:{ description:draft.description || "", requested_date:draft.requested_date || "" } });
        if (error) throw error;
      }, "Student application submitted.");
    } else if (pageSlug === "enrollment") {
      await run(async () => {
        if (!draft.student_id || !draft.session_id || !draft.class_id || !draft.section_id) throw new Error("Student, session, class and section are required.");
        const { error } = await table("people","student_enrollments").insert({ school_id:schoolId, student_id:draft.student_id, session_id:draft.session_id, class_id:draft.class_id, section_id:draft.section_id, roll_number:draft.roll_number || null, enrollment_status:"active" });
        if (error) throw error;
      }, "Student enrollment created.");
    } else if (pageSlug === "sibling-verification") {
      await run(async () => {
        if (!draft.student_id || !draft.sibling_student_id || draft.student_id === draft.sibling_student_id) throw new Error("Choose two different students.");
        const { error } = await table("people","student_sibling_links").insert({ school_id:schoolId, student_id:draft.student_id, sibling_student_id:draft.sibling_student_id, relationship:draft.relationship || "Sibling", notes:draft.notes || null });
        if (error) throw error;
      }, "Sibling verification request created.");
    }
  }

  async function changeStatus(row: Row, column: string, value: string, success: string) {
    if (!canUpdate) return;
    await run(async () => {
      const { error } = await table("people", pageSlug === "prefects" ? "student_prefects" : pageSlug === "applications" ? "student_service_applications" : pageSlug === "enrollment" ? "student_enrollments" : "student_sibling_links")
        .update({ [column]:value, ...(pageSlug === "sibling-verification" ? { verified_at:value === "verified" ? new Date().toISOString() : null } : {}) })
        .eq("school_id",schoolId).eq("id",row.id);
      if (error) throw error;
    },success);
  }

  async function reviewProfile(row: Row, decision: "approved" | "rejected") {
    if (!canUpdate) return;
    await run(async () => {
      // The generated database type is refreshed independently from this feature migration.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { error } = await (supabase as any).rpc("review_student_profile_update_request", {
        p_school_id:schoolId,p_request_id:row.id,p_decision:decision,p_review_note:draft.review_note || null,
      });
      if (error) throw error;
    }, "Profile update request " + decision + ".");
  }

  async function deleteRow(row: Row, tableName: string) {
    if (!canUpdate || !(await confirmDialog({title:"Delete record?",message:"This record will be permanently deleted.",confirmLabel:"Delete",destructive:true}))) return;
    await run(async () => {
      const { error } = await table("people",tableName).delete().eq("school_id",schoolId).eq("id",row.id);
      if (error) throw error;
    }, "Record deleted.");
  }

  const pageTitle = titleFor(pageSlug);
  const totalActive = rows.filter((r) => (r.status ?? r.enrollment_status) === "active").length;
  const pending = rows.filter((r) => r.status === "pending" || r.verification_status === "pending").length;
  const studentsWithoutGuardian = students.filter((s) => !((settings.guardians as Row[] | undefined) ?? []).some((g) => g.student_id === s.id));
  const unEnrolled = students.filter((s) => !rows.some((r) => r.student_id === s.id && (r.enrollment_status ?? "active") === "active"));

  if (permissions.loading || loading) return <ModuleLoadingState label={pageTitle} />;
  if (!canView) return <div className="rounded-lg border bg-card p-8 text-sm text-muted-foreground">You do not have permission to view student workspaces.</div>;

  return <section className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Students / Workspace</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{pageTitle}</h2><p className="mt-1 text-sm text-muted-foreground">{pageDescription(pageSlug)}</p></div>
      <div className="flex gap-2"><button type="button" className={secondary} onClick={() => void load()} disabled={loading}><RefreshCw className="size-4" />Refresh</button><Link to="/app?module=students&page=records" className={secondary}>Student records</Link></div>
    </div>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    <div className="relative max-w-sm"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input className={field+" pl-9"} value={search} onChange={e=>setSearch(e.target.value)} placeholder={"Search "+pageTitle.toLowerCase()+"..."} /></div>
    {pageSlug === "prefects" && <>
      <div className="grid gap-3 sm:grid-cols-3"><Stat title="Total assignments" value={rows.length} detail="All prefect appointments" /><Stat title="Active prefects" value={totalActive} detail="Currently serving" /><Stat title="Students" value={students.length} detail="In this school" /></div>
      {canCreate && <form onSubmit={(e)=>void submit(e)} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field title="Student"><select className={field} value={draft.student_id ?? ""} onChange={e=>set("student_id",e.target.value)} required><option value="">Select student</option>{students.map(s=><option key={s.id} value={s.id}>{s.student_code} — {s.first_name} {s.last_name}</option>)}</select></Field>
        <Field title="Prefect role"><input className={field} value={draft.title ?? ""} onChange={e=>set("title",e.target.value)} placeholder="Class Prefect" required /></Field>
        <Field title="Start date"><input type="date" className={field} value={draft.starts_on ?? today()} onChange={e=>set("starts_on",e.target.value)} /></Field>
        <Field title="End date"><input type="date" className={field} value={draft.ends_on ?? ""} onChange={e=>set("ends_on",e.target.value)} /></Field>
        <div className="flex items-end"><button className={primary} disabled={saving}><Plus className="size-4" />Assign prefect</button></div>
      </form>}
      <RowsTable rows={filteredRows} columns={[["Student",r=>studentName(r.student_id)],["Role",r=>r.title],["Period",r=>r.starts_on+" → "+(r.ends_on || "Ongoing")],["Status",r=>r.status]]} onAction={r=>void changeStatus(r,"status","ended","Prefect appointment ended.")} actionLabel="End appointment" canUpdate={canUpdate} />
    </>}
    {pageSlug === "diary" && <>
      <div className="grid gap-3 sm:grid-cols-3"><Stat title="Entries" value={diaryTotal} detail="All diary posts in this school" /><Stat title="Student-specific" value={rows.filter(r=>r.student_id).length} detail="Linked to a student" /><Stat title="School-wide" value={rows.filter(r=>!r.student_id).length} detail="Visible to the school" /></div>
      {canCreate && <form onSubmit={e=>void submit(e)} className="space-y-3 rounded-lg border bg-card p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field title="Student (optional)"><select className={field} value={draft.student_id ?? ""} onChange={e=>set("student_id",e.target.value)}><option value="">All students</option>{students.map(s=><option key={s.id} value={s.id}>{s.student_code} — {s.first_name}</option>)}</select></Field><Field title="Date"><input type="date" className={field} value={draft.entry_date ?? today()} onChange={e=>set("entry_date",e.target.value)} /></Field><Field title="Category"><select className={field} value={draft.category ?? "general"} onChange={e=>set("category",e.target.value)}><option value="general">General</option><option value="academic">Academic</option><option value="behaviour">Behaviour</option><option value="homework">Homework</option><option value="notice">Notice</option></select></Field><Field title="Visibility"><select className={field} value={draft.visibility ?? String(settings.default_diary_visibility ?? "staff")} onChange={e=>set("visibility",e.target.value)}><option value="staff">Staff only</option><option value="student">Student</option><option value="parent">Parent / Guardian</option></select></Field></div>
        <Field title="Title"><input className={field} maxLength={160} value={draft.title ?? ""} onChange={e=>set("title",e.target.value)} required placeholder="Diary title (max 160 characters)" /></Field>
        <Field title="Entry"><textarea className="min-h-24 w-full rounded-md border bg-background p-3 text-sm" maxLength={10000} value={draft.content ?? ""} onChange={e=>set("content",e.target.value)} required placeholder="Write diary entry (max 10,000 characters)..." /></Field>
        <button className={primary} disabled={saving}><Plus className="size-4" />Publish entry</button>
      </form>}
      <RowsTable rows={filteredRows} columns={[["Date",r=>r.entry_date],["Student",r=>r.student_id ? studentName(r.student_id) : "All students"],["Title",r=>r.title],["Category",r=>r.category],["Visibility",r=>r.visibility]]} onAction={r=>void deleteRow(r,"student_diary_entries")} actionLabel="Delete" canUpdate={canUpdate} />
      {diaryHasMore && <div className="flex justify-center"><button type="button" className={secondary} onClick={() => void loadMoreDiary()} disabled={loadingMoreDiary}>{loadingMoreDiary ? "Loading older entries..." : "Load older entries"}</button></div>}
    </>}
    {pageSlug === "applications" && <>
      <div className="grid gap-3 sm:grid-cols-3"><Stat title="Applications" value={rows.length} detail="Student service requests" /><Stat title="Pending review" value={pending} detail="Awaiting decision" /><Stat title="Approved" value={rows.filter(r=>r.status==="approved").length} detail="Accepted requests" /></div>
      {canCreate && <form onSubmit={e=>void submit(e)} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field title="Student"><select className={field} value={draft.student_id ?? ""} onChange={e=>set("student_id",e.target.value)} required><option value="">Select student</option>{students.map(s=><option key={s.id} value={s.id}>{s.student_code} — {s.first_name}</option>)}</select></Field>
        <Field title="Application type"><select className={field} value={draft.application_type ?? ""} onChange={e=>set("application_type",e.target.value)} required><option value="">Select type</option><option>Leave</option><option>Transfer certificate</option><option>Bonafide certificate</option><option>Fee concession</option><option>Subject change</option><option>Other</option></select></Field>
        <Field title="Requested date"><input type="date" className={field} value={draft.requested_date ?? ""} onChange={e=>set("requested_date",e.target.value)} /></Field>
        <Field title="Details"><input className={field} value={draft.description ?? ""} onChange={e=>set("description",e.target.value)} placeholder="Brief reason" /></Field>
        <button className={primary} disabled={saving}><Plus className="size-4" />Submit application</button>
      </form>}
      <RowsTable rows={filteredRows} columns={[["Student",r=>studentName(r.student_id)],["Application",r=>r.application_type],["Submitted",r=>new Date(r.submitted_at).toLocaleDateString()],["Status",r=>r.status]]} onAction={r=>void changeStatus(r,"status","approved","Application approved.")} actionLabel="Approve" onSecondaryAction={r=>void changeStatus(r,"status","rejected","Application rejected.")} secondaryActionLabel="Reject" canUpdate={canUpdate} />
      {canUpdate && rows.some(r=>r.status==="pending") && <div className="text-xs text-muted-foreground">Use the row action to approve pending applications. Rejections can be recorded from the status action in the next workflow iteration.</div>}
    </>}
    {pageSlug === "enrollment" && <>
      <div className="grid gap-3 sm:grid-cols-3"><Stat title="Enrollment records" value={rows.length} detail="Across all sessions" /><Stat title="Active enrollments" value={totalActive} detail="Current enrollment status" /><Stat title="Not enrolled" value={unEnrolled.length} detail="Students without active enrollment" /></div>
      {canCreate && <form onSubmit={e=>void submit(e)} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6">
        <Field title="Student"><select className={field} value={draft.student_id ?? ""} onChange={e=>set("student_id",e.target.value)} required><option value="">Student</option>{students.map(s=><option key={s.id} value={s.id}>{s.student_code} — {s.first_name}</option>)}</select></Field>
        <Field title="Academic session"><select className={field} value={draft.session_id ?? ""} onChange={e=>set("session_id",e.target.value)} required><option value="">Session</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field title="Class"><select className={field} value={draft.class_id ?? ""} onChange={e=>{set("class_id",e.target.value);set("section_id","");}} required><option value="">Class</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field title="Section"><select className={field} value={draft.section_id ?? ""} onChange={e=>set("section_id",e.target.value)} required><option value="">Section</option>{sections.filter(s=>s.class_id===draft.class_id).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field title="Roll number"><input className={field} value={draft.roll_number ?? ""} onChange={e=>set("roll_number",e.target.value)} /></Field>
        <div className="flex items-end"><button className={primary} disabled={saving}><Plus className="size-4" />Enroll</button></div>
      </form>}
      <RowsTable rows={filteredRows} columns={[["Student",r=>studentName(r.student_id)],["Session",r=>sessions.find(s=>s.id===r.session_id)?.name ?? "—"],["Class",r=>classes.find(c=>c.id===r.class_id)?.name ?? "—"],["Section",r=>sections.find(s=>s.id===r.section_id)?.name ?? "—"],["Roll",r=>r.roll_number ?? "—"],["Status",r=>r.enrollment_status ?? "active"]]} onAction={r=>void changeStatus(r,"enrollment_status","inactive","Enrollment marked inactive.")} actionLabel="Deactivate" canUpdate={canUpdate} />
    </>}
    {pageSlug === "sibling-verification" && <>
      <div className="grid gap-3 sm:grid-cols-3"><Stat title="Links submitted" value={rows.length} detail="Sibling relationships" /><Stat title="Pending verification" value={pending} detail="Need review" /><Stat title="Verified" value={rows.filter(r=>r.verification_status==="verified").length} detail="Confirmed relationships" /></div>
      {canCreate && <form onSubmit={e=>void submit(e)} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-4">
        <Field title="Student"><select className={field} value={draft.student_id ?? ""} onChange={e=>set("student_id",e.target.value)} required><option value="">Select student</option>{students.map(s=><option key={s.id} value={s.id}>{s.student_code} — {s.first_name}</option>)}</select></Field>
        <Field title="Sibling"><select className={field} value={draft.sibling_student_id ?? ""} onChange={e=>set("sibling_student_id",e.target.value)} required><option value="">Select sibling</option>{students.filter(s=>s.id!==draft.student_id).map(s=><option key={s.id} value={s.id}>{s.student_code} — {s.first_name}</option>)}</select></Field>
        <Field title="Relationship"><select className={field} value={draft.relationship ?? "Sibling"} onChange={e=>set("relationship",e.target.value)}><option>Sibling</option><option>Brother</option><option>Sister</option><option>Twin</option></select></Field>
        <div className="flex items-end"><button className={primary} disabled={saving}><Plus className="size-4" />Add for verification</button></div>
      </form>}
      <RowsTable rows={filteredRows} columns={[["Student",r=>studentName(r.student_id)],["Sibling",r=>studentName(r.sibling_student_id)],["Relationship",r=>r.relationship],["Verification",r=>r.verification_status]]} onAction={r=>void changeStatus(r,"verification_status","verified","Sibling relationship verified.")} actionLabel="Verify" onSecondaryAction={r=>void changeStatus(r,"verification_status","rejected","Sibling relationship rejected.")} secondaryActionLabel="Reject" canUpdate={canUpdate} />
    </>}
    {pageSlug === "profile-update-requests" && <>
      <div className="grid gap-3 sm:grid-cols-3"><Stat title="Requests" value={rows.length} detail="Profile change requests" /><Stat title="Pending" value={pending} detail="Awaiting review" /><Stat title="Approved" value={rows.filter(r=>r.status==="approved").length} detail="Changes applied" /></div>
      <div className="rounded-lg border bg-card p-4"><p className="text-sm font-medium">Review note (optional)</p><input className={field+" mt-2"} value={draft.review_note ?? ""} onChange={e=>set("review_note",e.target.value)} placeholder="Add a note before approving or rejecting" /></div>
      {filteredRows.length ? <div className="space-y-3">{filteredRows.map(r=><article key={r.id} className="rounded-lg border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">{studentName(r.student_id)}</h3><p className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()} · {r.reason || "No reason supplied"}</p></div><span className={"rounded-full px-2.5 py-1 text-xs "+statusClass(r.status)}>{r.status}</span></div><pre className="mt-3 overflow-x-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(r.requested_changes,null,2)}</pre>{canUpdate && r.status==="pending" && <div className="mt-3 flex gap-2"><button className={primary} onClick={()=>void reviewProfile(r,"approved")} disabled={saving}><Check className="size-4" />Approve & apply</button><button className={secondary} onClick={()=>void reviewProfile(r,"rejected")} disabled={saving}><X className="size-4" />Reject</button></div>}</article>)}</div> : <Empty>No profile update requests yet.</Empty>}
    </>}
    {pageSlug === "reports" && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Stat title="Students" value={students.length} detail="All student profiles" /><Stat title="Active enrollments" value={rows.filter(r=>r.enrollment_status==="active").length} detail="Across academic sessions" /><Stat title="Attendance entries" value={attendanceRows.length} detail="Last 30 days" /><Stat title="Service applications" value={(settings.applications as Row[] | undefined)?.length ?? 0} detail="All submitted requests" /></div>
      <div className="grid gap-4 lg:grid-cols-2"><article className="rounded-lg border bg-card p-4"><h3 className="font-semibold">Attendance summary · last 30 days</h3><div className="mt-4 space-y-3">{["present","absent","late","leave"].map(s=><div key={s} className="flex items-center justify-between text-sm"><span className="capitalize">{s}</span><strong>{attendanceRows.filter(r=>r.status===s).length}</strong></div>)}</div></article><article className="rounded-lg border bg-card p-4"><h3 className="font-semibold">Enrollment status</h3><div className="mt-4 space-y-3">{["active","inactive","transferred","completed"].map(s=><div key={s} className="flex items-center justify-between text-sm"><span className="capitalize">{s}</span><strong>{rows.filter(r=>r.enrollment_status===s).length}</strong></div>)}</div></article></div>
    </>}
    {pageSlug === "data-checks" && <>
      <div className="grid gap-3 sm:grid-cols-3"><Stat title="Student profiles" value={students.length} detail="Checked in current school" /><Stat title="Missing guardian" value={studentsWithoutGuardian.length} detail="Need guardian linkage" /><Stat title="Missing enrollment" value={unEnrolled.length} detail="No active enrollment" /></div>
      <div className="rounded-lg border bg-card"><div className="border-b p-4"><h3 className="font-semibold">Data quality checks</h3><p className="mt-1 text-xs text-muted-foreground">Review records that may need completion.</p></div>{[
        {title:"Students without a guardian",items:studentsWithoutGuardian.map(s=>studentName(s.id)),count:studentsWithoutGuardian.length},
        {title:"Students without an active enrollment",items:unEnrolled.map(s=>studentName(s.id)),count:unEnrolled.length},
        {title:"Students without email",items:students.filter(s=>!s.email).map(s=>studentName(s.id)),count:students.filter(s=>!s.email).length},
        {title:"Students without phone",items:students.filter(s=>!s.phone).map(s=>studentName(s.id)),count:students.filter(s=>!s.phone).length},
      ].map(group=><div key={group.title} className="border-b p-4 last:border-0"><div className="flex items-center justify-between"><p className="text-sm font-medium">{group.title}</p><span className={"rounded-full px-2 py-1 text-xs "+(group.count?"bg-amber-500/10 text-amber-700":"bg-emerald-500/10 text-emerald-700")}>{group.count} found</span></div>{group.count>0 && <ul className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">{group.items.slice(0,12).map((item,i)=><li key={i}>{item}</li>)}</ul>}</div>)}</div>
    </>}
    {pageSlug === "settings" && <>
      <div className="rounded-lg border bg-card p-4"><div className="flex items-center gap-2"><Settings2 className="size-5" /><div><h3 className="font-semibold">Student module settings</h3><p className="text-xs text-muted-foreground">Configure school-level student workflow defaults.</p></div></div>
        <form className="mt-4 space-y-4" onSubmit={e=>{e.preventDefault();if(!canUpdate)return;void run(async()=>{const {error}=await table("people","student_module_settings").upsert({school_id:schoolId,settings:{require_guardian: (draft.require_guardian ?? String(settings.require_guardian ?? false))==="true",default_diary_visibility:draft.default_diary_visibility || String(settings.default_diary_visibility ?? "staff"),student_code_prefix:draft.student_code_prefix || String(settings.student_code_prefix ?? "STU"),allow_sibling_self_link:(draft.allow_sibling_self_link ?? String(settings.allow_sibling_self_link ?? false))==="true"},updated_at:new Date().toISOString()},{onConflict:"school_id"});if(error)throw error;},"Student settings saved.");}}>
          {!canUpdate && <p className="text-xs text-muted-foreground">You have view-only access. Ask an administrator for student settings update permission.</p>}
          <fieldset disabled={!canUpdate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2"><Field title="Student ID prefix"><input className={field} value={draft.student_code_prefix ?? String(settings.student_code_prefix ?? "STU")} onChange={e=>set("student_code_prefix",e.target.value)} placeholder="STU" /></Field><Field title="Default diary visibility"><select className={field} value={draft.default_diary_visibility ?? String(settings.default_diary_visibility ?? "staff")} onChange={e=>set("default_diary_visibility",e.target.value)}><option value="staff">Staff only</option><option value="student">Student</option><option value="parent">Parent / Guardian</option></select></Field></div>
          {[
            ["require_guardian","Require guardian on student profile"],
            ["allow_sibling_self_link","Allow sibling links without staff review"],
          ].map(([key,text])=><label key={key} className="flex items-center gap-3 text-sm"><input type="checkbox" checked={(draft[key] ?? String(settings[key] ?? false))==="true"} onChange={e=>set(key,String(e.target.checked))} />{text}</label>)}
          <p className="text-xs text-muted-foreground">Enrollment requirements are managed through the Enrollment workflow; an independent toggle is not available until the full student-to-enrollment creation flow is supported.</p>
          <button className={primary} disabled={saving || !canUpdate}><Check className="size-4" />Save settings</button>
          </fieldset>
        </form>
      </div>
    </>}
  </section>;
}

function pageDescription(slug: string) {
  const descriptions: Record<string,string> = {
    prefects:"Appoint class and school prefects, track their terms and manage active assignments.",
    diary:"Publish student diary notes, homework, behaviour updates and school notices.",
    applications:"Receive and review student service applications and requests.",
    enrollment:"Enroll students into academic sessions, classes and sections and manage enrollment status.",
    "sibling-verification":"Link siblings within the school and verify family relationships.",
    "profile-update-requests":"Review requested student profile changes and apply approved updates.",
    reports:"Review student enrollment, attendance and service application summaries.",
    "data-checks":"Find missing student information, guardian links and active enrollments.",
    settings:"Manage student module defaults and school-specific workflow settings.",
  };
  return descriptions[slug] ?? "Manage student information for your school.";
}

function RowsTable({ rows, columns, onAction, actionLabel, canUpdate, onSecondaryAction, secondaryActionLabel }: {
  rows: Row[]; columns: [string,(row:Row)=>string][]; onAction:(row:Row)=>void; actionLabel:string; canUpdate:boolean; onSecondaryAction?:(row:Row)=>void; secondaryActionLabel?:string;
}) {
  const [query,setQuery] = useState("");
  const filtered = rows.filter(r=>!query || columns.some(([,get])=>get(r).toLowerCase().includes(query.toLowerCase())));
  return <div className="overflow-hidden rounded-lg border bg-card">
    <div className="flex items-center justify-between gap-3 border-b p-3"><p className="text-sm font-medium">Records <span className="text-muted-foreground">({filtered.length})</span></p><div className="relative w-full max-w-xs"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={query} onChange={e=>setQuery(e.target.value)} className={field+" pl-9"} placeholder="Search records" /></div></div>
    {filtered.length===0 ? <Empty>No matching records found.</Empty> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{columns.map(([title])=><th key={title} className="px-4 py-3 font-medium">{title}</th>)}{canUpdate&&<th className="px-4 py-3">Action</th>}</tr></thead><tbody className="divide-y">{filtered.map(row=><tr key={row.id} className="hover:bg-muted/30">{columns.map(([title,get])=><td key={title} className="max-w-[260px] truncate px-4 py-3">{title==="Status"||title==="Verification"?<span className={"rounded-full px-2 py-1 text-xs "+statusClass(get(row))}>{get(row)}</span>:get(row)}</td>)}{canUpdate&&<td className="px-4 py-3"><div className="flex gap-1"><button type="button" className={secondary+" h-8"} onClick={()=>onAction(row)}>{actionLabel}</button>{onSecondaryAction&&<button type="button" className={secondary+" h-8"} onClick={()=>onSecondaryAction(row)}>{secondaryActionLabel ?? "Reject"}</button>}</div></td>}</tr>)}</tbody></table></div>}
  </div>;
}
