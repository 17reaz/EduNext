import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { BookOpen, CalendarDays, Layers3, Pencil, Plus, RefreshCw, Trash2, Users, X } from "lucide-react";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import {
  assignSubjectToClass, createAcademicClass, createAcademicSection, createAcademicSession, createAcademicSubject,
  createStudentEnrollment, deleteAcademicRecord, listAcademicClasses, listAcademicSections, listAcademicSessions,
  listAcademicSubjects, listClassSubjects, listStudentEnrollments, listStudentOptions, removeSubjectFromClass,
  setActiveAcademicSession, updateAcademicRecord, type AcademicClass, type AcademicSection, type AcademicSession, type AcademicSubject,
  type ClassSubject, type StudentEnrollment, type StudentOption,
} from "@/features/academic/api/academic-api";

type AcademicTab = "sessions" | "classes" | "sections" | "subjects" | "class-subjects" | "enrollments";
const tabs: { id: AcademicTab; label: string; icon: typeof BookOpen }[] = [
  { id: "sessions", label: "Sessions", icon: CalendarDays }, { id: "classes", label: "Classes", icon: Layers3 },
  { id: "sections", label: "Sections", icon: Layers3 }, { id: "subjects", label: "Subjects", icon: BookOpen },
  { id: "class-subjects", label: "Class subjects", icon: BookOpen }, { id: "enrollments", label: "Enrollments", icon: Users },
];
const singularLabels: Record<AcademicTab, string> = { sessions: "academic session", classes: "class", sections: "section", subjects: "subject", "class-subjects": "class subject", enrollments: "student enrollment" };

export default function AcademicCorePage({ schoolId }: { schoolId: string }) {
  const confirmDialog = useConfirmDialog();
  const [activeTab, setActiveTab] = useState<AcademicTab>("sessions");
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [sections, setSections] = useState<AcademicSection[]>([]);
  const [subjects, setSubjects] = useState<AcademicSubject[]>([]);
  const [classSubjects, setClassSubjects] = useState<ClassSubject[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [name, setName] = useState(""); const [code, setCode] = useState(""); const [level, setLevel] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(""); const [endDate, setEndDate] = useState("");
  const [classId, setClassId] = useState(""); const [subjectId, setSubjectId] = useState("");
  const [studentId, setStudentId] = useState(""); const [sessionId, setSessionId] = useState(""); const [sectionId, setSectionId] = useState(""); const [rollNumber, setRollNumber] = useState("");
  const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true); setError("");
    try {
      const [sessionRows, classRows, sectionRows, subjectRows, mappingRows, studentRows, enrollmentRows] = await Promise.all([
        listAcademicSessions(schoolId), listAcademicClasses(schoolId), listAcademicSections(schoolId),
        listAcademicSubjects(schoolId), listClassSubjects(schoolId), listStudentOptions(schoolId), listStudentEnrollments(schoolId),
      ]);
      setSessions(sessionRows); setClasses(classRows); setSections(sectionRows); setSubjects(subjectRows);
      setClassSubjects(mappingRows); setStudents(studentRows); setEnrollments(enrollmentRows);
      setClassId((current) => classRows.some((row) => row.id === current) ? current : classRows[0]?.id ?? "");
      setSessionId((current) => sessionRows.some((row) => row.id === current) ? current : sessionRows.find((row) => row.is_active)?.id ?? sessionRows[0]?.id ?? "");
      setSectionId((current) => sectionRows.some((row) => row.id === current) ? current : sectionRows[0]?.id ?? "");
      setSubjectId((current) => subjectRows.some((row) => row.id === current) ? current : subjectRows[0]?.id ?? "");
      setStudentId((current) => studentRows.some((row) => row.id === current) ? current : studentRows[0]?.id ?? "");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to load academic setup."); }
    finally { setLoading(false); }
  }, [schoolId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load owns asynchronous request state.
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (activeTab !== "class-subjects") return;
    const firstAvailable = subjects.find((row) => !classSubjects.some((mapping) => mapping.class_id === classId && mapping.subject_id === row.id));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronize the default select value after class mappings change.
    if (firstAvailable) setSubjectId(firstAvailable.id);
  }, [activeTab, classId, classSubjects, subjects]);

  const classSections = useMemo(() => sections.filter((row) => row.class_id === classId), [sections, classId]);
  const mappedSubjectIds = useMemo(() => new Set(classSubjects.filter((row) => row.class_id === classId).map((row) => row.subject_id)), [classSubjects, classId]);
  const studentNames = useMemo(() => new Map(students.map((row) => [row.id, [row.first_name, row.last_name].filter(Boolean).join(" ")])), [students]);
  const count = { sessions: sessions.length, classes: classes.length, sections: sections.length, subjects: subjects.length, "class-subjects": classSubjects.length, enrollments: enrollments.length }[activeTab];

  function resetForm() { setName(""); setCode(""); setLevel(""); setStartDate(""); setEndDate(""); setRollNumber(""); setEditingId(null); }
  function beginEdit(tab: "sessions" | "classes" | "sections" | "subjects", row: AcademicSession | AcademicClass | AcademicSection | AcademicSubject) {
    setEditingId(row.id); setError(""); setNotice("");
    setName(row.name);
    if (tab === "sessions") { const item = row as AcademicSession; setStartDate(item.start_date); setEndDate(item.end_date); }
    if (tab === "classes") setLevel(String((row as AcademicClass).numeric_level ?? ""));
    if (tab === "sections") { setClassId((row as AcademicSection).class_id); }
    if (tab === "subjects") setCode((row as AcademicSubject).code ?? "");
  }
  async function runAction(action: () => Promise<void>, successMessage: string) {
    setSaving(true); setError(""); setNotice("");
    try { await action(); setNotice(successMessage); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "The operation could not be completed."); }
    finally { setSaving(false); }
  }
  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!schoolId) return;
    if (activeTab === "class-subjects") {
      if (!classId || !subjectId) { setError("Choose a class and subject."); return; }
      await runAction(() => assignSubjectToClass(schoolId, classId, subjectId), "Subject assigned to class."); return;
    }
    if (activeTab === "enrollments") {
      if (!studentId || !sessionId || !classId || !sectionId) { setError("Choose student, session, class and section."); return; }
      if (!classSections.some((row) => row.id === sectionId)) { setError("The selected section does not belong to this class."); return; }
      await runAction(() => createStudentEnrollment({ schoolId, studentId, sessionId, classId, sectionId, rollNumber }), "Student enrolled successfully."); setRollNumber(""); return;
    }
    if (!name.trim()) return;
    await runAction(async () => {
      if (activeTab === "sessions") {
        if (!startDate || !endDate || endDate < startDate) throw new Error("Choose a valid session date range.");
        const values = { name: name.trim(), start_date: startDate, end_date: endDate };
        if (editingId) await updateAcademicRecord("academic_sessions", schoolId, editingId, values);
        else await createAcademicSession(schoolId, values);
      } else if (activeTab === "classes") {
        const values = { name: name.trim(), numeric_level: level ? Number(level) : null };
        if (editingId) await updateAcademicRecord("classes", schoolId, editingId, values);
        else await createAcademicClass(schoolId, values);
      } else if (activeTab === "sections") {
        if (!classId) throw new Error("Create a class before adding a section.");
        const values = { class_id: classId, name: name.trim() };
        if (editingId) await updateAcademicRecord("sections", schoolId, editingId, values);
        else await createAcademicSection(schoolId, values);
      } else {
        const values = { name: name.trim(), code: code.trim() || null };
        if (editingId) await updateAcademicRecord("subjects", schoolId, editingId, values);
        else await createAcademicSubject(schoolId, values);
      }
    }, editingId ? "Academic record updated successfully." : "Academic record created successfully.");
    resetForm();
  }
  async function handleDelete(tab: "sessions" | "classes" | "sections" | "subjects", id: string) {
    if (!(await confirmDialog({title:"Delete academic record?",message:"Delete this record? Related academic records may prevent deletion.",confirmLabel:"Delete record",destructive:true}))) return;
    const tableName = { sessions: "academic_sessions", classes: "classes", sections: "sections", subjects: "subjects" } as const;
    await runAction(() => deleteAcademicRecord(tableName[tab], schoolId, id), "Record deleted.");
  }
  async function handleActivate(session: AcademicSession) {
    if (session.is_active) return;
    if (!(await confirmDialog({title:"Activate academic session?",message:`Make "${session.name}" the active academic session?`,confirmLabel:"Activate session"}))) return;
    await runAction(() => setActiveAcademicSession(schoolId, session.id), "Active academic session updated.");
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-medium text-muted-foreground">ACADEMIC MANAGEMENT</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Academic core</h2><p className="mt-1 text-sm text-muted-foreground">Manage academic years, classes, sections, subjects and student enrollment.</p></div><button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted"><RefreshCw className="size-4" />Refresh</button></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{label:"Sessions",value:sessions.length},{label:"Classes",value:classes.length},{label:"Sections",value:sections.length},{label:"Students enrolled",value:enrollments.length}].map((item) => <div key={item.label} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{item.label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{item.value}</p></div>)}</div>
    <div className="flex gap-1 overflow-x-auto border-b" role="tablist" aria-label="Academic setup">{tabs.map((tab) => { const Icon = tab.icon; return <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => { setActiveTab(tab.id); resetForm(); setError(""); setNotice(""); }} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm ${activeTab === tab.id ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}><Icon className="size-4" />{tab.label}</button>; })}</div>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}{notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="overflow-hidden rounded-lg border bg-card"><div className="border-b p-4"><h3 className="font-semibold">{tabs.find((tab) => tab.id === activeTab)?.label}</h3><p className="mt-1 text-xs text-muted-foreground">{count} records</p></div>
        {loading ? <p className="p-8 text-center text-sm text-muted-foreground">Loading academic records...</p> : <div className="overflow-x-auto">
          {activeTab === "sessions" && <table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Session</th><th className="px-4 py-3">Date range</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y">{sessions.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.name}</td><td className="px-4 py-3">{row.start_date} – {row.end_date}</td><td className="px-4 py-3">{row.is_active ? "Active" : "Inactive"}</td><td className="px-4 py-3 text-right"><button type="button" disabled={saving || !!row.is_active} onClick={() => void handleActivate(row)} className="mr-2 rounded-md border px-2 py-1 text-xs disabled:opacity-50">{row.is_active ? "Current" : "Set active"}</button><button type="button" aria-label={`Edit ${row.name}`} onClick={() => beginEdit("sessions",row)} className="mr-1 rounded-md p-2 text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button><button type="button" aria-label={`Delete ${row.name}`} onClick={() => void handleDelete("sessions",row.id)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}</tbody></table>}
          {activeTab === "classes" && <table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Class</th><th className="px-4 py-3">Level</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y">{classes.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.name}</td><td className="px-4 py-3">{row.numeric_level ?? "—"}</td><td className="px-4 py-3 text-right"><button type="button" onClick={() => beginEdit("classes",row)} aria-label={`Edit ${row.name}`} className="mr-1 rounded-md p-2 text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button><button type="button" onClick={() => void handleDelete("classes",row.id)} aria-label={`Delete ${row.name}`} className="rounded-md p-2 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}</tbody></table>}
          {activeTab === "sections" && <table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Section</th><th className="px-4 py-3">Class</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y">{sections.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.name}</td><td className="px-4 py-3">{classes.find((item) => item.id === row.class_id)?.name ?? "Unknown"}</td><td className="px-4 py-3 text-right"><button type="button" onClick={() => beginEdit("sections",row)} aria-label={`Edit ${row.name}`} className="mr-1 rounded-md p-2 text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button><button type="button" onClick={() => void handleDelete("sections",row.id)} aria-label={`Delete ${row.name}`} className="rounded-md p-2 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}</tbody></table>}
          {activeTab === "subjects" && <table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Code</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y">{subjects.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.name}</td><td className="px-4 py-3">{row.code || "—"}</td><td className="px-4 py-3 text-right"><button type="button" onClick={() => beginEdit("subjects",row)} aria-label={`Edit ${row.name}`} className="mr-1 rounded-md p-2 text-muted-foreground hover:bg-muted"><Pencil className="size-4" /></button><button type="button" onClick={() => void handleDelete("subjects",row.id)} aria-label={`Delete ${row.name}`} className="rounded-md p-2 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}</tbody></table>}
          {activeTab === "class-subjects" && <table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Class</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y">{classSubjects.map((row) => <tr key={row.class_id + row.subject_id}><td className="px-4 py-3">{classes.find((item) => item.id === row.class_id)?.name ?? "Unknown"}</td><td className="px-4 py-3">{subjects.find((item) => item.id === row.subject_id)?.name ?? "Unknown"}</td><td className="px-4 py-3 text-right"><button type="button" aria-label="Remove subject from class" onClick={async () => { if (await confirmDialog({title:"Remove class subject?",message:"This subject will be removed from the selected class.",confirmLabel:"Remove subject",destructive:true})) await runAction(() => removeSubjectFromClass(schoolId,row.class_id,row.subject_id), "Class subject removed."); }} className="rounded-md p-2 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}</tbody></table>}
          {activeTab === "enrollments" && <table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Session</th><th className="px-4 py-3">Class / Section</th><th className="px-4 py-3">Roll</th><th className="px-4 py-3">Status</th></tr></thead><tbody className="divide-y">{enrollments.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{studentNames.get(row.student_id) ?? "Unknown student"}</td><td className="px-4 py-3">{sessions.find((item) => item.id === row.session_id)?.name ?? "Unknown"}</td><td className="px-4 py-3">{classes.find((item) => item.id === row.class_id)?.name ?? "Unknown"} / {sections.find((item) => item.id === row.section_id)?.name ?? "Unknown"}</td><td className="px-4 py-3">{row.roll_number || "—"}</td><td className="px-4 py-3">{row.enrollment_status || "—"}</td></tr>)}</tbody></table>}
          {count === 0 && <p className="p-8 text-center text-sm text-muted-foreground">No records yet. Add the first {singularLabels[activeTab]}.</p>}
        </div>}
      </section>
      <form onSubmit={handleCreate} className="space-y-4 rounded-lg border bg-card p-4"><div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold">{editingId ? `Edit ${singularLabels[activeTab]}` : activeTab === "class-subjects" ? "Assign subject" : activeTab === "enrollments" ? "Enroll student" : `Add ${singularLabels[activeTab]}`}</h3><p className="mt-1 text-xs text-muted-foreground">Changes apply only to the selected school.</p></div>{editingId && <button type="button" onClick={resetForm} aria-label="Cancel edit" className="rounded-md border p-2 hover:bg-muted"><X className="size-4" /></button>}</div>
        {["sessions","classes","sections","subjects"].includes(activeTab) && <label className="block space-y-1.5 text-sm"><span className="font-medium">Name *</span><input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder={activeTab === "sessions" ? "2027" : activeTab === "classes" ? "Class 6" : activeTab === "sections" ? "Section A" : "Mathematics"} className="h-10 w-full rounded-md border bg-background px-3" /></label>}
        {activeTab === "sessions" && <><label className="block space-y-1.5 text-sm"><span>Start date *</span><input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="block space-y-1.5 text-sm"><span>End date *</span><input required type="date" min={startDate || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label></>}
        {activeTab === "classes" && <label className="block space-y-1.5 text-sm"><span>Numeric level</span><input type="number" min="0" max="20" value={level} onChange={(event) => setLevel(event.target.value)} placeholder="6" className="h-10 w-full rounded-md border bg-background px-3" /></label>}
        {activeTab === "sections" && <label className="block space-y-1.5 text-sm"><span>Class *</span><select required value={classId} onChange={(event) => setClassId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
        {activeTab === "subjects" && <label className="block space-y-1.5 text-sm"><span>Subject code</span><input maxLength={30} value={code} onChange={(event) => setCode(event.target.value)} placeholder="MATH" className="h-10 w-full rounded-md border bg-background px-3" /></label>}
        {activeTab === "class-subjects" && <><label className="block space-y-1.5 text-sm"><span>Class *</span><select required value={classId} onChange={(event) => setClassId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="block space-y-1.5 text-sm"><span>Subject *</span><select required value={subjectId} onChange={(event) => setSubjectId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">{subjects.filter((row) => !mappedSubjectIds.has(row.id)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label></>}
        {activeTab === "enrollments" && <><label className="block space-y-1.5 text-sm"><span>Student *</span><select required value={studentId} onChange={(event) => setStudentId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">{students.map((item) => <option key={item.id} value={item.id}>{item.student_code} — {item.first_name} {item.last_name || ""}</option>)}</select></label><label className="block space-y-1.5 text-sm"><span>Academic session *</span><select required value={sessionId} onChange={(event) => setSessionId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">{sessions.map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_active ? " (Active)" : ""}</option>)}</select></label><label className="block space-y-1.5 text-sm"><span>Class *</span><select required value={classId} onChange={(event) => { setClassId(event.target.value); setSectionId(sections.find((row) => row.class_id === event.target.value)?.id ?? ""); }} className="h-10 w-full rounded-md border bg-background px-3">{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="block space-y-1.5 text-sm"><span>Section *</span><select required value={sectionId} onChange={(event) => setSectionId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">{classSections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="block space-y-1.5 text-sm"><span>Roll number</span><input maxLength={30} value={rollNumber} onChange={(event) => setRollNumber(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label></>}
        <button type="submit" disabled={saving || loading || (activeTab === "class-subjects" && (!classes.length || !subjects.some((row) => !mappedSubjectIds.has(row.id)))) || (activeTab === "enrollments" && (!students.length || !sessions.length || !classSections.length))} className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60"><Plus className="size-4" />{saving ? "Saving..." : editingId ? "Save changes" : activeTab === "class-subjects" ? "Assign subject" : activeTab === "enrollments" ? "Enroll student" : "Add record"}</button>
      </form>
    </div>
  </div>;
}
