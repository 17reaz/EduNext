import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FormSurface } from "@/components/ui/form-surface";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { MailPlus, RefreshCw, ShieldCheck, XCircle, Users, Save } from "lucide-react";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { SCHOOL_PERMISSIONS } from "@/lib/rbac/permissions";
import {
  inviteSchoolStaff, listSchoolAccessMembers, listSchoolInvitations, listSchoolRoles,
  resendSchoolInvitation, revokeSchoolInvitation, setSchoolMemberRoles,
  type SchoolAccessMember, type SchoolInvitation, type SchoolRole,
} from "@/features/staff/staff-api";

export default function UsersPage({ schoolId }: { schoolId: string }) {
  const confirmDialog = useConfirmDialog();
  const access = useSchoolPermissions(schoolId);
  const canView = access.can("acl-system.users.view" as never) || access.can(SCHOOL_PERMISSIONS.staffInvite) || access.can(SCHOOL_PERMISSIONS.rolesAssign);
  const canInvite = access.can(SCHOOL_PERMISSIONS.staffInvite);
  const canAssign = access.can(SCHOOL_PERMISSIONS.rolesAssign);
  const [roles, setRoles] = useState<SchoolRole[]>([]);
  const [invites, setInvites] = useState<SchoolInvitation[]>([]);
  const [members, setMembers] = useState<SchoolAccessMember[]>([]);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [show, setShow] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [roleId, setRoleId] = useState("");

  const load = useCallback(async () => {
    if (!schoolId || access.loading) return;
    if (!canView) { setLoading(false); return; }
    setLoading(true);
    try {
      const [memberRows, invitationRows, roleRows] = await Promise.all([
        listSchoolAccessMembers(schoolId),
        listSchoolInvitations(schoolId),
        canInvite || canAssign ? listSchoolRoles(schoolId) : Promise.resolve([]),
      ]);
      setMembers(memberRows);
      setInvites(invitationRows);
      setRoles(roleRows);
      setRoleDrafts(Object.fromEntries(memberRows.map((member) => [
        member.membership_id,
        member.role_ids.filter((id) => roleRows.some((role) => role.role_id === id)),
      ])));
      setRoleId((current) => current && roleRows.some((role) => role.role_id === current) ? current : roleRows[0]?.role_id ?? "");
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load school access records.");
    } finally { setLoading(false); }
  }, [schoolId, access.loading, canView, canInvite, canAssign]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes school-scoped access data.
  useEffect(() => { void load(); }, [load]);

  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      await inviteSchoolStaff({ schoolId, email, fullName: name, employeeCode: code, roleId });
      setName(""); setEmail(""); setCode(""); setShow(false);
      setNotice("Invitation sent. Access activates after the invitee confirms their email.");
      await load();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Invitation failed.");
    } finally { setSaving(false); }
  }

  async function saveMemberRoles(member: SchoolAccessMember) {
    const selected = roleDrafts[member.membership_id] ?? [];
    if (!selected.length) { setError("Every active member must retain at least one role."); return; }
    setBusy(member.membership_id); setError(""); setNotice("");
    try {
      await setSchoolMemberRoles(schoolId, member.membership_id, selected);
      setNotice("Role assignments updated for " + member.full_name + ".");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to update member roles.");
    } finally { setBusy(""); }
  }

  async function resend(id: string) {
    setBusy(id); setError("");
    try { await resendSchoolInvitation(schoolId, id); setNotice("Invitation email resent."); }
    catch (actionError) { setError(actionError instanceof Error ? actionError.message : "Resend failed."); }
    finally { setBusy(""); }
  }

  async function revoke(id: string) {
    if (!(await confirmDialog({title:"Revoke invitation?",message:"The pending invitation will be revoked and the invitee will no longer be able to accept it.",confirmLabel:"Revoke invitation",destructive:true}))) return;
    setBusy(id); setError("");
    try { await revokeSchoolInvitation(id); setNotice("Invitation revoked."); await load(); }
    catch (actionError) { setError(actionError instanceof Error ? actionError.message : "Revoke failed."); }
    finally { setBusy(""); }
  }

  if (access.loading || loading) return <p className="p-8 text-sm text-muted-foreground">Loading school access...</p>;
  if (!canView) return <div className="rounded-lg border p-8 text-center"><ShieldCheck className="mx-auto size-8" /><h2 className="mt-3 font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">You do not have permission to view school users.</p></div>;

  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">Administration / ACL & System</p><h2 className="mt-1 text-2xl font-semibold">Users & invitations</h2><p className="mt-1 text-sm text-muted-foreground">Manage active memberships, multiple roles and secure invitations.</p></div><div className="flex gap-2"><button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><RefreshCw className="size-4" />Refresh</button>{canInvite && <button onClick={() => setShow((value) => !value)} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm text-primary-foreground"><MailPlus className="size-4" />Invite user</button>}</div></header>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    {show && canInvite && <FormSurface open={show} onOpenChange={setShow} size="default"><form onSubmit={(event) => void submit(event)} className="grid gap-4 rounded-lg border bg-card p-5 sm:grid-cols-2">
      <div className="sm:col-span-2"><h3 className="font-semibold">Invite a school member</h3><p className="mt-1 text-xs text-muted-foreground">The recipient creates their password through the secure email link.</p></div>
      <label className="space-y-1.5 text-sm">Full name *<input required value={name} onChange={(event) => setName(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5" /></label>
      <label className="space-y-1.5 text-sm">Email *<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5" /></label>
      <label className="space-y-1.5 text-sm">Employee ID *<input required value={code} onChange={(event) => setCode(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5" /></label>
      <label className="space-y-1.5 text-sm">Initial role *<select required value={roleId} onChange={(event) => setRoleId(event.target.value)} className="w-full rounded-md border bg-background px-3 py-2.5"><option value="">Select role</option>{roles.map((role) => <option key={role.role_id} value={role.role_id}>{role.role_name}</option>)}</select></label>
      <div className="flex gap-2 sm:col-span-2"><button disabled={saving || !roleId} className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-60">{saving ? "Sending..." : "Send invitation"}</button><button type="button" onClick={() => setShow(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button></div>
    </form></FormSurface>}

    <section className="overflow-hidden rounded-lg border bg-card">
      <div className="flex items-center justify-between border-b p-4"><div><h3 className="font-semibold">School memberships</h3><p className="mt-1 text-xs text-muted-foreground">Each member can hold multiple configurable roles. Role changes are audited.</p></div><span className="text-sm text-muted-foreground">{members.length} members</span></div>
      {members.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No memberships found.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Member</th><th className="px-4 py-3">Employee ID</th><th className="px-4 py-3">Current roles</th><th className="px-4 py-3">Membership</th>{canAssign && <th className="px-4 py-3">Update roles</th>}</tr></thead><tbody className="divide-y">{members.map((member) => {
        const protectedOwner = member.role_names.includes("Owner");
        const activeMember = member.membership_status === "active";
        return <tr key={member.membership_id}><td className="px-4 py-3"><p className="font-medium">{member.full_name || "Unnamed member"}</p><p className="text-xs text-muted-foreground">{member.email || "No email"}</p></td><td className="px-4 py-3">{member.employee_code || "—"}</td><td className="px-4 py-3"><div className="flex flex-wrap gap-1">{member.role_names.length ? member.role_names.map((role) => <span key={role} className="rounded-md border px-2 py-1 text-xs">{role}</span>) : "No role assigned"}</div></td><td className="px-4 py-3 capitalize">{member.membership_status}</td>{canAssign && <td className="px-4 py-3"><div className="flex items-center gap-2"><select multiple size={Math.min(Math.max(roles.length, 2), 4)} disabled={protectedOwner || !activeMember || busy === member.membership_id} value={roleDrafts[member.membership_id] ?? []} onChange={(event) => setRoleDrafts((current) => ({ ...current, [member.membership_id]: Array.from(event.target.selectedOptions, (option) => option.value) }))} className="min-w-40 rounded-md border bg-background px-2 py-1 text-xs">{roles.map((role) => <option key={role.role_id} value={role.role_id}>{role.role_name}</option>)}</select><button type="button" disabled={protectedOwner || !activeMember || busy === member.membership_id || !(roleDrafts[member.membership_id] ?? []).length} onClick={() => void saveMemberRoles(member)} className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-2 text-xs text-primary-foreground disabled:opacity-50"><Save className="size-3.5" />Save</button></div>{protectedOwner && <p className="mt-1 text-[11px] text-muted-foreground">Owner assignment is protected.</p>}{!activeMember && <p className="mt-1 text-[11px] text-muted-foreground">Only active memberships can be reassigned.</p>}</td>}</tr>;
      })}</tbody></table></div>}
    </section>

    <section className="overflow-hidden rounded-lg border bg-card"><div className="flex items-center justify-between border-b p-4"><div><h3 className="font-semibold">Invitations</h3><p className="mt-1 text-xs text-muted-foreground">Pending, accepted, expired and revoked requests.</p></div><span className="text-xs text-muted-foreground">{invites.length} invitations</span></div>{!invites.length ? <p className="p-8 text-center text-sm text-muted-foreground">No invitations yet.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Person</th><th className="px-4 py-3">Employee ID</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Expires</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{invites.map((invitation) => <tr key={invitation.id}><td className="px-4 py-3"><p className="font-medium">{invitation.full_name}</p><p className="text-xs text-muted-foreground">{invitation.email}</p></td><td className="px-4 py-3">{invitation.employee_code}</td><td className="px-4 py-3">{invitation.role_name}</td><td className="px-4 py-3 capitalize">{invitation.status}</td><td className="px-4 py-3">{new Date(invitation.expires_at).toLocaleDateString()}</td><td className="px-4 py-3"><div className="flex gap-1">{canInvite && invitation.status === "pending" && <><button disabled={busy === invitation.id} onClick={() => void resend(invitation.id)} title="Resend invitation" className="rounded-md border p-2"><RefreshCw className="size-3.5" /></button><button disabled={busy === invitation.id} onClick={() => void revoke(invitation.id)} title="Revoke invitation" className="rounded-md border p-2 text-destructive"><XCircle className="size-3.5" /></button></>}</div></td></tr>)}</tbody></table></div>}</section>
    <p className="text-xs text-muted-foreground"><Users className="mr-1 inline size-3.5" />Role assignments are school-scoped, multi-role and permission-subset validated by the database.</p>
  </div>;
}
