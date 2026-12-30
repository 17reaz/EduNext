import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, FileText, Plus, RefreshCw, Save, Trash2 } from "lucide-react";
import ExamConfigurationPanel from "@/features/assessment/pages/exam-configuration-panel";
import { listAcademicClasses, type AcademicClass } from "@/features/academic/api/academic-api";
import { listExamMarks, listExamStudents, listExamSubjects, listExams, type Exam, type ExamMark, type ExamStudent, type ExamSubject } from "@/features/assessment/api/assessment-api";
import { supabase } from "@/lib/supabase/client";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";

type Remark = { id: string; exam_id: string; student_id: string; remark: string; is_published: boolean; created_at: string };
type DocumentRecord = { id: string; exam_id: string | null; document_type: string; title: string; document_url: string; notes: string | null; created_at: string };
type ResultRow = { student: ExamStudent; total: number; full: number; percent: number; grade: string; complete: boolean; passed: boolean; subjectMarks: Record<string, number | undefined> };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- dynamic assessment table helper.
const db = (table: string) => (supabase as any).schema("assessment").from(table);
const field = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const primary = "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50";

function Notice({ error, notice }: { error: string; notice: string }) {
  return <>{error && <p role="alert" className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"><AlertCircle className="size-4" />{error}</p>}{notice && <p role="status" className="flex items-center gap-2 rounded-md border border-emerald-600/20 bg-emerald-600/5 p-3 text-sm text-emerald-700"><CheckCircle2 className="size-4" />{notice}</p>}</>;
}

function useExamData(schoolId: string) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [examRows, classRows] = await Promise.all([listExams(schoolId), listAcademicClasses(schoolId)]);
      setExams(examRows); setClasses(classRows);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load examination data."); }
    finally { setLoading(false); }
  }, [schoolId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async data loader synchronizes school-scoped records.
  useEffect(() => { void load(); }, [load]);
  return { exams, classes, loading, error, load, setError };
}

function WorkspaceHeader({ title, description, onRefresh, busy }: { title: string; description: string; onRefresh: () => void; busy: boolean }) {
  return <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-medium text-muted-foreground">Exam / Assessment</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{description}</p></div><button type="button" className={secondary} onClick={onRefresh} disabled={busy}><RefreshCw className="size-4" />Refresh</button></header>;
}

function JuniorAssessmentsPage({ schoolId }: { schoolId: string }) {
  const { exams, classes, loading, error, load } = useExamData(schoolId);
  const juniorClassIds = new Set(classes.filter((item) => item.numeric_level !== null && Number(item.numeric_level) > 0 && Number(item.numeric_level) <= 5).map((item) => item.id));
  const rows = exams.filter((exam) => exam.class_id && juniorClassIds.has(exam.class_id));
  return <div className="space-y-5"><WorkspaceHeader title="Junior assessments" description="Review examinations assigned to junior class levels (up to class 5)." onRefresh={() => void load()} busy={loading} />
    {error && <Notice error={error} notice="" />}
    <section className="grid gap-3 sm:grid-cols-3"><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Junior exams</p><p className="mt-2 text-2xl font-semibold">{rows.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Junior classes</p><p className="mt-2 text-2xl font-semibold">{juniorClassIds.size}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Published</p><p className="mt-2 text-2xl font-semibold">{rows.filter((x) => x.status === "published").length}</p></article></section>
    <section className="overflow-hidden rounded-lg border bg-card"><div className="border-b p-4"><h3 className="font-semibold">Junior examination register</h3><p className="mt-1 text-xs text-muted-foreground">Exam records are filtered using the configured academic class level.</p></div><div className="divide-y">{loading ? <p className="p-6 text-sm text-muted-foreground">Loading assessments...</p> : rows.length ? rows.map((exam) => <article key={exam.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-sm font-medium">{exam.name}</p><p className="mt-1 text-xs text-muted-foreground">{classes.find((x) => x.id === exam.class_id)?.name ?? "Class"} · {exam.exam_date ?? "Date not set"} · {exam.exam_type}</p></div><span className="rounded-md border px-2 py-1 text-xs capitalize">{exam.status}</span></article>) : <p className="p-8 text-center text-sm text-muted-foreground">No junior-class examinations found. Create an exam for a class level up to 5 to see it here.</p>}</div></section>
  </div>;
}

function RemarksPage({ schoolId }: { schoolId: string }) {
  const { exams, loading, error: loadError, load } = useExamData(schoolId);
  const [examId, setExamId] = useState("");
  const [students, setStudents] = useState<ExamStudent[]>([]);
  const [remarks, setRemarks] = useState<Remark[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selectedExam = exams.find((x) => x.id === examId);
  const loadRemarks = useCallback(async () => {
    if (!selectedExam) { setStudents([]); setRemarks([]); return; }
    try {
      const [studentRows, remarkRows] = await Promise.all([
        listExamStudents(schoolId, selectedExam),
        db("exam_remarks").select("*").eq("school_id", schoolId).eq("exam_id", selectedExam.id).order("created_at"),
      ]);
      if (remarkRows.error) throw remarkRows.error;
      setStudents(studentRows); setRemarks((remarkRows.data ?? []) as Remark[]);
      setDrafts(Object.fromEntries((remarkRows.data ?? []).map((x: Remark) => [x.student_id, x.remark])));
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load student remarks."); }
  }, [schoolId, selectedExam]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async remarks loader synchronizes selected exam data.
  useEffect(() => { void loadRemarks(); }, [loadRemarks]);
  async function save(studentId: string) {
    const remark = (drafts[studentId] ?? "").trim();
    if (!selectedExam || !remark) { setError("Write a remark before saving."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const { error: saveError } = await db("exam_remarks").upsert({ school_id: schoolId, exam_id: selectedExam.id, student_id: studentId, remark, updated_at: new Date().toISOString() }, { onConflict: "school_id,exam_id,student_id" });
      if (saveError) throw saveError;
      setNotice("Student remark saved."); await loadRemarks();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to save remark."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-5"><WorkspaceHeader title="Remarks & comments" description="Record teacher comments for each student and examination." onRefresh={() => { void load(); void loadRemarks(); }} busy={loading || busy} /><Notice error={error || loadError} notice={notice} />
    <section className="rounded-lg border bg-card p-4"><label className="block max-w-md space-y-1 text-xs font-medium text-muted-foreground">Examination<select className={field} value={examId} onChange={(e) => setExamId(e.target.value)}><option value="">Select examination</option>{exams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label><p className="mt-2 text-xs text-muted-foreground">{remarks.length} saved remarks · {students.length} students</p></section>
    {selectedExam && <section className="overflow-hidden rounded-lg border bg-card"><div className="divide-y">{students.map((student) => <article key={student.id} className="grid gap-3 p-4 md:grid-cols-[minmax(180px,0.7fr)_minmax(0,2fr)_auto] md:items-center"><div><p className="text-sm font-medium">{student.first_name} {student.last_name ?? ""}</p><p className="text-xs text-muted-foreground">Roll {student.roll_number ?? "—"} · {student.student_code}</p></div><textarea aria-label={"Remark for " + student.first_name} className={field} rows={2} maxLength={2000} value={drafts[student.id] ?? ""} onChange={(e) => setDrafts((current) => ({ ...current, [student.id]: e.target.value }))} placeholder="Teacher's comment about progress, conduct or improvement..." /><button type="button" className={secondary} disabled={busy || selectedExam.status === "published" || !(drafts[student.id] ?? "").trim()} onClick={() => void save(student.id)}><Save className="size-4" />Save</button></article>)}{!students.length && <p className="p-8 text-center text-sm text-muted-foreground">No active students found for this exam.</p>}</div>{selectedExam.status === "published" && <p className="border-t bg-muted/40 p-3 text-xs text-muted-foreground">This exam is published. Remarks are read-only in this screen.</p>}</section>}
  </div>;
}

function DocumentsPage({ schoolId }: { schoolId: string }) {
  const { exams, loading, error: loadError, load } = useExamData(schoolId);
  const [rows, setRows] = useState<DocumentRecord[]>([]);
  const [form, setForm] = useState({ exam_id: "", document_type: "other", title: "", document_url: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const loadRows = useCallback(async () => {
    const { data, error: queryError } = await db("exam_documents").select("*").eq("school_id", schoolId).order("created_at", { ascending: false });
    if (queryError) throw queryError;
    setRows((data ?? []) as DocumentRecord[]);
  }, [schoolId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async document loader synchronizes persisted records.
  useEffect(() => { void loadRows().catch((e) => setError(e instanceof Error ? e.message : "Unable to load documents.")); }, [loadRows]);
  async function add(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const url = new URL(form.document_url);
      if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only HTTP or HTTPS document links are allowed.");
      if (form.title.trim().length < 2) throw new Error("Enter a document title.");
      const { error: insertError } = await db("exam_documents").insert({ ...form, school_id: schoolId, exam_id: form.exam_id || null, title: form.title.trim(), document_url: url.toString(), notes: form.notes.trim() || null });
      if (insertError) throw insertError;
      setForm({ exam_id: "", document_type: "other", title: "", document_url: "", notes: "" }); setNotice("Exam document reference added."); await loadRows();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to add document."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    if (!(await confirmDialog({title:"Remove exam document?",message:"This document reference will be removed from the exam.",confirmLabel:"Remove",destructive:true}))) return;
    setBusy(true);
    try { const { error: deleteError } = await db("exam_documents").delete().eq("school_id", schoolId).eq("id", id); if (deleteError) throw deleteError; setNotice("Document reference removed."); await loadRows(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to remove document."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-5"><WorkspaceHeader title="Exam documents" description="Keep school-scoped links to routines, question papers, seating plans and result sheets." onRefresh={() => { void load(); void loadRows(); }} busy={loading || busy} /><Notice error={error || loadError} notice={notice} />
    <section className="rounded-lg border bg-card p-4"><h3 className="font-semibold">Add document reference</h3><form onSubmit={(e) => void add(e)} className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label className="space-y-1 text-xs text-muted-foreground">Title<input className={field} value={form.title} onChange={(e) => setForm((v) => ({ ...v, title: e.target.value }))} required maxLength={160} /></label>
      <label className="space-y-1 text-xs text-muted-foreground">Document type<select className={field} value={form.document_type} onChange={(e) => setForm((v) => ({ ...v, document_type: e.target.value }))}><option value="routine">Exam routine</option><option value="question_paper">Question paper</option><option value="seating_plan">Seating plan</option><option value="attendance_sheet">Attendance sheet</option><option value="result_sheet">Result sheet</option><option value="other">Other</option></select></label>
      <label className="space-y-1 text-xs text-muted-foreground">Related exam<select className={field} value={form.exam_id} onChange={(e) => setForm((v) => ({ ...v, exam_id: e.target.value }))}><option value="">General document</option>{exams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2 xl:col-span-3">Document URL<input className={field} type="url" value={form.document_url} onChange={(e) => setForm((v) => ({ ...v, document_url: e.target.value }))} placeholder="https://..." required /></label>
      <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2 xl:col-span-3">Notes<input className={field} value={form.notes} onChange={(e) => setForm((v) => ({ ...v, notes: e.target.value }))} /></label>
      <button className={primary} disabled={busy}><Plus className="size-4" />Add document</button>
    </form></section>
    <section className="overflow-hidden rounded-lg border bg-card"><div className="border-b p-4"><h3 className="font-semibold">Document register</h3><p className="mt-1 text-xs text-muted-foreground">{rows.length} document references</p></div><div className="divide-y">{rows.map((row) => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="flex min-w-0 items-start gap-3"><FileText className="mt-1 size-4 shrink-0 text-muted-foreground" /><div className="min-w-0"><p className="text-sm font-medium">{row.title}</p><p className="mt-1 text-xs text-muted-foreground">{row.document_type.replaceAll("_", " ")} · {exams.find((x) => x.id === row.exam_id)?.name ?? "General"}</p><a href={row.document_url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-xs text-primary hover:underline">{row.document_url}</a></div></div><button type="button" className="rounded-md border p-2 text-destructive hover:bg-destructive/10" aria-label="Remove document" onClick={() => void remove(row.id)}><Trash2 className="size-4" /></button></article>)}{!rows.length && <p className="p-8 text-center text-sm text-muted-foreground">No exam documents have been registered yet.</p>}</div></section>
  </div>;
}

function ReportsPage({ schoolId }: { schoolId: string }) {
  const { exams, loading, error, load } = useExamData(schoolId);
  const [examId, setExamId] = useState("");
  const [results, setResults] = useState<ResultRow[]>([]);
  const [subjects, setSubjects] = useState<ExamSubject[]>([]);
  const [subjectNames, setSubjectNames] = useState<Record<string, string>>({});
  const [remarks, setRemarks] = useState<Remark[]>([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [loadedExamId, setLoadedExamId] = useState("");
  const reportRequest = useRef(0);
  const selected = exams.find((x) => x.id === examId);
  const loadReport = useCallback(async () => {
    const requestId = ++reportRequest.current;
    setResults([]); setSubjects([]); setSubjectNames({}); setRemarks([]); setLoadedExamId(""); setReportError("");
    if (!selected) { setReportLoading(false); return; }
    setReportLoading(true);
    try {
      const [subjectRows, studentRows, gradeRows, remarkRows, subjectNameRows] = await Promise.all([
        listExamSubjects(schoolId, selected.id), listExamStudents(schoolId, selected),
        db("grade_scales").select("letter_grade,min_percentage,max_percentage,grade_point").eq("school_id", schoolId).order("sort_order"),
        db("exam_remarks").select("*").eq("school_id", schoolId).eq("exam_id", selected.id),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- cross-schema subject lookup.
        (supabase as any).schema("academics").from("subjects").select("id,name").eq("school_id", schoolId),
      ]);
      if (gradeRows.error) throw gradeRows.error;
      if (remarkRows.error) throw remarkRows.error;
      if (subjectNameRows.error) throw subjectNameRows.error;
      const markRows = await listExamMarks(schoolId, subjectRows.map((x) => x.id));
      const map = new Map(markRows.map((x: ExamMark) => [x.exam_subject_id + ":" + x.student_id, Number(x.obtained_marks)]));
      const full = subjectRows.reduce((sum, x) => sum + Number(x.total_marks), 0);
      const computed = studentRows.map((student) => {
        const subjectMarks = Object.fromEntries(subjectRows.map((subject) => [subject.id, map.get(subject.id + ":" + student.id)]));
        const values = subjectRows.map((subject) => subjectMarks[subject.id]);
        const complete = values.length > 0 && values.every((x) => x !== undefined);
        const total = values.reduce<number>((sum, x) => sum + (x ?? 0), 0);
        const percent = full ? total / full * 100 : 0;
        const passed = complete && subjectRows.every((subject) => (map.get(subject.id + ":" + student.id) ?? 0) >= Number(subject.pass_marks));
        const grade = complete ? ((gradeRows.data ?? []) as { letter_grade: string; min_percentage: number; max_percentage: number }[]).find((g) => percent >= Number(g.min_percentage) && percent <= Number(g.max_percentage))?.letter_grade ?? (percent >= 80 ? "A+" : percent >= 70 ? "A" : percent >= 60 ? "A-" : percent >= 50 ? "B" : percent >= 40 ? "C" : percent >= 33 ? "D" : "F") : "Pending";
        return { student, total, full, percent, grade, complete, passed, subjectMarks };
      }).sort((a, b) => Number(b.complete) - Number(a.complete) || b.percent - a.percent || String(a.student.roll_number ?? "").localeCompare(String(b.student.roll_number ?? ""), undefined, { numeric: true }));
      if (requestId !== reportRequest.current) return;
      setSubjects(subjectRows); setSubjectNames(Object.fromEntries((subjectNameRows.data ?? []).map((x: { id: string; name: string }) => [x.id, x.name]))); setRemarks((remarkRows.data ?? []) as Remark[]); setResults(computed); setLoadedExamId(selected.id);
    } catch (cause) {
      if (requestId === reportRequest.current) setReportError(cause instanceof Error ? cause.message : "Unable to load the selected exam report.");
    } finally {
      if (requestId === reportRequest.current) setReportLoading(false);
    }
  }, [schoolId, selected]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async report calculation updates loading/results state.
  useEffect(() => { void loadReport(); }, [loadReport]);
  const reportReady = Boolean(selected && loadedExamId === selected.id && !reportLoading && !reportError);
  const reportResults = reportReady ? results : [];
  const reportSubjects = reportReady ? subjects : [];
  const publishedRows = reportResults.filter((x) => x.complete);
  const average = publishedRows.length ? publishedRows.reduce((sum, x) => sum + x.percent, 0) / publishedRows.length : 0;
  return <div className="space-y-5"><WorkspaceHeader title="Exam reports & tabulation" description="Review subject-wise results, aggregate totals, merit position and printable report cards." onRefresh={() => { void load(); void loadReport(); }} busy={loading || reportLoading} />{error && <Notice error={error} notice="" />}
    <section className="rounded-lg border bg-card p-4"><label className="block max-w-md space-y-1 text-xs font-medium text-muted-foreground">Examination<select className={field} value={examId} onChange={(e) => setExamId(e.target.value)}><option value="">Select examination</option>{exams.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.status}</option>)}</select></label></section>
    {reportError && <Notice error={reportError} notice="" />}
    {selected && <><section className="grid gap-3 sm:grid-cols-4"><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Students</p><p className="mt-2 text-2xl font-semibold">{reportResults.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Completed</p><p className="mt-2 text-2xl font-semibold">{publishedRows.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Class average</p><p className="mt-2 text-2xl font-semibold">{average.toFixed(1)}%</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Subjects</p><p className="mt-2 text-2xl font-semibold">{reportSubjects.length}</p></article></section>
      <section className="overflow-hidden rounded-lg border bg-card"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="font-semibold">Tabulation sheet</h3><p className="mt-1 text-xs text-muted-foreground">Merit order uses percentage after completed-result filtering.</p></div><button type="button" className={secondary} onClick={() => window.print()} disabled={selected.status !== "published" || !reportReady}><FileText className="size-4" />Print report</button></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="p-3">Position</th><th className="p-3">Roll / Student</th>{reportSubjects.map((s) => <th key={s.id} className="p-3 text-right">{subjectNames[s.subject_id] ?? "Subject"}</th>)}<th className="p-3 text-right">Total</th><th className="p-3 text-right">%</th><th className="p-3">Grade</th><th className="p-3">Result</th></tr></thead><tbody className="divide-y">{reportResults.map((row, index) => <tr key={row.student.id}><td className="p-3 font-medium">{row.complete ? index + 1 : "—"}</td><td className="p-3"><p className="font-medium">{row.student.first_name} {row.student.last_name ?? ""}</p><p className="text-xs text-muted-foreground">Roll {row.student.roll_number ?? "—"}</p></td>{reportSubjects.map((s) => <td key={s.id} className="p-3 text-right tabular-nums">{row.complete ? (row.subjectMarks[s.id] ?? 0).toFixed(1) : "—"}</td>)}<td className="p-3 text-right tabular-nums">{row.complete ? row.total.toFixed(1) : "—"}</td><td className="p-3 text-right">{row.complete ? row.percent.toFixed(1) + "%" : "Pending"}</td><td className="p-3">{row.grade}</td><td className="p-3">{row.complete ? row.passed ? "Pass" : "Fail" : "Pending"}</td></tr>)}{!reportResults.length && <tr><td colSpan={reportSubjects.length + 7} className="p-8 text-center text-muted-foreground">{reportLoading ? "Calculating results..." : "No students or subjects are available."}</td></tr>}</tbody></table></div></section>
      <section className="grid gap-3 lg:grid-cols-2">{reportResults.filter((x) => x.complete).map((row, index) => <article key={row.student.id} className="rounded-lg border bg-card p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">Report card · Position {index + 1}</p><h3 className="mt-1 font-semibold">{row.student.first_name} {row.student.last_name ?? ""}</h3><p className="text-xs text-muted-foreground">Roll {row.student.roll_number ?? "—"} · {row.student.student_code}</p></div><span className="rounded-md border px-2 py-1 text-sm font-semibold">{row.grade}</span></div><div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div className="rounded-md bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Total</p><p className="font-semibold">{row.total.toFixed(1)} / {row.full}</p></div><div className="rounded-md bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Percentage</p><p className="font-semibold">{row.percent.toFixed(1)}%</p></div><div className="rounded-md bg-muted/50 p-2"><p className="text-[11px] text-muted-foreground">Outcome</p><p className="font-semibold">{row.passed ? "Pass" : "Fail"}</p></div></div><p className="mt-3 text-xs text-muted-foreground">{remarks.find((x) => x.student_id === row.student.id)?.remark ?? "No teacher remark recorded."}</p></article>)}</section>
    </>}
  </div>;
}

function DataChecksPage({ schoolId }: { schoolId: string }) {
  const { exams, loading, error, load } = useExamData(schoolId);
  const [checks, setChecks] = useState<{ title: string; detail: string; severity: "warning" | "success" }[]>([]);
  const [busy, setBusy] = useState(false);
  const runChecks = useCallback(async () => {
    setBusy(true);
    try {
      const items: typeof checks = [];
      for (const exam of exams) {
        const subjects = await listExamSubjects(schoolId, exam.id);
        const students = await listExamStudents(schoolId, exam);
        const marks = await listExamMarks(schoolId, subjects.map((x) => x.id));
        const expected = students.length * subjects.length;
        const missing = Math.max(0, expected - marks.length);
        if (!subjects.length) items.push({ title: exam.name + ": no subjects configured", detail: "Add at least one subject and define full/pass marks.", severity: "warning" });
        if (!students.length) items.push({ title: exam.name + ": no active students", detail: "Review academic session, class and section enrollment.", severity: "warning" });
        if (missing) items.push({ title: exam.name + ": incomplete marks", detail: missing + " marks records are missing across " + students.length + " students and " + subjects.length + " subjects.", severity: "warning" });
        if (exam.status === "published" && missing) items.push({ title: exam.name + ": published result mismatch", detail: "Published exam appears to have incomplete marks. Review the source records.", severity: "warning" });
        if (subjects.length && students.length && !missing) items.push({ title: exam.name + ": marks coverage complete", detail: students.length + " students × " + subjects.length + " subjects.", severity: "success" });
      }
      if (!exams.length) items.push({ title: "No examinations configured", detail: "Create an examination for an academic session and class.", severity: "warning" });
      setChecks(items);
    }
    finally { setBusy(false); }
  }, [schoolId, exams]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async validation updates the check results.
  useEffect(() => { void runChecks().catch(() => undefined); }, [runChecks]);
  return <div className="space-y-5"><WorkspaceHeader title="Exam data checks" description="Detect missing exam subjects, enrollment gaps and incomplete marks before publication." onRefresh={() => { void load(); void runChecks(); }} busy={loading || busy} />{error && <Notice error={error} notice="" />}
    <section className="grid gap-3 sm:grid-cols-3"><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Checks run</p><p className="mt-2 text-2xl font-semibold">{checks.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Warnings</p><p className="mt-2 text-2xl font-semibold">{checks.filter((x) => x.severity === "warning").length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Passed</p><p className="mt-2 text-2xl font-semibold">{checks.filter((x) => x.severity === "success").length}</p></article></section>
    <section className="rounded-lg border bg-card"><div className="flex items-center justify-between border-b p-4"><h3 className="font-semibold">Validation results</h3><button type="button" className={secondary} onClick={() => void runChecks()} disabled={busy}><RefreshCw className="size-4" />Run checks</button></div><div className="divide-y">{checks.map((item, index) => <article key={index} className="flex gap-3 p-4"><span className={item.severity === "success" ? "mt-1 size-2 shrink-0 rounded-full bg-emerald-500" : "mt-1 size-2 shrink-0 rounded-full bg-amber-500"} /><div><p className="text-sm font-medium">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.detail}</p></div></article>)}{!checks.length && <p className="p-8 text-center text-sm text-muted-foreground">{busy ? "Running data checks..." : "No checks to display."}</p>}</div></section>
  </div>;
}

export default function ExamOperationsPage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const confirmDialog = useConfirmDialog();
  if (pageSlug === "junior-assessments") return <JuniorAssessmentsPage schoolId={schoolId} />;
  if (pageSlug === "remarks-comments") return <RemarksPage schoolId={schoolId} />;
  if (pageSlug === "reports") return <ReportsPage schoolId={schoolId} />;
  if (pageSlug === "exam-documents") return <DocumentsPage schoolId={schoolId} />;
  if (pageSlug === "data-checks") return <DataChecksPage schoolId={schoolId} />;
  if (pageSlug === "settings") return <SettingsWorkspace schoolId={schoolId} />;
  return <div className="space-y-4"><h2 className="text-2xl font-semibold">Exam workspace</h2><p className="text-sm text-muted-foreground">This examination page is not configured.</p></div>;
}

function SettingsWorkspace({ schoolId }: { schoolId: string }) {
  const [exams, setExams] = useState<Exam[]>([]);
  const [subjects, setSubjects] = useState<ExamSubject[]>([]);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try { const rows = await listExams(schoolId); setExams(rows); const all = await Promise.all(rows.map((x) => listExamSubjects(schoolId, x.id))); setSubjects(all.flat()); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load exam settings."); }
  }, [schoolId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- async settings loader synchronizes persisted configuration.
  useEffect(() => { void load(); }, [load]);
  return <div className="space-y-4"><WorkspaceHeader title="Exam settings" description="Configure school grading bands and exam timetable/invigilation." onRefresh={() => void load()} busy={false} />{error && <Notice error={error} notice="" />}<ExamConfigurationPanel schoolId={schoolId} exams={exams} examSubjects={subjects} /></div>;
}
