import { useCallback, useEffect, useState, useRef, type ChangeEvent, type FormEvent } from "react";
import { FormSurface } from "@/components/ui/form-surface";
import { ArrowLeft, Search, Plus, GraduationCap, UserRound, Phone, Mail, MapPin, Pencil, X, Upload, FileText, Users, BookOpen, Trash2 } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getMySchools, type SchoolMembership } from "@/features/schools/school-api";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { SCHOOL_PERMISSIONS } from "@/lib/rbac/permissions";
import { supabase } from "@/lib/supabase/client";
import {
  deleteSchoolStudentDocument, getSchoolStudentProfile, listSchoolStudents, registerStudentDocument, saveSchoolStudent,
  type StudentDraft, type StudentGuardian, type StudentProfile, type StudentRecord,
} from "@/features/students/student-api";

const emptyDraft: StudentDraft = {
  student_code: "", first_name: "", last_name: "", date_of_birth: "", gender: "",
  admission_date: new Date().toISOString().slice(0, 10), status: "active", phone: "", email: "",
  blood_group: "", present_address: "", permanent_address: "", emergency_contact_name: "",
  emergency_contact_phone: "", previous_school: "", notes: "",
};
const emptyGuardian: StudentGuardian = { full_name: "", phone: "", email: "", occupation: "", relationship: "Father", is_primary: true };
const fieldClass = "w-full rounded-md border bg-background px-3 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const labelClass = "mb-1.5 block text-xs font-medium text-muted-foreground";
const STUDENT_PAGE_SIZE = 50;

async function createStudentSignedUrlMap(paths: string[]): Promise<Map<string, string>> {
  if (!paths.length) return new Map();
  const { data, error } = await supabase.storage.from("student-files").createSignedUrls(paths, 3600);
  if (error) throw error;
  return new Map((data ?? []).flatMap((item) => item.signedUrl ? [[item.path, item.signedUrl] as [string, string]] : []));
}

export default function StudentsPage({ schoolId: workspaceSchoolId, embedded = false }: { schoolId?: string; embedded?: boolean }) {
  const navigate = useNavigate();
  const { studentId: routeStudentId } = useParams<{ studentId: string }>();
  const [schools, setSchools] = useState<SchoolMembership[]>([]);
  const [schoolId, setSchoolId] = useState(workspaceSchoolId ?? "");
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const directoryRequest = useRef(0);
  const [selectedIdState, setSelectedId] = useState("");
  const selectedId = routeStudentId ?? selectedIdState;
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [draft, setDraft] = useState<StudentDraft>(emptyDraft);
  const [guardians, setGuardians] = useState<StudentGuardian[]>([{ ...emptyGuardian }]);
  const [photo, setPhoto] = useState<File | null>(null);
  const [documents, setDocuments] = useState<File[]>([]);
  const [photoUrl, setPhotoUrl] = useState("");
  const [documentUrls, setDocumentUrls] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);

  const access = useSchoolPermissions(schoolId);
  const canView = access.can(SCHOOL_PERMISSIONS.studentsView);
  const canViewSensitiveProfile = access.can(SCHOOL_PERMISSIONS.studentSensitiveProfileView);
  const canCreate = access.can(SCHOOL_PERMISSIONS.studentsCreate);
  const canUpdate = access.can(SCHOOL_PERMISSIONS.studentsUpdate);
  const selectedSchool = schools.find((school) => school.school_id === schoolId);

  const loadStudents = useCallback(async () => {
    if (!schoolId || !canView) return;
    const requestId = ++directoryRequest.current;
    setDirectoryLoading(true);
    try {
      const rows = await listSchoolStudents(schoolId, search, STUDENT_PAGE_SIZE, page * STUDENT_PAGE_SIZE);
      if (requestId === directoryRequest.current) {
        setStudents(rows);
        setHasMore(rows.length === STUDENT_PAGE_SIZE);
      }
    } finally {
      if (requestId === directoryRequest.current) setDirectoryLoading(false);
    }
  }, [schoolId, canView, search, page]);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        if (workspaceSchoolId) {
          setSchoolId(workspaceSchoolId);
        } else {
          const memberships = await getMySchools();
          if (!active) return;
          setSchools(memberships);
          if (!memberships.length) { navigate("/app/onboarding", { replace: true }); return; }
          setSchoolId(memberships[0].school_id);
        }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : "Unable to load school."); }
      finally { if (active) setLoading(false); }
    }
    void init();
    return () => { active = false; };
  }, [navigate, workspaceSchoolId]);

  useEffect(() => {
    if (!schoolId || access.loading || access.error || !canView) return;
    let active = true;
    const timeoutId = window.setTimeout(() => {
      void loadStudents().catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load students.");
      });
    }, search.trim() ? 250 : 0);
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      directoryRequest.current += 1;
    };
  }, [schoolId, access.loading, access.error, canView, loadStudents, search]);

  useEffect(() => {
    if (!schoolId || !selectedId) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mark the selected profile request as loading.
    setProfileLoading(true);
    getSchoolStudentProfile(schoolId, selectedId).then(async (data) => {
      if (!active) return;
      setProfile(data);
      setDraft({ ...emptyDraft, ...data.student } as StudentDraft);
      setGuardians(data.guardians.length ? data.guardians : [{ ...emptyGuardian }]);
      const paths = [
        ...(data.student.photo_path ? [data.student.photo_path] : []),
        ...data.documents.map((doc) => doc.storage_path),
      ];
      const signedByPath = await createStudentSignedUrlMap(paths);
      if (active) {
        setPhotoUrl(data.student.photo_path ? signedByPath.get(data.student.photo_path) ?? "" : "");
        const urls: Record<string, string> = {};
        for (const doc of data.documents) {
          const signedUrl = signedByPath.get(doc.storage_path);
          if (signedUrl) urls[doc.id] = signedUrl;
        }
        setDocumentUrls(urls);
      }
    }).catch((err: unknown) => { if (active) setError(err instanceof Error ? err.message : "Unable to load student profile."); })
      .finally(() => { if (active) setProfileLoading(false); });
    return () => { active = false; };
  }, [schoolId, selectedId]);

  const visibleStudents = students;

  function startCreate() {
    setSelectedId(""); setProfile(null); setDraft({ ...emptyDraft }); setGuardians([{ ...emptyGuardian }]);
    setPhoto(null); setDocuments([]); setPhotoUrl(""); setDocumentUrls({}); setShowForm(true); setError(""); setNotice("");
  }
  function startEdit() {
    if (!profile) return;
    setDraft({ ...emptyDraft, ...profile.student } as StudentDraft);
    setGuardians(profile.guardians.length ? profile.guardians.map((g) => ({ ...g })) : [{ ...emptyGuardian }]);
    setPhoto(null); setDocuments([]); setShowForm(true);  setError(""); setNotice("");
  }
  function updateDraft(key: keyof StudentDraft, value: string) { setDraft((current) => ({ ...current, [key]: value })); }
  function updateGuardian(index: number, key: keyof StudentGuardian, value: string | boolean) {
    setGuardians((current) => current.map((g, i) => i === index ? { ...g, [key]: value } : g));
  }
  function onDocuments(event: ChangeEvent<HTMLInputElement>) { setDocuments(Array.from(event.target.files ?? [])); }

  async function uploadPhoto(studentId: string, file: File): Promise<string> {
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) throw new Error("Photo must be an image under 5 MB.");
    const path = schoolId + "/" + studentId + "/profile/" + crypto.randomUUID() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const { error: uploadError } = await supabase.storage.from("student-files").upload(path, file, { upsert: true, contentType: file.type });
    if (uploadError) throw uploadError;
    return path;
  }
  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schoolId) return;
    if (selectedId ? !canUpdate : !canCreate) { setError("You do not have permission to save student details."); return; }
    const oversizedDocument = documents.find((file) => file.size > 10 * 1024 * 1024);
    if (oversizedDocument) { setError(oversizedDocument.name + " exceeds the 10 MB file limit."); return; }
    setSaving(true); setError(""); setNotice("");
    try {
      let id = selectedId || null;
      const previousPhotoPath = profile?.student.photo_path ?? null;
      const payload = { ...draft };
      if (!canViewSensitiveProfile) {
        delete payload.emergency_contact_name;
        delete payload.emergency_contact_phone;
        delete payload.notes;
      }
      const saveGuardians = guardians.filter((guardian) => guardian.full_name.trim()).map((guardian) => {
        const safeGuardian = { ...guardian };
        if (!canViewSensitiveProfile) delete safeGuardian.occupation;
        return safeGuardian;
      });
      let newPhotoPath: string | null = null;
      if (photo) {
        if (!id) id = crypto.randomUUID();
        newPhotoPath = await uploadPhoto(id, photo);
        payload.photo_path = newPhotoPath;
      }
      try {
        id = await saveSchoolStudent(schoolId, id, payload, saveGuardians);
        // Keep the persisted record identity so a document-upload retry updates this student instead of creating a duplicate.
        setSelectedId(id);
        setPhoto(null);
      } catch (saveError) {
        if (newPhotoPath) {
          const { error: cleanupError } = await supabase.storage.from("student-files").remove([newPhotoPath]);
          if (cleanupError) console.warn("Uncommitted student photo cleanup failed:", cleanupError.message);
        }
        throw saveError;
      }
      if (newPhotoPath && previousPhotoPath && previousPhotoPath !== newPhotoPath) {
        const { error: cleanupError } = await supabase.storage.from("student-files").remove([previousPhotoPath]);
        if (cleanupError) console.warn("Previous student photo cleanup failed:", cleanupError.message);
      }
      for (const file of documents) {
        const path = schoolId + "/" + id + "/documents/" + crypto.randomUUID() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const { error: uploadError } = await supabase.storage.from("student-files").upload(path, file, { upsert: false, contentType: file.type || "application/octet-stream" });
        if (uploadError) throw uploadError;
        await registerStudentDocument(schoolId, id, "General document", file, path);
      }
      setSelectedId(id); setShowForm(false); setPhoto(null); setDocuments([]);
      setNotice("Student profile saved successfully.");
      await loadStudents();
      navigate("/app/students/" + id);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save student profile."); }
    finally { setSaving(false); }
  }

  async function handleDeleteDocument(documentId: string) {
    if (!selectedId || !canUpdate || !profile) return;
    if (!window.confirm("Delete this student document permanently?")) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const document = profile.documents.find((item) => item.id === documentId);
      if (!document) throw new Error("Student document not found.");
      await deleteSchoolStudentDocument(schoolId, selectedId, documentId);
      setProfile((current) => current ? {
        ...current,
        documents: current.documents.filter((document) => document.id !== documentId),
      } : current);
      setDocumentUrls((current) => {
        const next = { ...current };
        delete next[documentId];
        return next;
      });
      setNotice("Student document deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete student document.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDocumentUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (!selectedId || !canUpdate || !files.length) return;
    setSaving(true); setError("");
    try {
      for (const file of files) {
        if (file.size > 10 * 1024 * 1024) throw new Error(file.name + " exceeds the 10 MB file limit.");
        const path = schoolId + "/" + selectedId + "/documents/" + crypto.randomUUID() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const { error: uploadError } = await supabase.storage.from("student-files").upload(path, file, { contentType: file.type || "application/octet-stream" });
        if (uploadError) throw uploadError;
        await registerStudentDocument(schoolId, selectedId, "General document", file, path);
      }
      const refreshed = await getSchoolStudentProfile(schoolId, selectedId);
      const signedByPath = await createStudentSignedUrlMap(refreshed.documents.map((doc) => doc.storage_path));
      const urls: Record<string, string> = {};
      for (const doc of refreshed.documents) {
        const signedUrl = signedByPath.get(doc.storage_path);
        if (signedUrl) urls[doc.id] = signedUrl;
      }
      setDocumentUrls(urls);
      setProfile(refreshed); setNotice("Documents uploaded successfully.");
    } catch (err) { setError(err instanceof Error ? err.message : "Document upload failed."); }
    finally { setSaving(false); event.target.value = ""; }
  }

  if (loading) return <div className="p-8 text-sm text-muted-foreground">Loading student workspace...</div>;

  return (
    <main className={embedded ? "space-y-5" : "min-h-screen bg-muted/30"}>
      {!embedded && <header className="flex items-center justify-between border-b bg-background px-5 py-4">
        <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-primary text-primary-foreground"><GraduationCap className="size-5" /></span><div><p className="text-xs text-muted-foreground">EduNex / {selectedSchool?.school_name ?? "School workspace"}</p><h1 className="font-semibold">Student Management</h1></div></div>
        <Link to="/app" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><ArrowLeft className="size-4" />Dashboard</Link>
      </header>}
      <section className={embedded ? "space-y-5" : "mx-auto max-w-7xl space-y-5 p-4 sm:p-6"}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">People / Student records</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Students</h2><p className="mt-1 text-sm text-muted-foreground">Admission, personal information, guardians and documents.</p></div>
          {!routeStudentId && canCreate && <button onClick={startCreate} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90"><Plus className="size-4" />New admission</button>}
        </div>
        {error && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</div>}
        {notice && <div role="status" className="rounded-md border border-emerald-600/20 bg-emerald-600/5 px-4 py-3 text-sm text-emerald-700">{notice}</div>}

        {showForm && <FormSurface open={showForm} onOpenChange={setShowForm} size="wide"><form onSubmit={handleSave} className="space-y-5 rounded-xl border bg-card p-4 sm:p-6">
          <div className="flex items-center justify-between"><div><h3 className="font-semibold">{selectedId ? "Edit student profile" : "New student admission"}</h3><p className="text-xs text-muted-foreground">Complete the relevant information and save.</p></div><button type="button" onClick={() => { setShowForm(false); }} className="rounded-md p-2 hover:bg-muted" aria-label="Close form"><X className="size-4" /></button></div>
          <div><h4 className="mb-3 flex items-center gap-2 text-sm font-semibold"><UserRound className="size-4" />Personal information</h4><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([["student_code","Student ID *"],["first_name","First name *"],["last_name","Last name"],["date_of_birth","Date of birth"],["gender","Gender"],["admission_date","Admission date"],["blood_group","Blood group"],["status","Status"]] as const).map(([key,title]) => <label key={key}><span className={labelClass}>{title}</span>{key === "gender" ? <select required={false} value={draft[key]} onChange={(e) => updateDraft(key,e.target.value)} className={fieldClass}><option value="">Select</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select> : key === "status" ? <select value={draft.status} onChange={(e) => updateDraft("status",e.target.value)} className={fieldClass}><option value="active">Active</option><option value="inactive">Inactive</option><option value="transferred">Transferred</option><option value="graduated">Graduated</option></select> : key === "date_of_birth" || key === "admission_date" ? <input type="date" value={draft[key]} onChange={(e) => updateDraft(key,e.target.value)} className={fieldClass} /> : <input required={key === "first_name"} placeholder={key === "student_code" ? "Auto-generated with school prefix when blank" : undefined} value={draft[key]} onChange={(e) => updateDraft(key,e.target.value)} className={fieldClass} />}</label>)}
            <label><span className={labelClass}>Profile photo</span><input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} className="block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2" /><span className="mt-1 block text-[11px] text-muted-foreground">JPG, PNG or WebP · max 5 MB</span></label>
          </div></div>
          <div><h4 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Phone className="size-4" />Contact & address</h4><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([["phone","Student phone"],["email","Student email"]] as const).map(([key,title]) => <label key={key}><span className={labelClass}>{title}</span><input value={draft[key]} onChange={(e) => updateDraft(key,e.target.value)} className={fieldClass} /></label>)}
            {canViewSensitiveProfile && ([["emergency_contact_name","Emergency contact name"],["emergency_contact_phone","Emergency contact phone"]] as const).map(([key,title]) => <label key={key}><span className={labelClass}>{title}</span><input value={draft[key]} onChange={(e) => updateDraft(key,e.target.value)} className={fieldClass} /></label>)}
            <label className="sm:col-span-2"><span className={labelClass}>Present address</span><textarea rows={2} value={draft.present_address} onChange={(e) => updateDraft("present_address",e.target.value)} className={fieldClass} /></label>
            <label className="sm:col-span-2"><span className={labelClass}>Permanent address</span><textarea rows={2} value={draft.permanent_address} onChange={(e) => updateDraft("permanent_address",e.target.value)} className={fieldClass} /></label>
          </div></div>
          <div><div className="mb-3 flex items-center justify-between"><h4 className="flex items-center gap-2 text-sm font-semibold"><Users className="size-4" />Parents & guardians</h4><button type="button" onClick={() => setGuardians((items) => [...items,{ ...emptyGuardian, is_primary:false }])} className="text-xs font-medium text-primary">+ Add guardian</button></div><div className="space-y-3">
            {guardians.map((guardian,index) => <div key={index} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-3">
              <label><span className={labelClass}>Guardian name</span><input value={guardian.full_name} onChange={(e) => updateGuardian(index,"full_name",e.target.value)} className={fieldClass} /></label>
              <label><span className={labelClass}>Relationship</span><select value={guardian.relationship ?? ""} onChange={(e) => updateGuardian(index,"relationship",e.target.value)} className={fieldClass}><option>Father</option><option>Mother</option><option>Guardian</option><option>Other</option></select></label>
              <label><span className={labelClass}>Phone</span><input value={guardian.phone ?? ""} onChange={(e) => updateGuardian(index,"phone",e.target.value)} className={fieldClass} /></label>
              <label><span className={labelClass}>Email</span><input type="email" value={guardian.email ?? ""} onChange={(e) => updateGuardian(index,"email",e.target.value)} className={fieldClass} /></label>
              {canViewSensitiveProfile && <label><span className={labelClass}>Occupation</span><input value={guardian.occupation ?? ""} onChange={(e) => updateGuardian(index,"occupation",e.target.value)} className={fieldClass} /></label>}
              <div className="flex items-end justify-between"><label className="flex items-center gap-2 pb-2 text-xs"><input type="checkbox" checked={!!guardian.is_primary} onChange={(e) => updateGuardian(index,"is_primary",e.target.checked)} />Primary guardian</label>{guardians.length > 1 && <button type="button" onClick={() => setGuardians((items) => items.filter((_,i) => i !== index))} className="pb-2 text-xs text-destructive">Remove</button>}</div>
            </div>)}
          </div></div>
          <div><h4 className="mb-3 flex items-center gap-2 text-sm font-semibold"><BookOpen className="size-4" />Previous education & notes</h4><div className="grid gap-3 sm:grid-cols-2"><label><span className={labelClass}>Previous school</span><input value={draft.previous_school} onChange={(e) => updateDraft("previous_school",e.target.value)} className={fieldClass} /></label><label><span className={labelClass}>Documents (PDF/images)</span><input type="file" multiple accept="image/png,image/jpeg,image/webp,application/pdf" onChange={onDocuments} className="block w-full text-xs file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2" /></label>{canViewSensitiveProfile && <label className="sm:col-span-2"><span className={labelClass}>Internal notes</span><textarea rows={2} value={draft.notes} onChange={(e) => updateDraft("notes",e.target.value)} className={fieldClass} /></label>}</div></div>
          <div className="flex flex-wrap gap-2 border-t pt-4"><button disabled={saving} className="rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving ? "Saving..." : "Save student profile"}</button><button type="button" onClick={() => setShowForm(false)} className="rounded-md border px-4 py-2.5 text-sm">Cancel</button></div>
        </form></FormSurface>}

        {!routeStudentId ?           <section className="overflow-hidden rounded-xl border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="font-semibold">Student directory</h3><p className="text-xs text-muted-foreground">{students.length} students on this page · Page {page + 1}</p></div><div className="relative w-full sm:w-64"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input aria-label="Search students by name, ID, or guardian" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Search name, ID, guardian..." className="w-full rounded-md border bg-background py-2 pl-9 pr-3 text-sm" /></div></div>
            {!canView ? <p className="p-6 text-sm text-muted-foreground">You do not have permission to view student records.</p> : visibleStudents.length === 0 ? <div className="p-10 text-center"><GraduationCap className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 text-sm font-medium">No students found</p><p className="mt-1 text-xs text-muted-foreground">Add a student to get started.</p></div> :
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="bg-muted/40 text-xs text-muted-foreground">
                      <tr className="border-b text-left">
                        <th scope="col" className="px-4 py-3 font-medium">Student</th>
                        <th scope="col" className="px-4 py-3 font-medium">Student ID</th>
                        <th scope="col" className="px-4 py-3 font-medium">Class / Section</th>
                        <th scope="col" className="px-4 py-3 font-medium">Guardian</th>
                        <th scope="col" className="px-4 py-3 font-medium">Contact</th>
                        <th scope="col" className="px-4 py-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {visibleStudents.map((student) => (
                        <tr key={student.id} className={"transition-colors hover:bg-muted/40 " + (selectedId === student.id ? "bg-muted/50" : "")}>
                          <td className="px-4 py-3">
                            <button onClick={() => { navigate("/app/students/" + student.id); setShowForm(false); setError(""); setNotice(""); }} className="flex min-w-0 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 rounded-md">
                              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{student.first_name.slice(0,1)}{student.last_name?.slice(0,1) ?? ""}</span>
                              <span className="min-w-0"><span className="block truncate font-medium text-foreground">{student.first_name} {student.last_name ?? ""}</span><span className="block text-xs text-muted-foreground">Student record</span></span>
                            </button>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{student.student_code}</td>
                          <td className="px-4 py-3">{student.class_name ? student.class_name + (student.section_name ? " / " + student.section_name : "") : <span className="text-muted-foreground">Not assigned</span>}</td>
                          <td className="px-4 py-3">{student.guardian_name ?? <span className="text-muted-foreground">—</span>}</td>
                          <td className="px-4 py-3 text-muted-foreground">{student.phone ?? student.guardian_phone ?? "—"}</td>
                          <td className="px-4 py-3"><span className="inline-flex rounded-full border px-2 py-1 text-[11px] capitalize text-foreground">{student.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="divide-y md:hidden">
                  {visibleStudents.map((student) => (
                    <button key={student.id} onClick={() => { navigate("/app/students/" + student.id); setShowForm(false); setError(""); setNotice(""); }} className={"flex w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/40 " + (selectedId === student.id ? "bg-muted/50" : "")}>
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">{student.first_name.slice(0,1)}{student.last_name?.slice(0,1) ?? ""}</span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2"><span className="truncate text-sm font-medium">{student.first_name} {student.last_name ?? ""}</span><span className="rounded-full border px-2 py-0.5 text-[10px] capitalize">{student.status}</span></span>
                        <span className="mt-1 block text-xs text-muted-foreground">{student.student_code} · {student.class_name ? student.class_name + (student.section_name ? " / " + student.section_name : "") : "Class not assigned"}</span>
                        <span className="mt-1 block truncate text-xs text-muted-foreground">{student.guardian_name ?? "No guardian"} · {student.phone ?? student.guardian_phone ?? "No contact"}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </>}
            {visibleStudents.length > 0 && <div className="flex items-center justify-between border-t p-4">
              <span className="text-xs text-muted-foreground">Page {page + 1} · {students.length} records</span>
              <div className="flex gap-2">
                <button type="button" disabled={page === 0 || directoryLoading} onClick={() => setPage((current) => Math.max(0, current - 1))} className="rounded-md border px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
                <button type="button" disabled={!hasMore || directoryLoading} onClick={() => setPage((current) => current + 1)} className="rounded-md border px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-50">Next</button>
              </div>
            </div>}
          </section>
        : <div className="space-y-4">
            <Link to="/app/students" className="inline-flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-sm transition hover:bg-muted"><ArrowLeft className="size-4" />Back to students</Link>
            <section className="overflow-hidden rounded-xl border bg-card">
            {profileLoading || !profile || profile.student.id !== routeStudentId ? <div className="p-8 text-sm text-muted-foreground">Loading student profile...</div>
            : <div>
              <div className="border-b p-5"><div className="flex items-start gap-3"><div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted text-lg font-semibold">{photoUrl ? <img src={photoUrl} alt="Student" className="size-full object-cover" /> : profile.student.first_name.slice(0,1)}</div><div className="min-w-0 flex-1"><h3 className="text-lg font-semibold">{profile.student.first_name} {profile.student.last_name ?? ""}</h3><p className="text-xs text-muted-foreground">{profile.student.student_code} · {profile.student.status}</p><p className="mt-1 text-xs text-muted-foreground">{profile.student.class_name ?? "Class not assigned"}{profile.student.section_name ? " / " + profile.student.section_name : ""}</p></div>{canUpdate && <button onClick={startEdit} className="inline-flex items-center gap-1 rounded-md border px-2.5 py-2 text-xs hover:bg-muted"><Pencil className="size-3.5" />Edit</button>}</div></div>
              <div className="space-y-5 p-5">
                <div><h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Personal & contact</h4><div className="grid gap-2 text-sm sm:grid-cols-2"><p><span className="text-muted-foreground">Date of birth:</span> {profile.student.date_of_birth ?? "—"}</p><p><span className="text-muted-foreground">Gender:</span> {profile.student.gender ?? "—"}</p><p className="flex items-center gap-2"><Phone className="size-3.5 text-muted-foreground" />{profile.student.phone ?? "—"}</p><p className="flex items-center gap-2"><Mail className="size-3.5 text-muted-foreground" />{profile.student.email ?? "—"}</p><p><span className="text-muted-foreground">Blood group:</span> {profile.student.blood_group ?? "—"}</p><p><span className="text-muted-foreground">Admission:</span> {profile.student.admission_date ?? "—"}</p></div></div>
                <div><h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><MapPin className="size-3.5" />Addresses</h4><p className="text-sm"><span className="text-muted-foreground">Present:</span> {profile.student.present_address ?? "—"}</p><p className="mt-1 text-sm"><span className="text-muted-foreground">Permanent:</span> {profile.student.permanent_address ?? "—"}</p></div>
                <div><h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Users className="size-3.5" />Parents & guardians</h4>{profile.guardians.length ? profile.guardians.map((g,i) => <div key={i} className="mb-2 rounded-md border p-3"><p className="text-sm font-medium">{g.full_name} {g.is_primary && <span className="text-[10px] text-primary">Primary</span>}</p><p className="text-xs text-muted-foreground">{g.relationship ?? "Guardian"} · {g.phone ?? "No phone"}</p><p className="text-xs text-muted-foreground">{g.email ?? ""}{g.occupation ? " · " + g.occupation : ""}</p></div>) : <p className="text-sm text-muted-foreground">No guardian details saved.</p>}</div>
                <div><h4 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><BookOpen className="size-3.5" />Academic history</h4>{profile.enrollments.length ? profile.enrollments.map((e) => <div key={e.id} className="flex justify-between border-b py-2 text-sm"><span>{e.class_name ?? "Class"}{e.section_name ? " / " + e.section_name : ""} · Roll {e.roll_number ?? "—"}</span><span className="text-xs capitalize text-muted-foreground">{e.status}</span></div>) : <p className="text-sm text-muted-foreground">No class/session enrollment has been linked yet.</p>}</div>
                <div><div className="mb-2 flex items-center justify-between"><h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><FileText className="size-3.5" />Documents</h4>{canUpdate && <label className="cursor-pointer text-xs font-medium text-primary"><Upload className="mr-1 inline size-3.5" />Upload<input type="file" multiple accept="image/png,image/jpeg,image/webp,application/pdf" onChange={handleDocumentUpload} className="hidden" /></label>}</div>{profile.documents.length ? profile.documents.map((doc) => <div key={doc.id} className="flex items-center gap-2 border-b py-2 text-sm"><FileText className="size-4 shrink-0 text-muted-foreground" /><a href={documentUrls[doc.id] ?? "#"} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:text-primary">{doc.file_name}</a><span className="shrink-0 text-[10px] text-muted-foreground">{new Date(doc.created_at).toLocaleDateString()}</span>{canUpdate && <button type="button" disabled={saving} onClick={() => void handleDeleteDocument(doc.id)} className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50" aria-label={"Delete " + doc.file_name}><Trash2 className="size-3.5" /></button>}</div>) : <p className="text-sm text-muted-foreground">No documents uploaded.</p>}</div>
                <div className="rounded-md bg-muted/50 p-3"><p className="text-xs font-medium">Emergency contact</p><p className="mt-1 text-sm">{profile.student.emergency_contact_name ?? "—"} · {profile.student.emergency_contact_phone ?? "—"}</p><p className="mt-2 text-xs text-muted-foreground">Previous school: {profile.student.previous_school ?? "—"}</p></div>
              </div>
            </div>}
          </section>
          </div>}
      </section>
    </main>
  );
}
