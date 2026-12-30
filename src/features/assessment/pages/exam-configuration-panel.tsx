import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import type { Exam, ExamSubject } from "@/features/assessment/api/assessment-api";
import { listStaffOptions, type StaffOption } from "@/features/academic/api/academic-api";

type GradeScale = { id: string; letter_grade: string; min_percentage: number; max_percentage: number; grade_point: number; remarks: string | null; sort_order: number };
type Routine = { id: string; exam_id: string; exam_subject_id: string; starts_at: string; ends_at: string; room: string | null; invigilator_id: string | null; notes: string | null };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom assessment schema is not in generated database types.
const client = (name: "grade_scales" | "exam_routines") => (supabase as any).schema("assessment").from(name);
const field = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const primary = "inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50";

export default function ExamConfigurationPanel({ schoolId, exams, examSubjects }: { schoolId: string; exams: Exam[]; examSubjects: ExamSubject[] }) {
  const confirmDialog = useConfirmDialog();
  const [grades, setGrades] = useState<GradeScale[]>([]);
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [staff, setStaff] = useState<StaffOption[]>([]);
  const [subjectNames, setSubjectNames] = useState<Record<string, string>>({});
  const [grade, setGrade] = useState({ letter_grade: "A+", min_percentage: "80", max_percentage: "100", grade_point: "5", remarks: "Excellent", sort_order: "1" });
  const [routine, setRoutine] = useState({ exam_id: "", exam_subject_id: "", starts_at: "", ends_at: "", room: "", invigilator_id: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    if (!schoolId) return;
    const [g, r, staffRows, subjectRows] = await Promise.all([
      client("grade_scales").select("*").eq("school_id", schoolId).order("sort_order"),
      client("exam_routines").select("*").eq("school_id", schoolId).order("starts_at"),
      listStaffOptions(schoolId),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom academics schema is not in generated database types.
      (supabase as any).schema("academics").from("subjects").select("id,name").eq("school_id", schoolId),
    ]);
    if (g.error) throw g.error;
    if (r.error) throw r.error;
    if (subjectRows.error) throw subjectRows.error;
    setGrades((g.data ?? []) as GradeScale[]);
    setRoutines((r.data ?? []) as Routine[]);
    setStaff(staffRows);
    setSubjectNames(Object.fromEntries((subjectRows.data ?? []).map((x: { id: string; name: string }) => [x.id, x.name])));
  }, [schoolId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load performs an asynchronous Supabase request.
  useEffect(() => { void load().catch(e => setError(e instanceof Error ? e.message : "Unable to load exam settings.")); }, [load]);
  const saveGrade = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const min = Number(grade.min_percentage), max = Number(grade.max_percentage), point = Number(grade.grade_point);
      if (!grade.letter_grade.trim() || min < 0 || max > 100 || min > max || point < 0 || point > 5) throw new Error("Check grade name, percentage range and GPA (0–5).");
      if (grades.some(existing => existing.letter_grade.toLowerCase() !== grade.letter_grade.trim().toLowerCase() && min <= Number(existing.max_percentage) && max >= Number(existing.min_percentage))) throw new Error("Grade percentage ranges cannot overlap another configured grade.");
      const { error: saveError } = await client("grade_scales").upsert({ school_id: schoolId, letter_grade: grade.letter_grade.trim(), min_percentage: min, max_percentage: max, grade_point: point, remarks: grade.remarks.trim() || null, sort_order: Number(grade.sort_order) }, { onConflict: "school_id,letter_grade" });
      if (saveError) throw saveError;
      setNotice("Grading scale saved."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save grade."); }
    finally { setBusy(false); }
  };
  const saveRoutine = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (!routine.exam_id || !routine.exam_subject_id || !routine.starts_at || !routine.ends_at) throw new Error("Exam, subject and both times are required.");
      if (new Date(routine.ends_at) <= new Date(routine.starts_at)) throw new Error("End time must be after start time.");
      const starts = new Date(routine.starts_at).getTime(); const ends = new Date(routine.ends_at).getTime();
      const conflict = routines.some(existing => starts < new Date(existing.ends_at).getTime() && ends > new Date(existing.starts_at).getTime() && ((routine.invigilator_id && existing.invigilator_id === routine.invigilator_id) || (routine.room.trim() && existing.room?.trim().toLowerCase() === routine.room.trim().toLowerCase())));
      if (conflict) throw new Error("The selected invigilator or room is already assigned during this time.");
      const { error: saveError } = await client("exam_routines").insert({ school_id: schoolId, exam_id: routine.exam_id, exam_subject_id: routine.exam_subject_id, starts_at: new Date(routine.starts_at).toISOString(), ends_at: new Date(routine.ends_at).toISOString(), room: routine.room.trim() || null, invigilator_id: routine.invigilator_id || null, notes: routine.notes.trim() || null });
      if (saveError) throw saveError;
      setNotice("Exam routine saved."); setRoutine(v => ({ ...v, starts_at: "", ends_at: "", room: "", notes: "" })); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save routine."); }
    finally { setBusy(false); }
  };
  const remove = async (table: "grade_scales" | "exam_routines", id: string) => {
    if (!(await confirmDialog({title:"Delete configuration?",message:"This exam configuration will be permanently deleted.",confirmLabel:"Delete",destructive:true}))) return;
    setBusy(true); setError(""); setNotice("");
    try { const { error: deleteError } = await client(table).delete().eq("school_id", schoolId).eq("id", id); if (deleteError) throw deleteError; setNotice("Configuration deleted."); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to delete."); } finally { setBusy(false); }
  };
  const subjectsForExam = examSubjects.filter(s => s.exam_id === routine.exam_id);
  return <section className="space-y-4">
    <div><h3 className="text-lg font-semibold">Exam configuration</h3><p className="text-sm text-muted-foreground">Configure grading bands and examination timetable for this school.</p></div>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border border-emerald-600/20 bg-emerald-600/5 p-3 text-sm text-emerald-700">{notice}</p>}
    <div className="grid gap-4 xl:grid-cols-2">
      <article className="space-y-3 rounded-lg border bg-card p-4">
        <div><h4 className="font-semibold">Grading scale</h4><p className="text-xs text-muted-foreground">Contiguous percentage bands; sort order is maintained automatically from the percentage ranges.</p></div>
        <form onSubmit={saveGrade} className="grid gap-2 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-muted-foreground">Grade<input className={field} value={grade.letter_grade} onChange={e=>setGrade(v=>({...v,letter_grade:e.target.value}))} required /></label>
          <label className="space-y-1 text-xs text-muted-foreground">GPA<input className={field} type="number" min="0" max="5" step="0.01" value={grade.grade_point} onChange={e=>setGrade(v=>({...v,grade_point:e.target.value}))} required /></label>
          <label className="space-y-1 text-xs text-muted-foreground">Minimum %<input className={field} type="number" min="0" max="100" step="0.01" value={grade.min_percentage} onChange={e=>setGrade(v=>({...v,min_percentage:e.target.value}))} required /></label>
          <label className="space-y-1 text-xs text-muted-foreground">Maximum %<input className={field} type="number" min="0" max="100" step="0.01" value={grade.max_percentage} onChange={e=>setGrade(v=>({...v,max_percentage:e.target.value}))} required /></label>
          <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Remarks<input className={field} value={grade.remarks} onChange={e=>setGrade(v=>({...v,remarks:e.target.value}))} /></label>
          <button className={primary} disabled={busy}><Save className="size-4"/>Save grade</button>
        </form>
        <div className="overflow-x-auto rounded-md border"><table className="w-full text-sm"><thead className="bg-muted/50 text-left text-xs"><tr><th className="p-2">Grade</th><th className="p-2">Range</th><th className="p-2">GPA</th><th className="p-2"></th></tr></thead><tbody className="divide-y">{grades.map(g=><tr key={g.id}><td className="p-2 font-medium">{g.letter_grade}</td><td className="p-2">{g.min_percentage}–{g.max_percentage}%</td><td className="p-2">{g.grade_point}</td><td className="p-2 text-right"><button type="button" aria-label="Delete grade" className="rounded p-1 text-muted-foreground hover:text-destructive" onClick={()=>void remove("grade_scales",g.id)}><Trash2 className="size-4"/></button></td></tr>)}{!grades.length&&<tr><td colSpan={4} className="p-3 text-center text-xs text-muted-foreground">No custom grades configured.</td></tr>}</tbody></table></div>
      </article>
      <article className="space-y-3 rounded-lg border bg-card p-4">
        <div><h4 className="font-semibold">Exam routine & invigilation</h4><p className="text-xs text-muted-foreground">Schedule a subject paper, room and invigilator.</p></div>
        <form onSubmit={saveRoutine} className="grid gap-2 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Examination<select className={field} value={routine.exam_id} onChange={e=>setRoutine(v=>({...v,exam_id:e.target.value,exam_subject_id:""}))} required><option value="">Select exam</option>{exams.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
          <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Subject paper<select className={field} value={routine.exam_subject_id} onChange={e=>setRoutine(v=>({...v,exam_subject_id:e.target.value}))} required><option value="">Select subject</option>{subjectsForExam.map(x=><option key={x.id} value={x.id}>{subjectNames[x.subject_id] ?? "Subject"} · {x.total_marks} marks</option>)}</select></label>
          <label className="space-y-1 text-xs text-muted-foreground">Starts<input className={field} type="datetime-local" value={routine.starts_at} onChange={e=>setRoutine(v=>({...v,starts_at:e.target.value}))} required /></label>
          <label className="space-y-1 text-xs text-muted-foreground">Ends<input className={field} type="datetime-local" value={routine.ends_at} onChange={e=>setRoutine(v=>({...v,ends_at:e.target.value}))} required /></label>
          <label className="space-y-1 text-xs text-muted-foreground">Room<input className={field} value={routine.room} onChange={e=>setRoutine(v=>({...v,room:e.target.value}))} placeholder="Room 101" /></label>
          <label className="space-y-1 text-xs text-muted-foreground">Invigilator<select className={field} value={routine.invigilator_id} onChange={e=>setRoutine(v=>({...v,invigilator_id:e.target.value}))}><option value="">Unassigned</option>{staff.map(x=><option key={x.id} value={x.id}>{x.full_name}</option>)}</select></label>
          <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Notes<input className={field} value={routine.notes} onChange={e=>setRoutine(v=>({...v,notes:e.target.value}))}/></label>
          <button className={primary} disabled={busy || !exams.length}><Plus className="size-4"/>Add routine</button>
        </form>
        <div className="space-y-2">{routines.map(r=><div key={r.id} className="flex items-start justify-between gap-3 rounded-md border p-3"><div className="min-w-0"><p className="text-sm font-medium">{exams.find(e=>e.id===r.exam_id)?.name ?? "Exam"} · {subjectNames[examSubjects.find(s=>s.id===r.exam_subject_id)?.subject_id ?? ""] ?? "Subject"}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(r.starts_at).toLocaleString()} – {new Date(r.ends_at).toLocaleTimeString()} · {r.room ?? "Room TBD"}</p><p className="text-xs text-muted-foreground">Invigilator: {staff.find(s=>s.id===r.invigilator_id)?.full_name ?? "Not assigned"}</p></div><button type="button" aria-label="Delete routine" className="rounded p-1 text-muted-foreground hover:text-destructive" onClick={()=>void remove("exam_routines",r.id)}><Trash2 className="size-4"/></button></div>)}{!routines.length&&<p className="rounded-md border p-3 text-xs text-muted-foreground">No exam routine entries yet.</p>}</div>
      </article>
    </div>
    <button type="button" className={secondary} disabled={busy} onClick={()=>void load().catch(e=>setError(e instanceof Error?e.message:"Refresh failed."))}><RefreshCw className="size-4"/>Refresh configuration</button>
  </section>;
}
