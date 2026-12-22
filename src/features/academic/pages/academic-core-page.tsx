import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BookOpen, CalendarDays, Layers3, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  createAcademicClass, createAcademicSection, createAcademicSession, createAcademicSubject,
  deleteAcademicRecord, listAcademicClasses, listAcademicSections, listAcademicSessions, listAcademicSubjects,
  type AcademicClass, type AcademicSection, type AcademicSession, type AcademicSubject,
} from "@/features/academic/api/academic-api";

type AcademicTab = "sessions" | "classes" | "sections" | "subjects";
const singularLabels: Record<AcademicTab, string> = { sessions: "academic session", classes: "class", sections: "section", subjects: "subject" };
const tabs: { id: AcademicTab; label: string; icon: typeof BookOpen }[] = [
  { id: "sessions", label: "Academic sessions", icon: CalendarDays },
  { id: "classes", label: "Classes", icon: Layers3 },
  { id: "sections", label: "Sections", icon: Layers3 },
  { id: "subjects", label: "Subjects", icon: BookOpen },
];

export default function AcademicCorePage({ schoolId }: { schoolId: string }) {
  const [activeTab, setActiveTab] = useState<AcademicTab>("sessions");
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [sections, setSections] = useState<AcademicSection[]>([]);
  const [subjects, setSubjects] = useState<AcademicSubject[]>([]);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [level, setLevel] = useState("");
  const [classId, setClassId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError("");
    try {
      const [sessionRows, classRows, sectionRows, subjectRows] = await Promise.all([
        listAcademicSessions(schoolId), listAcademicClasses(schoolId),
        listAcademicSections(schoolId), listAcademicSubjects(schoolId),
      ]);
      setSessions(sessionRows);
      setClasses(classRows);
      setSections(sectionRows);
      setSubjects(subjectRows);
      setClassId((current) => current || classRows[0]?.id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load academic setup.");
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => { void load(); }, [load]);

  function resetForm() {
    setName(""); setCode(""); setLevel(""); setStartDate(""); setEndDate("");
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schoolId || !name.trim()) return;
    setSaving(true); setError(""); setNotice("");
    try {
      if (activeTab === "sessions") {
        if (!startDate || !endDate || endDate < startDate) throw new Error("Choose a valid session date range.");
        await createAcademicSession(schoolId, { name: name.trim(), start_date: startDate, end_date: endDate });
      } else if (activeTab === "classes") {
        await createAcademicClass(schoolId, { name: name.trim(), numeric_level: level ? Number(level) : null });
      } else if (activeTab === "sections") {
        if (!classId) throw new Error("Create a class before adding a section.");
        await createAcademicSection(schoolId, { class_id: classId, name: name.trim() });
      } else {
        await createAcademicSubject(schoolId, { name: name.trim(), code: code.trim() || null });
      }
      resetForm();
      setNotice("Academic record created successfully.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save academic record.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(tab: AcademicTab, id: string) {
    if (!window.confirm("Delete this record? Existing student, exam or timetable references may prevent deletion.")) return;
    const tableName = { sessions: "academic_sessions", classes: "classes", sections: "sections", subjects: "subjects" } as const;
    setError(""); setNotice("");
    try {
      await deleteAcademicRecord(tableName[tab], schoolId, id);
      setNotice("Record deleted.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete record. It may be in use.");
    }
  }

  const count = { sessions: sessions.length, classes: classes.length, sections: sections.length, subjects: subjects.length }[activeTab];
  const currentRows = activeTab === "sessions" ? sessions : activeTab === "classes" ? classes : activeTab === "sections" ? sections : subjects;

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-medium text-muted-foreground">ACADEMIC MANAGEMENT</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Academic core</h2><p className="mt-1 text-sm text-muted-foreground">Configure sessions, class levels, sections and subjects for this school.</p></div>
      <button type="button" onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm hover:bg-muted"><RefreshCw className="size-4" />Refresh</button>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[{label:"Sessions",value:sessions.length},{label:"Classes",value:classes.length},{label:"Sections",value:sections.length},{label:"Subjects",value:subjects.length}].map((item) => <div key={item.label} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{item.label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{item.value}</p></div>)}
    </div>
    <div className="flex gap-1 overflow-x-auto border-b" role="tablist" aria-label="Academic setup">
      {tabs.map((tab) => { const Icon = tab.icon; return <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => { setActiveTab(tab.id); resetForm(); setError(""); setNotice(""); }} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm ${activeTab === tab.id ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}><Icon className="size-4" />{tab.label}</button>; })}
    </div>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="overflow-hidden rounded-lg border bg-card">
        <div className="flex items-center justify-between border-b p-4"><div><h3 className="font-semibold">{tabs.find((tab) => tab.id === activeTab)?.label}</h3><p className="mt-1 text-xs text-muted-foreground">{count} records in this school</p></div></div>
        {error && <p role="alert" className="m-3 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="m-3 rounded-md border bg-muted p-3 text-sm">{notice}</p>}
        {loading ? <p className="p-8 text-center text-sm text-muted-foreground">Loading academic records...</p> : currentRows.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No records yet. Add the first {singularLabels[activeTab]} using the form.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">{activeTab === "sessions" ? "Date range" : activeTab === "classes" ? "Level" : activeTab === "sections" ? "Class" : "Code"}</th><th className="px-4 py-3 text-right font-medium">Action</th></tr></thead><tbody className="divide-y">{activeTab === "sessions" && sessions.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.name}{row.is_active && <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">Active</span>}</td><td className="px-4 py-3 text-muted-foreground">{row.start_date} – {row.end_date}</td><td className="px-4 py-3 text-right"><button type="button" aria-label={`Delete ${row.name}`} onClick={() => void handleDelete("sessions",row.id)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}
        {activeTab === "classes" && classes.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.name}</td><td className="px-4 py-3 text-muted-foreground">{row.numeric_level ?? "—"}</td><td className="px-4 py-3 text-right"><button type="button" aria-label={`Delete ${row.name}`} onClick={() => void handleDelete("classes",row.id)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}
        {activeTab === "sections" && sections.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.name}</td><td className="px-4 py-3 text-muted-foreground">{classes.find((item) => item.id === row.class_id)?.name ?? "Unknown class"}</td><td className="px-4 py-3 text-right"><button type="button" aria-label={`Delete ${row.name}`} onClick={() => void handleDelete("sections",row.id)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}
        {activeTab === "subjects" && subjects.map((row) => <tr key={row.id}><td className="px-4 py-3 font-medium">{row.name}</td><td className="px-4 py-3 text-muted-foreground">{row.code || "—"}</td><td className="px-4 py-3 text-right"><button type="button" aria-label={`Delete ${row.name}`} onClick={() => void handleDelete("subjects",row.id)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4" /></button></td></tr>)}</tbody></table></div>}
      </section>
      <form onSubmit={handleCreate} className="space-y-4 rounded-lg border bg-card p-4">
        <div><h3 className="font-semibold">Add {singularLabels[activeTab]}</h3><p className="mt-1 text-xs text-muted-foreground">New records are saved to the selected school workspace.</p></div>
        <label className="block space-y-1.5 text-sm"><span className="font-medium">Name <span className="text-destructive">*</span></span><input required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder={activeTab === "sessions" ? "2027" : activeTab === "classes" ? "Class 6" : activeTab === "sections" ? "Section A" : "Mathematics"} className="h-10 w-full rounded-md border bg-background px-3 outline-none focus:ring-2 focus:ring-ring" /></label>
        {activeTab === "sessions" && <><label className="block space-y-1.5 text-sm"><span className="font-medium">Start date</span><input required type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label><label className="block space-y-1.5 text-sm"><span className="font-medium">End date</span><input required type="date" min={startDate || undefined} value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3" /></label></>}
        {activeTab === "classes" && <label className="block space-y-1.5 text-sm"><span className="font-medium">Numeric level</span><input type="number" min="0" max="20" value={level} onChange={(event) => setLevel(event.target.value)} placeholder="6" className="h-10 w-full rounded-md border bg-background px-3" /></label>}
        {activeTab === "sections" && <label className="block space-y-1.5 text-sm"><span className="font-medium">Class</span><select required value={classId} onChange={(event) => setClassId(event.target.value)} className="h-10 w-full rounded-md border bg-background px-3">{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{classes.length === 0 && <span className="text-xs text-muted-foreground">Add a class first.</span>}</label>}
        {activeTab === "subjects" && <label className="block space-y-1.5 text-sm"><span className="font-medium">Subject code</span><input maxLength={30} value={code} onChange={(event) => setCode(event.target.value)} placeholder="MATH" className="h-10 w-full rounded-md border bg-background px-3" /></label>}
        <button type="submit" disabled={saving || loading || (activeTab === "sections" && classes.length === 0)} className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60"><Plus className="size-4" />{saving ? "Saving..." : "Add record"}</button>
      </form>
    </div>
  </div>;
}
