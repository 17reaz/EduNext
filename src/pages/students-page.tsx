import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, GraduationCap, Plus, School } from "lucide-react";
import { getMySchools, type SchoolMembership } from "@/features/schools/school-api";
import { createSchoolStudent, listSchoolStudents, type StudentRecord } from "@/features/students/student-api";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { SCHOOL_PERMISSIONS } from "@/lib/rbac/permissions";

export default function StudentsPage({ schoolId: workspaceSchoolId, embedded = false }: { schoolId?: string; embedded?: boolean }) {
  const navigate = useNavigate();
  const [schools, setSchools] = useState<SchoolMembership[]>([]);
  const [schoolId, setSchoolId] = useState(workspaceSchoolId ?? "");
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [studentCode, setStudentCode] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [admissionDate, setAdmissionDate] = useState("");

  const selectedSchool = schools.find((school) => school.school_id === schoolId);
  const access = useSchoolPermissions(schoolId);
  const canView = access.can(SCHOOL_PERMISSIONS.studentsView);
  const canCreate = access.can(SCHOOL_PERMISSIONS.studentsCreate);

  const loadStudents = useCallback(async (id: string) => {
    if (!id) return;
    const rows = await listSchoolStudents(id);
    setStudents(rows);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadSchools() {
      try {
        if (workspaceSchoolId) {
          setSchoolId(workspaceSchoolId);
          setLoading(false);
          return;
        }
        const memberships = await getMySchools();
        if (!active) return;
        setSchools(memberships);
        if (memberships.length === 0) {
          navigate("/app/onboarding", { replace: true });
          return;
        }
        setSchoolId(memberships[0].school_id);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load schools.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadSchools();
    return () => { active = false; };
  }, [navigate, workspaceSchoolId]);

  useEffect(() => {
    if (!schoolId || access.loading || access.error || !canView) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- never retain rows from a previous school scope.
      setStudents([]);
      return;
    }

    let active = true;
    setError("");
    listSchoolStudents(schoolId)
      .then((rows) => { if (active) setStudents(rows); })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load students.");
      });

    return () => { active = false; };
  }, [schoolId, access.loading, access.error, canView]);

  function changeSchool(id: string) {
    setSchoolId(id);
    setStudents([]);
    setError("");
    setNotice("");
    setShowForm(false);
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!schoolId || !canCreate) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await createSchoolStudent({ schoolId, studentCode, firstName, lastName, dateOfBirth, gender, admissionDate });
      setStudentCode("");
      setFirstName("");
      setLastName("");
      setDateOfBirth("");
      setGender("");
      setAdmissionDate("");
      setShowForm(false);
      setNotice("Student added successfully.");
      await loadStudents(schoolId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to add student.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="grid min-h-screen place-items-center text-sm text-muted-foreground">Loading students...</main>;

  return (
    <main className={embedded ? "space-y-5" : "min-h-screen bg-muted/30"}>
      {!embedded && <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-md bg-primary text-primary-foreground"><School className="size-5" /></span>
          <div><p className="text-xs text-muted-foreground">EduNex · School workspace</p><h1 className="font-semibold">Student Management</h1></div>
        </div>
        <div className="flex items-center gap-2">
          {schools.length > 1 && <select aria-label="School" value={schoolId} onChange={(e) => changeSchool(e.target.value)} className="max-w-48 rounded-md border bg-background px-3 py-2 text-sm">{schools.map((school) => <option key={school.school_id} value={school.school_id}>{school.school_name}</option>)}</select>}
          <Link to="/app" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><ArrowLeft className="size-4" />Dashboard</Link>
        </div>
      </header>}

      <section className={embedded ? "space-y-5" : "mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8"}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-sm text-muted-foreground">{selectedSchool?.school_name}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Students</h2><p className="mt-1 text-sm text-muted-foreground">Maintain student profiles and admission details.</p></div>
          {canCreate && <button onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"><Plus className="size-4" />Add student</button>}
        </div>

        {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="rounded-md border border-emerald-600/20 bg-emerald-600/5 p-3 text-sm text-emerald-700">{notice}</p>}
        {access.error && <p role="alert" className="rounded-md border border-destructive/30 p-3 text-sm text-destructive">Permission check failed: {access.error}</p>}
        {!access.loading && !access.error && schoolId && !canView && <p className="rounded-md border bg-card p-5 text-sm text-muted-foreground">You do not have permission to view student records. Contact your school administrator.</p>}

        {showForm && canCreate && <form onSubmit={handleCreate} className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-2">
          <h3 className="font-semibold sm:col-span-2">New student admission</h3>
          <label className="space-y-1.5 text-sm font-medium">Student ID *<input required maxLength={40} value={studentCode} onChange={(e) => setStudentCode(e.target.value)} placeholder="e.g. STU-001" className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">First name *<input required maxLength={100} value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Student first name" className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">Last name<input maxLength={100} value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Student last name" className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">Date of birth<input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">Gender<select value={gender} onChange={(e) => setGender(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal"><option value="">Select gender</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select></label>
          <label className="space-y-1.5 text-sm font-medium">Admission date<input type="date" value={admissionDate} onChange={(e) => setAdmissionDate(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <div className="flex items-center gap-2 sm:col-span-2"><button disabled={saving} type="submit" className="rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving ? "Saving..." : "Save student"}</button><button type="button" onClick={() => setShowForm(false)} className="rounded-md border px-4 py-2.5 text-sm">Cancel</button></div>
        </form>}

        {canView && <div className="overflow-hidden rounded-lg border bg-card">
          <div className="flex items-center justify-between border-b px-5 py-4"><div className="flex items-center gap-2"><GraduationCap className="size-4 text-muted-foreground" /><h3 className="font-semibold">Student directory</h3></div><span className="text-sm text-muted-foreground">{students.length} students</span></div>
          {students.length === 0 ? <div className="p-10 text-center"><GraduationCap className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 text-sm font-medium">No students yet</p><p className="mt-1 text-xs text-muted-foreground">{canCreate ? "Add your first student to get started." : "Student records will appear here when added by an administrator."}</p></div> :
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Student ID</th><th className="px-5 py-3 font-medium">Name</th><th className="px-5 py-3 font-medium">Date of birth</th><th className="px-5 py-3 font-medium">Gender</th><th className="px-5 py-3 font-medium">Admission date</th><th className="px-5 py-3 font-medium">Status</th></tr></thead><tbody className="divide-y">{students.map((student) => <tr key={student.id}><td className="px-5 py-3 font-medium">{student.student_code}</td><td className="px-5 py-3">{[student.first_name, student.last_name].filter(Boolean).join(" ")}</td><td className="px-5 py-3 text-muted-foreground">{student.date_of_birth || "—"}</td><td className="px-5 py-3 capitalize text-muted-foreground">{student.gender || "—"}</td><td className="px-5 py-3 text-muted-foreground">{student.admission_date || "—"}</td><td className="px-5 py-3"><span className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize">{student.status}</span></td></tr>)}</tbody></table></div>}
        </div>}
      </section>
    </main>
  );
}
