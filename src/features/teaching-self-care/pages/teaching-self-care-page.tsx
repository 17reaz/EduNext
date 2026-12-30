import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import ModuleLoadingState from "@/components/modules/module-loading-state";
import { CalendarDays, CheckCircle2, Clock3, Inbox, RefreshCw, Send, UserRound, Wallet, Pencil, Plus, Trash2, LogOut, Printer } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { localDateInputValue } from "@/lib/date-only";

/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase custom-schema rows are dynamically shaped. */
type Row = Record<string, any> & { id: string };
const db = supabase as any;
const today = () => localDateInputValue();
const money = (value: unknown) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(Number(value ?? 0));
const tabs = [
  { slug: "my-teaching-day", label: "My teaching day", icon: CalendarDays },
  { slug: "my-profile", label: "My profile", icon: UserRound },
  { slug: "attendance-leave", label: "Attendance & leave", icon: Clock3 },
  { slug: "salary-payslips", label: "Salary & payslips", icon: Wallet },
  { slug: "inbox", label: "Inbox", icon: Inbox },
  { slug: "employee-directory", label: "Employee directory", icon: UserRound },
];

export default function TeachingSelfCarePage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const confirmDialog = useConfirmDialog();
  const access = useSchoolPermissions(schoolId);
  const canViewDirectory = access.permissions.includes("teaching-self-care.employee_directory.view");
  const [userId, setUserId] = useState("");
  const [staff, setStaff] = useState<Row | null>(null);
  const [profile, setProfile] = useState<Row | null>(null);
  const [directory, setDirectory] = useState<Row[]>([]);
  const [routines, setRoutines] = useState<Row[]>([]);
  const [assignments, setAssignments] = useState<Row[]>([]);
  const [academicNames, setAcademicNames] = useState<Record<string, string>>({});
  const [lessons, setLessons] = useState<Row[]>([]);
  const [leaveBalances, setLeaveBalances] = useState<Row[]>([]);
  const [lessonForm, setLessonForm] = useState({ assignment_id: "", title: "", learning_objectives: "", lesson_content: "", planned_date: today(), status: "draft" });
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [attendance, setAttendance] = useState<Row[]>([]);
  const [leaves, setLeaves] = useState<Row[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<Row[]>([]);
  const [payroll, setPayroll] = useState<Row[]>([]);
  const [periods, setPeriods] = useState<Row[]>([]);
  const [inbox, setInbox] = useState<Row[]>([]);
  const [sent, setSent] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [leaveForm, setLeaveForm] = useState({ leave_type_id: "", start_date: today(), end_date: today(), reason: "" });
  const [profileReason, setProfileReason] = useState("");
  const [profileChanges, setProfileChanges] = useState({ phone: "", email: "", present_address: "", emergency_contact_name: "", emergency_contact_phone: "" });
  const [messageForm, setMessageForm] = useState({ recipient: "", subject: "", body: "" });

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError("");
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const uid = authData.user?.id ?? "";
      setUserId(uid);
      if (!uid) throw new Error("Please sign in again to open your employee workspace.");

      const { data: ownStaff, error: staffError } = await db.schema("people").from("staff")
        .select("id,school_id,user_id,employee_code,full_name,designation,phone,joining_date,status")
        .eq("school_id", schoolId).eq("user_id", uid).maybeSingle();
      if (staffError) throw staffError;
      setStaff(ownStaff);
      if (!ownStaff) {
        setProfile(null); setDirectory([]); setRoutines([]); setAssignments([]); setLessons([]); setLeaveBalances([]);
        setAttendance([]); setLeaves([]); setPayroll([]); setInbox([]); setSent([]);
        return;
      }

      const results = await Promise.all([
        db.from("hr_employee_profiles").select("*").eq("school_id", schoolId).eq("staff_id", ownStaff.id).maybeSingle(),
        db.from("hr_employee_attendance").select("*").eq("school_id", schoolId).eq("staff_id", ownStaff.id).order("attendance_date", { ascending: false }).limit(60),
        db.from("hr_leave_applications").select("*,hr_leave_types(name)").eq("school_id", schoolId).eq("staff_id", ownStaff.id).order("created_at", { ascending: false }).limit(60),
        db.from("hr_leave_types").select("id,name,annual_quota,is_paid").eq("school_id", schoolId).eq("is_active", true).order("name"),
        db.from("hr_payroll_entries").select("*").eq("school_id", schoolId).eq("staff_id", ownStaff.id).order("created_at", { ascending: false }).limit(24),
        db.from("hr_payroll_periods").select("*").eq("school_id", schoolId).order("period_start", { ascending: false }).limit(24),
        db.schema("academics").from("class_routines").select("*").eq("school_id", schoolId).eq("staff_id", ownStaff.id).order("weekday").order("period_no"),
        db.schema("academics").from("teacher_assignments").select("*").eq("school_id", schoolId).eq("staff_id", ownStaff.id).limit(100),
        db.schema("academics").from("lesson_plans").select("*").eq("school_id", schoolId).eq("staff_id", ownStaff.id).order("planned_date", { ascending: true }).limit(100),
        canViewDirectory ? db.rpc("get_school_staff_directory", { p_school_id: schoolId }) : Promise.resolve({ data: [], error: null }),
        db.schema("communications").from("message_recipients").select("id,message_id,read_at,created_at").eq("school_id", schoolId).eq("recipient_user_id", uid).order("created_at", { ascending: false }).limit(100),
        db.schema("communications").from("messages").select("id,subject,body,created_by,created_at").eq("school_id", schoolId).eq("created_by", uid).order("created_at", { ascending: false }).limit(100),
        db.rpc("get_my_leave_balances", { p_school_id: schoolId, p_balance_year: new Date().getFullYear() }),
        db.schema("academics").from("classes").select("id,name").eq("school_id", schoolId),
        db.schema("academics").from("sections").select("id,name").eq("school_id", schoolId),
        db.schema("academics").from("subjects").select("id,name").eq("school_id", schoolId),
      ]);
      const [profileResult, attendanceResult, leaveResult, leaveTypeResult, payrollResult, periodResult, routineResult, assignmentResult, lessonResult, directoryResult, recipientResult, sentResult, leaveBalanceResult, classResult, sectionResult, subjectResult] = results;
      for (let index = 0; index < results.length; index += 1) { if (index !== 9 && results[index].error) throw results[index].error; }
      setProfile(profileResult.data);
      setProfileChanges({
        phone: ownStaff.phone ?? "", email: profileResult.data?.email ?? "",
        present_address: profileResult.data?.present_address ?? "",
        emergency_contact_name: profileResult.data?.emergency_contact_name ?? "",
        emergency_contact_phone: profileResult.data?.emergency_contact_phone ?? "",
      });
      setAttendance(attendanceResult.data ?? []);
      setLeaves(leaveResult.data ?? []);
      setLeaveTypes(leaveTypeResult.data ?? []);
      setPayroll(payrollResult.data ?? []);
      setPeriods(periodResult.data ?? []);
      setRoutines(routineResult.data ?? []);
      setAssignments(assignmentResult.data ?? []);
      setLessons(lessonResult.data ?? []);
      setLeaveBalances(leaveBalanceResult.data ?? []);
      setAcademicNames(Object.fromEntries([...(classResult.data ?? []), ...(sectionResult.data ?? []), ...(subjectResult.data ?? [])].map((item: Row) => [item.id, item.name])));
      setDirectory(directoryResult.error ? [] : directoryResult.data ?? []);
      const recipientRows = recipientResult.data ?? [];
      const messageIds = recipientRows.map((row: Row) => row.message_id);
      let receivedMessages: Row[] = [];
      if (messageIds.length) {
        const { data, error: messagesError } = await db.schema("communications").from("messages")
          .select("id,subject,body,created_by,created_at").eq("school_id", schoolId).in("id", messageIds);
        if (messagesError) throw messagesError;
        receivedMessages = (data ?? []).map((message: Row) => ({
          ...message, recipient_row_id: recipientRows.find((row: Row) => row.message_id === message.id)?.id,
          read_at: recipientRows.find((row: Row) => row.message_id === message.id)?.read_at,
        }));
      }
      setInbox(receivedMessages);
      setSent(sentResult.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load your employee workspace.");
    } finally {
      setLoading(false);
    }
  }, [schoolId, canViewDirectory]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load performs asynchronous Supabase requests before updating state.
  useEffect(() => { void load(); }, [load]);

  const submitLeave = async (event: FormEvent) => {
    event.preventDefault();
    if (!staff) return;
    if (leaveForm.end_date < leaveForm.start_date) { setError("End date must be on or after start date."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const days = Math.round((new Date(leaveForm.end_date).getTime() - new Date(leaveForm.start_date).getTime()) / 86400000) + 1;
      const { error: insertError } = await db.from("hr_leave_applications").insert({
        school_id: schoolId, staff_id: staff.id, leave_type_id: leaveForm.leave_type_id,
        start_date: leaveForm.start_date, end_date: leaveForm.end_date, days, reason: leaveForm.reason.trim(),
      });
      if (insertError) throw insertError;
      setLeaveForm({ leave_type_id: "", start_date: today(), end_date: today(), reason: "" });
      setNotice("Leave application submitted."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to submit leave application."); }
    finally { setSaving(false); }
  };

  const submitLessonPlan = async (event: FormEvent) => {
    event.preventDefault();
    if (!staff || !lessonForm.assignment_id) { setError("Choose one of your assigned classes and subjects."); return; }
    if (!lessonForm.title.trim()) { setError("Lesson title is required."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const { error: saveError } = await db.rpc("save_teacher_lesson_plan", {
        p_school_id: schoolId, p_assignment_id: lessonForm.assignment_id,
        p_title: lessonForm.title.trim(), p_learning_objectives: lessonForm.learning_objectives.trim() || null,
        p_lesson_content: lessonForm.lesson_content.trim() || null,
        p_planned_date: lessonForm.planned_date || null, p_status: lessonForm.status,
        p_lesson_plan_id: editingLessonId,
      });
      if (saveError) throw saveError;
      setLessonForm({ assignment_id: "", title: "", learning_objectives: "", lesson_content: "", planned_date: today(), status: "draft" });
      setEditingLessonId(null); setNotice(editingLessonId ? "Lesson plan updated." : "Lesson plan saved."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save lesson plan."); }
    finally { setSaving(false); }
  };

  const editLesson = (lesson: Row) => {
    const assignment = assignments.find((item) => item.class_id === lesson.class_id && item.session_id === lesson.session_id && item.subject_id === lesson.subject_id && item.section_id === lesson.section_id);
    if (!assignment) { setError("The original teaching assignment is no longer available."); return; }
    setLessonForm({ assignment_id: assignment.id, title: lesson.title ?? "", learning_objectives: lesson.learning_objectives ?? "", lesson_content: lesson.lesson_content ?? "", planned_date: lesson.planned_date ?? today(), status: lesson.status === "completed" ? "completed" : lesson.status === "submitted" ? "submitted" : "draft" });
    setEditingLessonId(lesson.id); setError(""); setNotice("");
  };

  const deleteLesson = async (lesson: Row) => {
    if (!(await confirmDialog({title:"Delete draft lesson plan?",message:"This draft lesson plan will be permanently deleted.",confirmLabel:"Delete draft",destructive:true}))) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const { error: deleteError } = await db.rpc("delete_teacher_lesson_plan", { p_school_id: schoolId, p_lesson_plan_id: lesson.id });
      if (deleteError) throw deleteError;
      setNotice("Draft lesson plan deleted."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to delete lesson plan."); }
    finally { setSaving(false); }
  };

  const checkOutToday = async () => {
    setSaving(true); setError(""); setNotice("");
    try {
      const { error: checkOutError } = await db.rpc("teacher_attendance_check_out", { p_school_id: schoolId, p_attendance_date: today(), p_check_out: new Date().toTimeString().slice(0, 8) });
      if (checkOutError) throw checkOutError;
      setNotice("Attendance check-out recorded."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to check out."); }
    finally { setSaving(false); }
  };

  const submitProfileRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!staff) return;
    const changes = Object.fromEntries(Object.entries(profileChanges).filter(([key, value]) => value !== String(key === "phone" ? staff.phone ?? "" : profile?.[key] ?? "")));
    if (!Object.keys(changes).length) { setError("Change at least one profile field before submitting."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      const { error: insertError } = await db.from("hr_profile_update_requests").insert({
        school_id: schoolId, staff_id: staff.id, requested_changes: changes, reason: profileReason.trim() || null,
      });
      if (insertError) throw insertError;
      setProfileReason(""); setNotice("Profile update request sent to HR.");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to submit profile request."); }
    finally { setSaving(false); }
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true); setError(""); setNotice("");
    try {
      const { error: sendError } = await db.rpc("send_staff_message", {
        p_school_id: schoolId, p_recipient_user_id: messageForm.recipient,
        p_subject: messageForm.subject.trim(), p_body: messageForm.body.trim(),
      });
      if (sendError) throw sendError;
      setMessageForm({ recipient: "", subject: "", body: "" });
      setNotice("Message sent securely to the selected employee."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to send message."); }
    finally { setSaving(false); }
  };

  const markRead = async (row: Row) => {
    if (!row.recipient_row_id || row.read_at) return;
    const { error: updateError } = await db.schema("communications").from("message_recipients")
      .update({ read_at: new Date().toISOString() }).eq("id", row.recipient_row_id).eq("recipient_user_id", userId);
    if (updateError) { setError(updateError.message); return; }
    setInbox((current) => current.map((item) => item.id === row.id ? { ...item, read_at: new Date().toISOString() } : item));
  };

  const filteredDirectory = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return directory.filter((person) => [person.full_name, person.employee_code, person.designation].some((value) => String(value ?? "").toLowerCase().includes(needle)));
  }, [directory, search]);
  const pageTitle = tabs.find((tab) => tab.slug === pageSlug)?.label ?? "Teaching & Self-Care";
  const periodName = (id: string) => periods.find((period) => period.id === id)?.period_name ?? "Payroll period";
  const assignmentLabel = (assignment: Row, index: number) => [academicNames[assignment.class_id] ?? "Class", assignment.section_id ? academicNames[assignment.section_id] : null, academicNames[assignment.subject_id] ?? "Subject"].filter(Boolean).join(" · ") || "Teaching assignment " + (index + 1);
  const formatDate = (value?: string | null) => value ? new Date(value + (value.length === 10 ? "T00:00:00" : "")).toLocaleDateString() : "—";

  if (loading) return <ModuleLoadingState label="employee workspace" />;
  if (!staff) return <section className="rounded-lg border bg-card p-6"><h2 className="text-lg font-semibold">Employee account not linked</h2><p className="mt-2 max-w-2xl text-sm text-muted-foreground">This signed-in account is not linked to an active staff record in the selected school. Ask a school administrator to link your employee profile before using Teaching & Self-Care.</p>{error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}</section>;

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Teaching & Self-Care</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{pageTitle}</h2><p className="mt-1 text-sm text-muted-foreground">{staff.full_name} · {staff.designation ?? "School employee"} · {staff.employee_code}</p></div>
      <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><RefreshCw className="size-4" />Refresh</button>
    </header>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    <nav className="flex gap-1 overflow-x-auto rounded-lg border bg-card p-1" aria-label="Teaching and self-care pages">
      {tabs.filter((tab) => tab.slug !== "employee-directory" || canViewDirectory).map((tab) => { const Icon = tab.icon; return <a key={tab.slug} href={"/app?module=teaching-self-care&page=" + tab.slug} aria-current={pageSlug === tab.slug ? "page" : undefined} className={"inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-xs font-medium " + (pageSlug === tab.slug ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}><Icon className="size-3.5" />{tab.label}</a>; })}
    </nav>

    {pageSlug === "my-teaching-day" && <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-lg border bg-card p-4"><h3 className="font-semibold">My weekly timetable</h3><p className="mt-1 text-xs text-muted-foreground">Periods assigned to your staff account.</p>{routines.length ? <div className="mt-4 space-y-2">{routines.map((row) => <article key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"><div><p className="text-sm font-medium">Day {row.weekday} · Period {row.period_no}</p><p className="text-xs text-muted-foreground">{row.starts_at?.slice(0,5)}–{row.ends_at?.slice(0,5)}{row.room ? " · " + row.room : ""}</p></div><span className="text-xs text-muted-foreground">Class / subject assigned</span></article>)}</div> : <p className="mt-4 rounded-md border border-dashed p-5 text-sm text-muted-foreground">No class routine has been assigned yet.</p>}</section>
      <section className="rounded-lg border bg-card p-4"><h3 className="font-semibold">My teaching assignments</h3><p className="mt-1 text-xs text-muted-foreground">Class, section and subject responsibilities.</p>{assignments.length ? <div className="mt-4 space-y-2">{assignments.map((row) => <article key={row.id} className="rounded-md border p-3 text-sm"><p className="font-medium">Teaching assignment</p><p className="mt-1 text-xs text-muted-foreground">{assignmentLabel(row, assignments.indexOf(row))}</p></article>)}</div> : <p className="mt-4 rounded-md border border-dashed p-5 text-sm text-muted-foreground">No teaching assignments found.</p>}</section>
      <section className="rounded-lg border bg-card p-4 xl:col-span-2"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">My lesson plans</h3><p className="mt-1 text-xs text-muted-foreground">Create and manage plans only for your assigned classes and subjects.</p></div><span className="text-xs text-muted-foreground">{lessons.length} plans</span></div><div className="mt-3 grid gap-3 xl:grid-cols-[1fr_1fr]"><div className="space-y-2">{lessons.map((row) => <article key={row.id} className="rounded-md border p-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="text-sm font-medium">{row.title}</p><p className="mt-1 text-xs text-muted-foreground">{formatDate(row.planned_date)} · {row.status}</p></div><div className="flex shrink-0 gap-1">{row.status !== "completed" && <button type="button" onClick={() => editLesson(row)} className="rounded-md border p-2" aria-label="Edit lesson plan"><Pencil className="size-3.5" /></button>}{row.status === "draft" && <button type="button" onClick={() => void deleteLesson(row)} className="rounded-md border p-2 text-destructive" aria-label="Delete draft lesson plan"><Trash2 className="size-3.5" /></button>}</div></div>{row.learning_objectives && <p className="mt-2 text-xs text-muted-foreground">{row.learning_objectives}</p>}{row.lesson_content && <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-xs">{row.lesson_content}</p>}</article>)}{!lessons.length && <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">No lesson plans yet. Create your first plan using your assigned teaching schedule.</p>}</div><form onSubmit={submitLessonPlan} className="space-y-3 rounded-md border p-3"><h4 className="text-sm font-semibold">{editingLessonId ? "Edit lesson plan" : "Create lesson plan"}</h4><label className="block text-xs font-medium">Teaching assignment<select required value={lessonForm.assignment_id} onChange={(event) => setLessonForm((v) => ({...v,assignment_id:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Choose assigned class / subject</option>{assignments.map((item,index) => <option key={item.id} value={item.id}>{assignmentLabel(item,index)}</option>)}</select></label><label className="block text-xs font-medium">Lesson title<input required maxLength={160} value={lessonForm.title} onChange={(event) => setLessonForm((v) => ({...v,title:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" /></label><label className="block text-xs font-medium">Planned date<input type="date" value={lessonForm.planned_date} onChange={(event) => setLessonForm((v) => ({...v,planned_date:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm" /></label><label className="block text-xs font-medium">Learning objectives<textarea maxLength={4000} rows={2} value={lessonForm.learning_objectives} onChange={(event) => setLessonForm((v) => ({...v,learning_objectives:event.target.value}))} className="mt-1 w-full rounded-md border bg-background p-2 text-sm" /></label><label className="block text-xs font-medium">Lesson content / activities<textarea maxLength={20000} rows={4} value={lessonForm.lesson_content} onChange={(event) => setLessonForm((v) => ({...v,lesson_content:event.target.value}))} className="mt-1 w-full rounded-md border bg-background p-2 text-sm" /></label><label className="block text-xs font-medium">Status<select value={lessonForm.status} onChange={(event) => setLessonForm((v) => ({...v,status:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="draft">Draft</option><option value="submitted">Submitted</option><option value="completed">Completed</option></select></label><div className="flex gap-2"><button disabled={saving || !assignments.length} className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"><Plus className="size-4" />{saving ? "Saving…" : editingLessonId ? "Update plan" : "Save plan"}</button>{editingLessonId && <button type="button" onClick={() => {setEditingLessonId(null);setLessonForm({assignment_id:"",title:"",learning_objectives:"",lesson_content:"",planned_date:today(),status:"draft"});}} className="rounded-md border px-3 text-sm">Cancel</button>}</div>{!assignments.length && <p className="text-xs text-muted-foreground">Your school has not assigned a class/subject yet. Ask Academic Admin to configure your teaching assignment.</p>}</form></div></section>
    </div>}

    {pageSlug === "my-profile" && <div className="grid gap-4 xl:grid-cols-2">
      <section className="rounded-lg border bg-card p-5"><h3 className="font-semibold">Employment profile</h3><dl className="mt-4 grid grid-cols-2 gap-4 text-sm">{[["Employee code",staff.employee_code],["Name",staff.full_name],["Designation",staff.designation],["Joining date",formatDate(staff.joining_date)],["Status",staff.status],["Department",profile?.department],["Employment type",profile?.employment_type],["Email",profile?.email]].map(([label,value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 font-medium">{value || "—"}</dd></div>)}</dl></section>
      <form onSubmit={submitProfileRequest} className="space-y-3 rounded-lg border bg-card p-5"><div><h3 className="font-semibold">Request a profile correction</h3><p className="mt-1 text-xs text-muted-foreground">Changes are sent to HR for review; sensitive employment and bank fields are not editable here.</p></div>
        {([["phone","Phone"],["email","Email"],["present_address","Present address"],["emergency_contact_name","Emergency contact"],["emergency_contact_phone","Emergency contact phone"]] as const).map(([key,label]) => <label key={key} className="block text-sm">{label}<input value={profileChanges[key]} onChange={(event) => setProfileChanges((current) => ({...current,[key]:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label>)}
        <label className="block text-sm">Reason<input value={profileReason} onChange={(event) => setProfileReason(event.target.value)} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label>
        <button disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Submit for HR review</button>
      </form>
    </div>}

    {pageSlug === "attendance-leave" && <div className="grid gap-4 xl:grid-cols-[1fr_1.3fr]">
      <section className="space-y-3"><article className="rounded-lg border bg-card p-5"><h3 className="font-semibold">Today's attendance</h3><p className="mt-1 text-sm text-muted-foreground">Record your start and finish time for today.</p>{attendance.some((row) => row.attendance_date === today()) ? <div className="mt-4 space-y-3"><p className="inline-flex items-center gap-2 text-sm text-emerald-600"><CheckCircle2 className="size-4" />Attendance recorded</p><div className="grid grid-cols-2 gap-2 text-sm"><div className="rounded-md bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Check-in</p><p className="mt-1 font-semibold">{attendance.find((row) => row.attendance_date === today())?.check_in?.slice(0,5) ?? "—"}</p></div><div className="rounded-md bg-muted/50 p-3"><p className="text-xs text-muted-foreground">Check-out</p><p className="mt-1 font-semibold">{attendance.find((row) => row.attendance_date === today())?.check_out?.slice(0,5) ?? "Pending"}</p></div></div>{!attendance.find((row) => row.attendance_date === today())?.check_out && <button type="button" disabled={saving || !attendance.find((row) => row.attendance_date === today())?.check_in} onClick={() => void checkOutToday()} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"><LogOut className="size-4" />{saving ? "Saving…" : "Check out"}</button>}</div> : <button type="button" disabled={saving} onClick={async () => { setSaving(true); setError(""); setNotice(""); const { error: checkError } = await db.from("hr_employee_attendance").insert({school_id:schoolId,staff_id:staff.id,attendance_date:today(),check_in:new Date().toTimeString().slice(0,8),status:"present",recorded_by:userId}); if (checkError) setError(checkError.message); else { setNotice("Attendance check-in recorded."); await load(); } setSaving(false); }} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Check in today</button>}</article>
        <section className="rounded-lg border bg-card p-5"><h3 className="font-semibold">My leave balance · {new Date().getFullYear()}</h3><div className="mt-3 grid gap-2 sm:grid-cols-2">{leaveBalances.map((balance) => <article key={balance.leave_type_id} className="rounded-md border p-3"><div className="flex items-center justify-between gap-2"><p className="text-sm font-medium">{balance.leave_type_name}</p><span className="text-xs text-muted-foreground">{balance.is_paid ? "Paid" : "Unpaid"}</span></div><p className="mt-2 text-lg font-semibold tabular-nums">{Number(balance.available_days).toLocaleString()} <span className="text-xs font-normal text-muted-foreground">days available</span></p><p className="text-xs text-muted-foreground">Allocated {balance.allocated_days} · Carry forward {balance.carried_forward_days} · Used {balance.used_days}</p></article>)}</div>{!leaveBalances.length && <p className="mt-3 text-sm text-muted-foreground">No active leave types are configured for this school.</p>}</section><form onSubmit={submitLeave} className="space-y-3 rounded-lg border bg-card p-5"><h3 className="font-semibold">Apply for leave</h3><label className="block text-sm">Leave type<select required value={leaveForm.leave_type_id} onChange={(event) => setLeaveForm((v) => ({...v,leave_type_id:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="">Select leave type</option>{leaveTypes.map((type) => <option key={type.id} value={type.id}>{type.name} · {type.annual_quota} days</option>)}</select></label><div className="grid grid-cols-2 gap-2"><label className="text-sm">From<input required type="date" value={leaveForm.start_date} onChange={(event) => setLeaveForm((v) => ({...v,start_date:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-2" /></label><label className="text-sm">To<input required type="date" min={leaveForm.start_date} value={leaveForm.end_date} onChange={(event) => setLeaveForm((v) => ({...v,end_date:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-2" /></label></div><label className="block text-sm">Reason<textarea required value={leaveForm.reason} onChange={(event) => setLeaveForm((v) => ({...v,reason:event.target.value}))} rows={3} className="mt-1 w-full rounded-md border bg-background p-3" /></label><button disabled={saving || !leaveTypes.length} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Submit leave application</button></form></section>
      <section className="rounded-lg border bg-card p-5"><h3 className="font-semibold">Attendance history & leave applications</h3><div className="mt-4 space-y-2">{attendance.slice(0,10).map((row) => <article key={row.id} className="flex justify-between gap-3 border-b pb-2 text-sm"><span>{formatDate(row.attendance_date)} · {row.check_in?.slice(0,5) ?? "Attendance"}{row.check_out ? " – " + row.check_out.slice(0,5) : ""}</span><span className="capitalize text-muted-foreground">{row.status}</span></article>)}{leaves.map((row) => <article key={row.id} className="flex justify-between gap-3 rounded-md border p-3 text-sm"><div><p className="font-medium">{row.hr_leave_types?.name ?? "Leave"} · {row.days} day(s)</p><p className="text-xs text-muted-foreground">{formatDate(row.start_date)} – {formatDate(row.end_date)}</p></div><span className="text-xs capitalize">{row.status}</span></article>)}{!attendance.length && !leaves.length && <p className="text-sm text-muted-foreground">No attendance or leave history yet.</p>}</div></section>
    </div>}

    {pageSlug === "salary-payslips" && <section className="rounded-lg border bg-card p-5 print:border-0 print:p-0"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Salary & payslips</h3><p className="mt-1 text-xs text-muted-foreground">Only your own payroll entries are shown.</p></div><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-xs print:hidden"><Printer className="size-3.5" />Print / Save PDF</button></div><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="py-2">Period</th><th>Basic</th><th>Allowances</th><th>Deductions</th><th>Bonus</th><th>Net salary</th><th>Status</th></tr></thead><tbody>{payroll.map((row) => <tr key={row.id} className="border-b last:border-0"><td className="py-3">{periodName(row.payroll_period_id)}</td><td>{money(row.basic_salary)}</td><td>{money(row.allowances)}</td><td>{money(row.deductions)}</td><td>{money(row.bonus)}</td><td className="font-semibold">{money(row.net_salary ?? Number(row.basic_salary)+Number(row.allowances)+Number(row.bonus)-Number(row.deductions))}</td><td className="capitalize">{row.payment_status}</td></tr>)}</tbody></table></div>{!payroll.length && <p className="py-6 text-sm text-muted-foreground">No payslips have been published for your account.</p>}</section>}

    {pageSlug === "inbox" && <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
      <section className="rounded-lg border bg-card p-5"><div className="flex items-center justify-between"><h3 className="font-semibold">Received messages</h3><span className="text-xs text-muted-foreground">{inbox.filter((row) => !row.read_at).length} unread</span></div><div className="mt-4 space-y-2">{inbox.map((row) => <article key={row.id} role="button" tabIndex={0} aria-label={"Mark message as read: " + row.subject} onClick={() => void markRead(row)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void markRead(row); } }} className={"cursor-pointer rounded-md border p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring " + (!row.read_at ? "border-primary/40 bg-primary/5" : "")}><div className="flex items-start justify-between gap-2"><p className="text-sm font-medium">{row.subject}</p><span className="text-[10px] text-muted-foreground">{formatDate(row.created_at?.slice(0,10))}</span></div><p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{row.body}</p><p className="mt-2 text-[10px] text-muted-foreground">{row.read_at ? "Read" : "Unread · open to mark as read"}</p></article>)}{!inbox.length && <p className="rounded-md border border-dashed p-6 text-sm text-muted-foreground">Your inbox is empty.</p>}</div></section>
      <div className="space-y-4">{canViewDirectory && <form onSubmit={sendMessage} className="space-y-3 rounded-lg border bg-card p-5"><h3 className="font-semibold">Send a staff message</h3><label className="block text-sm">Employee<select required value={messageForm.recipient} onChange={(event) => setMessageForm((v) => ({...v,recipient:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="">Choose employee</option>{directory.filter((person) => person.user_id && person.user_id !== userId).map((person) => <option key={person.user_id} value={person.user_id}>{person.full_name} · {person.designation ?? person.employee_code}</option>)}</select></label><label className="block text-sm">Subject<input required maxLength={180} value={messageForm.subject} onChange={(event) => setMessageForm((v) => ({...v,subject:event.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3" /></label><label className="block text-sm">Message<textarea required maxLength={10000} rows={4} value={messageForm.body} onChange={(event) => setMessageForm((v) => ({...v,body:event.target.value}))} className="mt-1 w-full rounded-md border bg-background p-3" /></label><button disabled={saving} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"><Send className="size-4" />Send message</button></form>}{!canViewDirectory && <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">Employee directory permission is required to choose a message recipient.</p>}<section className="rounded-lg border bg-card p-5"><h3 className="font-semibold">Sent messages</h3>{sent.map((row) => <article key={row.id} className="border-b py-3 last:border-0"><p className="text-sm font-medium">{row.subject}</p><p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{row.body}</p></article>)}{!sent.length && <p className="mt-3 text-sm text-muted-foreground">No messages sent yet.</p>}</section></div>
    </div>}

    {pageSlug === "employee-directory" && !canViewDirectory && <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">You do not have permission to view the employee directory.</p>}
    {pageSlug === "employee-directory" && canViewDirectory && <section className="rounded-lg border bg-card p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">School employee directory</h3><p className="mt-1 text-xs text-muted-foreground">Active colleagues in your school.</p></div><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, code or role…" className="h-9 rounded-md border bg-background px-3 text-sm" /></div><div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{filteredDirectory.map((person) => <article key={person.id} className="rounded-md border p-3"><p className="text-sm font-medium">{person.full_name}</p><p className="mt-1 text-xs text-muted-foreground">{person.designation ?? "School employee"} · {person.employee_code}</p><p className="mt-2 text-xs text-muted-foreground">{person.user_id ? "Can receive internal messages" : "No linked login"}</p></article>)}</div>{!filteredDirectory.length && <p className="py-6 text-sm text-muted-foreground">No matching employee records.</p>}</section>}
  </div>;
}
