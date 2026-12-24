import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FormSurface } from "@/components/ui/form-surface";
import { Link } from "react-router-dom";
import { ArrowLeft, MailPlus, Plus, School, Users } from "lucide-react";
import { getMySchools } from "@/features/schools/school-api";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { SCHOOL_PERMISSIONS } from "@/lib/rbac/permissions";
import { createSchoolStaff, inviteSchoolStaff, listSchoolStaff, type StaffMember } from "@/features/staff/staff-api";
import type { SchoolMembership } from "@/features/schools/school-api";

export default function StaffPage({ schoolId: workspaceSchoolId, embedded = false }: { schoolId?: string; embedded?: boolean }) {
  const [schools, setSchools] = useState<SchoolMembership[]>([]);
  const [schoolId, setSchoolId] = useState(workspaceSchoolId ?? "");
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [employeeCode, setEmployeeCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");
  const [joiningDate, setJoiningDate] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteEmployeeCode, setInviteEmployeeCode] = useState("");
  const [inviteRole, setInviteRole] = useState<"Admin" | "Staff">("Staff");

  const selectedSchool = schools.find((school) => school.school_id === schoolId);
  const access = useSchoolPermissions(schoolId);
  const canCreate = access.can(SCHOOL_PERMISSIONS.staffCreate);
  const canInvite = access.can(SCHOOL_PERMISSIONS.staffInvite);
  const canAssignRoles = access.can(SCHOOL_PERMISSIONS.rolesAssign);

  const loadStaff = useCallback(async (id: string) => {
    if (!id) return;
    setStaff(await listSchoolStaff(id));
  }, [workspaceSchoolId]);

  useEffect(() => {
    let active = true;
    async function load() {
      if (workspaceSchoolId) {
        setSchoolId(workspaceSchoolId);
        setLoading(false);
        return;
      }
      let memberships: SchoolMembership[];
      try {
        memberships = await getMySchools();
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Unable to load schools.");
        if (active) setLoading(false);
        return;
      }
      if (!active) return;
      setSchools(memberships);
      const firstId = memberships[0]?.school_id ?? "";
      setSchoolId(firstId);
      if (firstId) {
        try {
          const rows = await listSchoolStaff(firstId);
          if (active) setStaff(rows);
        } catch (err) {
          if (active) setError(err instanceof Error ? err.message : "Unable to load staff.");
        }
      }
      if (active) setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!schoolId) return;
    let active = true;
    listSchoolStaff(schoolId)
      .then((rows) => { if (active) setStaff(rows); })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load staff.");
      });
    return () => { active = false; };
  }, [schoolId]);

  async function changeSchool(id: string) {
    setSchoolId(id);
    setError("");
    setNotice("");
    try {
      await loadStaff(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load staff.");
    }
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await createSchoolStaff({
        schoolId,
        employeeCode,
        fullName,
        designation,
        phone,
        joiningDate,
      });
      setEmployeeCode("");
      setFullName("");
      setDesignation("");
      setPhone("");
      setJoiningDate("");
      setShowForm(false);
      setNotice("Staff record created.");
      await loadStaff(schoolId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create staff record.");
    } finally {
      setSaving(false);
    }
  }

  async function handleInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviting(true);
    setError("");
    setNotice("");
    try {
      await inviteSchoolStaff({ schoolId, email: inviteEmail, fullName: inviteName, employeeCode: inviteEmployeeCode, roleName: inviteRole });
      setInviteEmail("");
      setInviteName("");
      setInviteEmployeeCode("");
      setInviteRole("Staff");
      setShowInviteForm(false);
      setNotice("Invitation sent. The invited user will join this school with the Staff role.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to invite staff member.");
    } finally {
      setInviting(false);
    }
  }

  if (loading) return <main className="grid min-h-screen place-items-center text-sm text-muted-foreground">Loading staff...</main>;

  return (
    <main className={embedded ? "space-y-5" : "min-h-screen bg-muted/30"}>
      {!embedded && <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-md bg-primary text-primary-foreground"><School className="size-5" /></span>
          <div><p className="text-xs text-muted-foreground">EduNex · School workspace</p><h1 className="font-semibold">Teachers & Staff</h1></div>
        </div>
        <div className="flex items-center gap-2">
          {schools.length > 1 && <select aria-label="School" value={schoolId} onChange={(e) => void changeSchool(e.target.value)} className="max-w-48 rounded-md border bg-background px-3 py-2 text-sm">{schools.map((s) => <option key={s.school_id} value={s.school_id}>{s.school_name}</option>)}</select>}
          <Link to="/app" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><ArrowLeft className="size-4" />Dashboard</Link>
        </div>
      </header>}

      <section className={embedded ? "space-y-5" : "mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8"}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-sm text-muted-foreground">{selectedSchool?.school_name}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Staff directory</h2><p className="mt-1 text-sm text-muted-foreground">Manage teachers and employees in this school.</p></div>
          <div className="flex flex-wrap gap-2">
            {canInvite && <button onClick={() => setShowInviteForm((value) => !value)} className="inline-flex items-center gap-2 rounded-md border bg-background px-4 py-2.5 text-sm font-medium hover:bg-muted"><MailPlus className="size-4" />Invite staff login</button>}
            {canCreate && <button onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground"><Plus className="size-4" />Add staff record</button>}
          </div>
        </div>

        {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
        {notice && <p role="status" className="rounded-md border border-emerald-600/20 bg-emerald-600/5 p-3 text-sm text-emerald-700">{notice}</p>}
        {access.error && <p role="alert" className="rounded-md border border-destructive/30 p-3 text-sm text-destructive">Permission check failed: {access.error}</p>}

        {showInviteForm && canInvite && <FormSurface open={showInviteForm} onOpenChange={setShowInviteForm} size="default"><form onSubmit={handleInvite} className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-2">
          <div className="sm:col-span-2"><h3 className="font-semibold">Invite a staff member</h3><p className="mt-1 text-xs text-muted-foreground">An email invitation will be sent. The new account receives the selected workspace role in this school.</p></div>
          <label className="space-y-1.5 text-sm font-medium">Full name *<input required maxLength={150} value={inviteName} onChange={(e) => setInviteName(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" placeholder="Staff full name" /></label>
          <label className="space-y-1.5 text-sm font-medium">Email address *<input required type="email" maxLength={254} value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" placeholder="staff@example.com" /></label>
          <label className="space-y-1.5 text-sm font-medium">Employee ID *<input required maxLength={40} value={inviteEmployeeCode} onChange={(e) => setInviteEmployeeCode(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" placeholder="e.g. EMP-002" /></label>
          {canAssignRoles && <label className="space-y-1.5 text-sm font-medium">Workspace role<select value={inviteRole} onChange={(e) => setInviteRole(e.target.value as "Admin" | "Staff")} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal"><option value="Staff">Staff</option><option value="Admin">Admin</option></select></label>}
          <div className="flex gap-2 sm:col-span-2"><button disabled={inviting} type="submit" className="rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{inviting ? "Sending..." : "Send invitation"}</button><button type="button" onClick={() => setShowInviteForm(false)} className="rounded-md border px-4 py-2.5 text-sm">Cancel</button></div>
        </form></FormSurface>}

        {showForm && canCreate && <FormSurface open={showForm} onOpenChange={setShowForm} size="default"><form onSubmit={handleCreate} className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-2">
          <h3 className="font-semibold sm:col-span-2">New staff record</h3>
          <label className="space-y-1.5 text-sm font-medium">Employee ID *<input required maxLength={40} value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} placeholder="e.g. EMP-001" className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">Full name *<input required maxLength={150} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Staff full name" className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">Designation<input maxLength={100} value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Mathematics Teacher" className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">Phone<input type="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+880..." className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <label className="space-y-1.5 text-sm font-medium">Joining date<input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5 font-normal" /></label>
          <div className="flex items-center gap-2 sm:col-span-2"><button disabled={saving} type="submit" className="rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving ? "Saving..." : "Save staff record"}</button><button type="button" onClick={() => setShowForm(false)} className="rounded-md border px-4 py-2.5 text-sm">Cancel</button></div>
        </form></FormSurface>}

        <div className="overflow-hidden rounded-lg border bg-card">
          <div className="flex items-center justify-between border-b px-5 py-4"><div className="flex items-center gap-2"><Users className="size-4 text-muted-foreground" /><h3 className="font-semibold">All staff</h3></div><span className="text-sm text-muted-foreground">{staff.length} members</span></div>
          {staff.length === 0 ? <div className="p-10 text-center"><Users className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 text-sm font-medium">No staff records yet</p><p className="mt-1 text-xs text-muted-foreground">{canCreate ? "Add your first teacher or employee to get started." : "Staff records will appear here when added by an administrator."}</p></div> :
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Employee ID</th><th className="px-5 py-3 font-medium">Name</th><th className="px-5 py-3 font-medium">Designation</th><th className="px-5 py-3 font-medium">Phone</th><th className="px-5 py-3 font-medium">Joining date</th><th className="px-5 py-3 font-medium">Status</th></tr></thead><tbody className="divide-y">{staff.map((member) => <tr key={member.id}><td className="px-5 py-3 font-medium">{member.employee_code}</td><td className="px-5 py-3">{member.full_name}</td><td className="px-5 py-3 text-muted-foreground">{member.designation || "—"}</td><td className="px-5 py-3 text-muted-foreground">{member.phone || "—"}</td><td className="px-5 py-3 text-muted-foreground">{member.joining_date || "—"}</td><td className="px-5 py-3"><span className="rounded-full bg-muted px-2.5 py-1 text-xs capitalize">{member.status || "active"}</span></td></tr>)}</tbody></table></div>}
        </div>
      </section>
    </main>
  );
}
