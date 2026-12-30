import { useCallback, useEffect, useMemo, useState } from "react";
import ModuleLoadingState from "@/components/modules/module-loading-state";
import ExamConfigurationPanel from "@/features/assessment/pages/exam-configuration-panel";
import { supabase } from "@/lib/supabase/client";
import { AlertCircle, CheckCircle2, ClipboardCheck, Plus, RefreshCw, Save, Trophy } from "lucide-react";
import { listAcademicClasses, listAcademicSections, listAcademicSessions, listAcademicSubjects, type AcademicClass, type AcademicSection, type AcademicSession, type AcademicSubject } from "@/features/academic/api/academic-api";
import { addExamSubject, createExam, listExamMarks, listExamStudents, listExamSubjects, listExams, publishExamResult, saveExamMarksBatch, type Exam, type ExamMark, type ExamStudent, type ExamSubject } from "@/features/assessment/api/assessment-api";

const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50";
const secondaryClass = "inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50";
const today = () => new Date().toLocaleDateString("en-CA");

export default function AssessmentPage({ schoolId, view = "overview" }: { schoolId: string; view?: "overview" | "management" | "marks" }) {
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [sections, setSections] = useState<AcademicSection[]>([]);
  const [subjects, setSubjects] = useState<AcademicSubject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [examSubjects, setExamSubjects] = useState<ExamSubject[]>([]);
  const [students, setStudents] = useState<ExamStudent[]>([]);
  const [marks, setMarks] = useState<ExamMark[]>([]);
  const [gradeScales, setGradeScales] = useState<{letter_grade:string;min_percentage:number;max_percentage:number;grade_point:number}[]>([]);
  const [markDrafts, setMarkDrafts] = useState<Record<string, string>>({});
  const [sessionId, setSessionId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [examName, setExamName] = useState("");
  const [examType, setExamType] = useState("term");
  const [examDate, setExamDate] = useState(today());
  const [subjectId, setSubjectId] = useState("");
  const [totalMarks, setTotalMarks] = useState("100");
  const [passMarks, setPassMarks] = useState("33");
  const [subjectDate, setSubjectDate] = useState(today());
  const [activeSubjectId, setActiveSubjectId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedExam = exams.find((item) => item.id === selectedExamId);
  const classSections = useMemo(() => sections.filter((item) => item.class_id === classId), [sections, classId]);
  const subjectMap = useMemo(() => new Map(subjects.map((item) => [item.id, item.name])), [subjects]);
  const activeSubject = examSubjects.find((item) => item.id === activeSubjectId) ?? examSubjects[0];
  const markMap = useMemo(() => new Map(marks.map((item) => [item.exam_subject_id + ":" + item.student_id, Number(item.obtained_marks)])), [marks]);

  const loadBase = useCallback(async () => {
    if (!schoolId) return;
    try {
      const [sessionRows, classRows, sectionRows, subjectRows, examRows, gradeRows] = await Promise.all([
        listAcademicSessions(schoolId), listAcademicClasses(schoolId), listAcademicSections(schoolId), listAcademicSubjects(schoolId), listExams(schoolId),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- custom assessment schema is not in generated database types.
        (supabase as any).schema("assessment").from("grade_scales").select("letter_grade,min_percentage,max_percentage,grade_point").eq("school_id", schoolId).order("sort_order"),
      ]);
      if (gradeRows.error) throw gradeRows.error;
      setGradeScales(gradeRows.data ?? []);
      setSessions(sessionRows); setClasses(classRows); setSections(sectionRows); setSubjects(subjectRows); setExams(examRows);
      const currentSession = sessionRows.find((item) => item.is_active) ?? sessionRows[0];
      setSessionId((current) => current || currentSession?.id || "");
      setClassId((current) => current || classRows[0]?.id || "");
      setSubjectId((current) => current || subjectRows[0]?.id || "");
      setSelectedExamId((current) => examRows.some((item) => item.id === current) ? current : examRows[0]?.id ?? "");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load assessment data.");
    } finally { setLoading(false); }
  }, [schoolId]);

  // Load school-scoped assessment and academic setup.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadBase(); }, [loadBase]);

  const loadExam = useCallback(async () => {
    if (!schoolId || !selectedExam) { setExamSubjects([]); setStudents([]); setMarks([]); return; }
    try {
      const [subjectRows, studentRows] = await Promise.all([
        listExamSubjects(schoolId, selectedExam.id), listExamStudents(schoolId, selectedExam),
      ]);
      const markRows = await listExamMarks(schoolId, subjectRows.map((item) => item.id));
      setExamSubjects(subjectRows); setStudents(studentRows); setMarks(markRows);
      setActiveSubjectId((current) => subjectRows.some((item) => item.id === current) ? current : subjectRows[0]?.id ?? "");
      setMarkDrafts(Object.fromEntries(markRows.map((item) => [item.exam_subject_id + ":" + item.student_id, String(item.obtained_marks)])));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load exam details.");
    }
  }, [schoolId, selectedExam]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- loadExam owns asynchronous request state.
  useEffect(() => { void loadExam(); }, [loadExam]);

  async function runAction(action: () => Promise<void>, success: string) {
    setSaving(true); setError(""); setNotice("");
    try { await action(); setNotice(success); await loadBase(); }
    catch (actionError) { setError(actionError instanceof Error ? actionError.message : "The operation could not be completed."); }
    finally { setSaving(false); }
  }

  async function handleCreateExam() {
    if (!examName.trim() || !sessionId || !classId) { setError("Exam name, academic session and class are required."); return; }
    await runAction(async () => {
      await createExam({ school_id: schoolId, session_id: sessionId, name: examName.trim(), exam_type: examType, exam_date: examDate || null, class_id: classId, section_id: sectionId || null });
      setExamName("");
    }, "Examination created.");
  }
  async function handleAddSubject() {
    if (!selectedExam || !subjectId) { setError("Select an exam and subject."); return; }
    const full = Number(totalMarks); const pass = Number(passMarks);
    if (!Number.isFinite(full) || !Number.isFinite(pass) || full <= 0 || pass < 0 || pass > full) { setError("Enter valid full marks and pass marks."); return; }
    await runAction(() => addExamSubject({ school_id: schoolId, exam_id: selectedExam.id, subject_id: subjectId, total_marks: full, pass_marks: pass, exam_date: subjectDate || null }), "Subject added to examination.");
  }
  async function handleSaveMarks() {
    if (!selectedExam || selectedExam.status === "published" || !activeSubject) return;
    await runAction(async () => {
      const records: { student_id: string; obtained_marks: number | null }[] = [];
      for (const student of students) {
        const key = activeSubject.id + ":" + student.id;
        const raw = markDrafts[key];
        if (raw === undefined) continue;
        if (raw.trim() === "") { records.push({ student_id: student.id, obtained_marks: null }); continue; }
        const value = Number(raw);
        if (!Number.isFinite(value) || value < 0 || value > Number(activeSubject.total_marks)) {
          throw new Error("Marks must be between 0 and " + activeSubject.total_marks + ".");
        }
        records.push({ student_id: student.id, obtained_marks: value });
      }
      await saveExamMarksBatch({ school_id: schoolId, exam_subject_id: activeSubject.id, records });
      const rows = await listExamMarks(schoolId, examSubjects.map((item) => item.id));
      setMarks(rows);
    }, "Marks saved successfully.");
  }
  async function handlePublish() {
    if (!selectedExam) return;
    await runAction(() => publishExamResult(schoolId, selectedExam.id), "Exam results published.");
  }

  const results = useMemo(() => students.map((student) => {
    const subjectResults = examSubjects.map((subject) => ({ subject, obtained: markMap.get(subject.id + ":" + student.id) }));
    const total = subjectResults.reduce((sum, item) => sum + (item.obtained ?? 0), 0);
    const full = examSubjects.reduce((sum, item) => sum + Number(item.total_marks), 0);
    const complete = subjectResults.every((item) => item.obtained !== undefined);
    const passed = complete && subjectResults.every((item) => (item.obtained ?? 0) >= Number(item.subject.pass_marks));
    const percent = full > 0 ? total / full * 100 : 0;
    const configuredGrade = gradeScales.find((item) => percent >= Number(item.min_percentage) && percent <= Number(item.max_percentage));
    const grade = !complete ? "Pending" : configuredGrade?.letter_grade ?? (percent >= 80 ? "A+" : percent >= 70 ? "A" : percent >= 60 ? "A-" : percent >= 50 ? "B" : percent >= 40 ? "C" : percent >= 33 ? "D" : "F");
    return { student, total, full, percent, grade, complete, passed };
  }), [students, examSubjects, markMap, gradeScales]);

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-muted-foreground">Assessment & Examination</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{view === "management" ? "Exam management" : view === "marks" ? "Marks & evaluation" : "Examinations and results"}</h2><p className="mt-1 text-sm text-muted-foreground">{view === "management" ? "Create examinations, select class/session scope and configure subject papers." : view === "marks" ? "Enter student marks, review grade outcomes and publish completed results." : "Manage examination setup, evaluation and result publication."}</p></div><button type="button" className={secondaryClass} onClick={() => { setLoading(true); void loadBase(); }} disabled={loading || saving}><RefreshCw className="size-4" />Refresh</button></div>
    {view === "overview" && <section className="grid gap-3 sm:grid-cols-3"><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Examinations</p><p className="mt-2 text-2xl font-semibold tabular-nums">{exams.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Configured subjects</p><p className="mt-2 text-2xl font-semibold tabular-nums">{examSubjects.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Students in scope</p><p className="mt-2 text-2xl font-semibold tabular-nums">{students.length}</p></article></section>}
    {error && <p role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"><AlertCircle className="size-4 shrink-0" />{error}</p>}
    {notice && <p role="status" className="flex gap-2 rounded-md border border-emerald-600/20 bg-emerald-600/5 p-3 text-sm text-emerald-700"><CheckCircle2 className="size-4" />{notice}</p>}
    {loading ? <ModuleLoadingState label="examinations" /> : <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      {view !== "marks" && <section className="space-y-4 rounded-lg border bg-card p-4"><div><h3 className="font-semibold">Create examination</h3><p className="mt-1 text-xs text-muted-foreground">Create an exam for an academic session and class.</p></div>
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void handleCreateExam(); }}>
          <label className="block space-y-1 text-xs font-medium text-muted-foreground">Exam name<input className={fieldClass} value={examName} onChange={(event) => setExamName(event.target.value)} placeholder="e.g. Half Yearly Examination" required /></label>
          <label className="block space-y-1 text-xs font-medium text-muted-foreground">Exam type<select className={fieldClass} value={examType} onChange={(event) => setExamType(event.target.value)}><option value="term">Term</option><option value="midterm">Mid-term</option><option value="final">Final</option><option value="test">Class test</option><option value="model">Model test</option></select></label>
          <label className="block space-y-1 text-xs font-medium text-muted-foreground">Academic session<select className={fieldClass} value={sessionId} onChange={(event) => setSessionId(event.target.value)} required>{sessions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="block space-y-1 text-xs font-medium text-muted-foreground">Class<select className={fieldClass} value={classId} onChange={(event) => { setClassId(event.target.value); setSectionId(""); }} required>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="block space-y-1 text-xs font-medium text-muted-foreground">Section (optional)<select className={fieldClass} value={sectionId} onChange={(event) => setSectionId(event.target.value)}><option value="">All sections</option>{classSections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="block space-y-1 text-xs font-medium text-muted-foreground">Exam start date<input className={fieldClass} type="date" value={examDate} onChange={(event) => setExamDate(event.target.value)} /></label>
          <button className={buttonClass} disabled={saving || !sessions.length || !classes.length}><Plus className="size-4" />Create exam</button>
        </form>
        <div className="border-t pt-4"><h3 className="font-semibold">Examination list</h3><div className="mt-2 space-y-2">{exams.map((exam) => <button key={exam.id} type="button" onClick={() => setSelectedExamId(exam.id)} className={`w-full rounded-md border p-3 text-left ${selectedExamId === exam.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}><span className="block text-sm font-medium">{exam.name}</span><span className="mt-1 block text-xs text-muted-foreground">{exam.exam_date ?? "Date not set"} · {exam.exam_type} · {exam.status}</span></button>)}{!exams.length && <p className="text-xs text-muted-foreground">No examinations created yet.</p>}</div></div>
      </section>}
      <section className="min-w-0 space-y-4 rounded-lg border bg-card p-4">
        {view === "marks" && <label className="block max-w-md space-y-1 text-xs font-medium text-muted-foreground">Examination<select className={fieldClass} value={selectedExamId} onChange={(event) => setSelectedExamId(event.target.value)}><option value="">Select examination</option>{exams.map((exam) => <option key={exam.id} value={exam.id}>{exam.name} · {exam.status}</option>)}</select></label>}
        {!selectedExam ? <p className="p-8 text-center text-sm text-muted-foreground">Create or select an examination to manage subjects and results.</p> : <>
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{selectedExam.name}</h3><p className="mt-1 text-xs text-muted-foreground">Result status: <span className="font-medium capitalize">{selectedExam.status}</span> · {students.length} active students</p></div><button type="button" className={buttonClass} disabled={saving || selectedExam.status === "published" || !examSubjects.length || !students.length} onClick={() => void handlePublish()}><Trophy className="size-4" />Publish results</button></div>
          {selectedExam.status === "published" && <p className="rounded-md border bg-muted/50 p-3 text-sm">Results are published and locked against further marks changes.</p>}
          {view !== "marks" && <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2 xl:grid-cols-4">
            <label className="space-y-1 text-xs font-medium text-muted-foreground">Subject<select className={fieldClass} value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <label className="space-y-1 text-xs font-medium text-muted-foreground">Full marks<input className={fieldClass} type="number" min="1" step="0.01" value={totalMarks} onChange={(event) => setTotalMarks(event.target.value)} /></label>
            <label className="space-y-1 text-xs font-medium text-muted-foreground">Pass marks<input className={fieldClass} type="number" min="0" step="0.01" value={passMarks} onChange={(event) => setPassMarks(event.target.value)} /></label>
            <label className="space-y-1 text-xs font-medium text-muted-foreground">Exam date<input className={fieldClass} type="date" value={subjectDate} onChange={(event) => setSubjectDate(event.target.value)} /></label>
            <button type="button" className={secondaryClass + " sm:col-span-2 xl:col-span-4"} disabled={saving || selectedExam.status === "published" || !subjectId} onClick={() => void handleAddSubject()}><Plus className="size-4" />Add subject</button>
          </div>}
          <div className="flex flex-wrap items-center gap-2">{examSubjects.map((item) => <button type="button" key={item.id} onClick={() => setActiveSubjectId(item.id)} className={`rounded-md border px-3 py-2 text-xs font-medium ${activeSubjectId === item.id ? "border-primary bg-primary/5 text-foreground" : "text-muted-foreground"}`}>{subjectMap.get(item.subject_id) ?? "Subject"} · {item.total_marks}</button>)}</div>
          {view !== "management" && activeSubject && <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-semibold">{subjectMap.get(activeSubject.subject_id) ?? "Subject"} marks</h4><p className="text-xs text-muted-foreground">Full marks {activeSubject.total_marks} · Pass marks {activeSubject.pass_marks}</p></div><button type="button" className={buttonClass} disabled={saving || selectedExam.status === "published"} onClick={() => void handleSaveMarks()}><Save className="size-4" />Save marks</button></div><div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[560px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Roll</th><th className="px-3 py-3">Student</th><th className="px-3 py-3">Student ID</th><th className="px-3 py-3 w-36">Obtained marks</th></tr></thead><tbody className="divide-y">{students.map((student) => { const key = activeSubject.id + ":" + student.id; return <tr key={student.id}><td className="px-3 py-2">{student.roll_number ?? "—"}</td><td className="px-3 py-2 font-medium">{student.first_name} {student.last_name ?? ""}</td><td className="px-3 py-2 text-muted-foreground">{student.student_code}</td><td className="px-3 py-2"><input aria-label={"Marks for " + student.first_name} className={fieldClass} type="number" min="0" max={activeSubject.total_marks} step="0.01" disabled={selectedExam.status === "published"} value={markDrafts[key] ?? ""} onChange={(event) => setMarkDrafts((current) => ({ ...current, [key]: event.target.value }))} /></td></tr>; })}{!students.length && <tr><td colSpan={4} className="p-5 text-center text-muted-foreground">No active enrolled students in this exam scope.</td></tr>}</tbody></table></div></div>}
          {view !== "management" && <div className="space-y-2 border-t pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="flex items-center gap-2 font-semibold"><ClipboardCheck className="size-4" />Result summary</h4><button type="button" className={secondaryClass} onClick={() => window.print()} disabled={selectedExam.status !== "published"}>Print result summary</button></div><div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[600px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Student</th><th className="px-3 py-3 text-right">Total</th><th className="px-3 py-3 text-right">Percentage</th><th className="px-3 py-3">Grade</th><th className="px-3 py-3">Result</th></tr></thead><tbody className="divide-y">{results.map((row) => <tr key={row.student.id}><td className="px-3 py-2 font-medium">{row.student.first_name} {row.student.last_name ?? ""}</td><td className="px-3 py-2 text-right tabular-nums">{row.total.toFixed(2)} / {row.full.toFixed(2)}</td><td className="px-3 py-2 text-right tabular-nums">{row.complete ? row.percent.toFixed(1) + "%" : "Pending"}</td><td className="px-3 py-2">{row.grade}</td><td className="px-3 py-2">{row.complete ? row.passed ? "Pass" : "Fail" : "Pending"}</td></tr>)}{!results.length && <tr><td colSpan={5} className="p-5 text-center text-muted-foreground">Results will appear after students and subjects are available.</td></tr>}</tbody></table></div></div>}
        </>}
      </section>
    </div>}
    {view !== "marks" && <ExamConfigurationPanel schoolId={schoolId} exams={exams} examSubjects={examSubjects} />}
  </div>;
}
