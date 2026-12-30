import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CreditCard, Printer, Plus, RefreshCw, Search, ShieldCheck, UserRound, X } from "lucide-react";
import { listSchoolStudents, type StudentRecord } from "@/features/students/student-api";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { SCHOOL_PERMISSIONS } from "@/lib/rbac/permissions";
import { supabase } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database.types";
import { localDateInputValue } from "@/lib/date-only";
import { FormSurface } from "@/components/ui/form-surface";

type CardType = "student_id" | "access";
type CardStatus = "active" | "suspended" | "lost" | "returned" | "expired" | "revoked";
type StudentCard = {
  id: string; school_id: string; student_id: string; template_id: string | null;
  card_type: CardType; card_number: string; qr_token: string; status: CardStatus;
  issued_at: string; expires_at: string | null; revoked_at: string | null; notes: string | null;
};
type CardTemplate = {
  id: string; school_id: string; name: string; card_type: CardType;
  layout: Json; is_default: boolean; is_active: boolean;
};
const cardLabels: Record<CardType, string> = { student_id: "Student ID", access: "Access card" };
const statusLabels: Record<CardStatus, string> = {
  active: "Active", suspended: "Suspended", lost: "Lost", returned: "Returned", expired: "Expired", revoked: "Revoked",
};
const statusStyles: Record<CardStatus, string> = {
  active: "border-emerald-600/30 bg-emerald-600/10 text-emerald-700",
  suspended: "border-amber-600/30 bg-amber-600/10 text-amber-700",
  lost: "border-destructive/30 bg-destructive/10 text-destructive",
  returned: "border-muted bg-muted text-muted-foreground",
  expired: "border-muted bg-muted text-muted-foreground",
  revoked: "border-muted bg-muted text-muted-foreground",
};
const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const labelClass = "mb-1 block text-xs font-medium text-muted-foreground";
const defaultLayout = { accent: "#243b53", heading: "STUDENT IDENTITY", subtitle: "Student identification card", showPhoto: true };
const effectiveCardStatus = (card: StudentCard): CardStatus => card.status === "active" && card.expires_at && card.expires_at < localDateInputValue() ? "expired" : card.status;

export default function StudentCardsPage({ schoolId }: { schoolId: string }) {
  const permissions = useSchoolPermissions(schoolId);
  const canViewCards = permissions.can(SCHOOL_PERMISSIONS.studentCardsView);
  const canViewStudents = permissions.can(SCHOOL_PERMISSIONS.studentsView);
  const canCreate = permissions.can(SCHOOL_PERMISSIONS.studentCardsCreate) || permissions.can(SCHOOL_PERMISSIONS.studentsCreate);
  const canUpdate = permissions.can(SCHOOL_PERMISSIONS.studentCardsUpdate) || permissions.can(SCHOOL_PERMISSIONS.studentsUpdate);
  const canManage = permissions.can(SCHOOL_PERMISSIONS.studentCardsManage);
  const canIssue = canCreate || canManage;
  const canChangeStatus = canUpdate || canManage;
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [cards, setCards] = useState<StudentCard[]>([]);
  const [templates, setTemplates] = useState<CardTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | CardType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | CardStatus>("all");
  const [showIssue, setShowIssue] = useState(false);
  const [showTemplate, setShowTemplate] = useState(false);
  const [studentId, setStudentId] = useState("");
  const [cardType, setCardType] = useState<CardType>("student_id");
  const [templateId, setTemplateId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [notes, setNotes] = useState("");
  const [templateName, setTemplateName] = useState("Standard student card");
  const [templateCardType, setTemplateCardType] = useState<CardType>("student_id");
  const [templateHeading, setTemplateHeading] = useState("STUDENT IDENTITY");
  const [templateAccent, setTemplateAccent] = useState("#243b53");
  const [selectedForPrint, setSelectedForPrint] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!schoolId) return;
    if (!canViewCards || !canViewStudents) { setLoading(false); return; }
    setLoading(true);
    setError("");
    try {
      const [studentRows, cardResult, templateResult] = await Promise.all([
        listSchoolStudents(schoolId),
        supabase.schema("people").from("student_access_cards").select("*").eq("school_id", schoolId).order("issued_at", { ascending: false }),
        supabase.schema("people").from("student_card_templates").select("*").eq("school_id", schoolId).eq("is_active", true).order("name"),
      ]);
      if (cardResult.error) throw cardResult.error;
      if (templateResult.error) throw templateResult.error;
      setStudents(studentRows);
      setCards((cardResult.data ?? []) as StudentCard[]);
      setTemplates((templateResult.data ?? []) as CardTemplate[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load ID and access cards.");
    } finally {
      setLoading(false);
    }
  }, [schoolId, canViewCards, canViewStudents]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => { if (!cancelled) return load(); });
    return () => { cancelled = true; };
  }, [load]);

  const studentById = useMemo(() => new Map(students.map((student) => [student.id, student])), [students]);
  const filteredCards = useMemo(() => {
    const term = search.trim().toLowerCase();
    return cards.filter((card) => {
      const student = studentById.get(card.student_id);
      const matchesSearch = !term || [student?.student_code, student?.first_name, student?.last_name, card.card_number]
        .some((value) => value?.toLowerCase().includes(term));
      return matchesSearch && (typeFilter === "all" || card.card_type === typeFilter)
        && (statusFilter === "all" || effectiveCardStatus(card) === statusFilter);
    });
  }, [cards, studentById, search, typeFilter, statusFilter]);
  const activeCount = cards.filter((card) => effectiveCardStatus(card) === "active").length;
  const selectedCards = cards.filter((card) => selectedForPrint.includes(card.id));

  async function issueCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!studentId || !canIssue) return;
    setSaving(true); setError(""); setNotice("");
    const student = studentById.get(studentId);
    if (!student) { setError("Select a valid student."); setSaving(false); return; }
    const cardNumber = (cardType === "student_id" ? "ID-" : "AC-") + student.student_code.replace(/[^a-zA-Z0-9-]/g, "").toUpperCase() + "-" + Date.now().toString().slice(-6);
    try {
      const { error: insertError } = await supabase.schema("people").from("student_access_cards").insert({
        school_id: schoolId, student_id: studentId, template_id: templateId || null,
        card_type: cardType, card_number: cardNumber, expires_at: expiresAt || null, notes: notes.trim() || null,
      });
      if (insertError) throw insertError;
      setShowIssue(false); setStudentId(""); setTemplateId(""); setExpiresAt(""); setNotes("");
      setNotice("Card issued successfully."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to issue card. Check whether an active card already exists."); }
    finally { setSaving(false); }
  }

  async function saveTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canManage) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const { error: insertError } = await supabase.schema("people").from("student_card_templates").insert({
        school_id: schoolId, name: templateName.trim(), card_type: templateCardType,
        layout: { ...defaultLayout, heading: templateHeading.trim(), accent: templateAccent } as NonNullable<Json>,
      });
      if (insertError) throw insertError;
      setShowTemplate(false); setNotice("Card template saved."); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save card template."); }
    finally { setSaving(false); }
  }

  async function updateStatus(card: StudentCard, status: CardStatus) {
    if (!canChangeStatus) return;
    setSaving(true); setError(""); setNotice("");
    const { error: updateError } = await supabase.schema("people").from("student_access_cards")
      .update({ status, revoked_at: ["revoked", "returned"].includes(status) ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
      .eq("school_id", schoolId).eq("id", card.id);
    if (updateError) setError(updateError.message);
    else { setNotice("Card status updated."); await load(); }
    setSaving(false);
  }

  function printCards() {
    if (!selectedCards.length) return;
    window.print();
  }

  if (permissions.loading || loading) return <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">Loading student cards...</div>;
  if (!canViewCards || !canViewStudents) return <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">You need student records and ID/access card view permissions to open this workspace.</div>;

  return (
    <section className="space-y-5">
      <style>{`
        @media print {
          body * { visibility: hidden !important; }
          #student-card-print-area, #student-card-print-area * { visibility: visible !important; }
          #student-card-print-area { position: absolute; inset: 0; width: 100%; display: grid !important; grid-template-columns: repeat(2, 3.375in); gap: 0.2in; padding: 0.2in; }
          .student-print-card { break-inside: avoid; width: 3.375in; min-height: 2.125in; border: 1px solid #999; border-radius: 10px; padding: 12px; color: #111; }
        }
      `}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Students / Identity</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">ID & access cards</h2><p className="mt-1 text-sm text-muted-foreground">Issue, manage and print student identity and access cards.</p></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><RefreshCw className="size-4" />Refresh</button>
          {canManage && <button onClick={() => setShowTemplate(true)} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><CreditCard className="size-4" />Templates</button>}
          {canIssue && <button onClick={() => setShowIssue(true)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"><Plus className="size-4" />Issue card</button>}
        </div>
      </div>
      {error && <div role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</div>}
      {notice && <div role="status" className="rounded-md border border-emerald-600/20 bg-emerald-600/5 px-4 py-3 text-sm text-emerald-700">{notice}</div>}
      <div className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Total cards issued</p><p className="mt-2 text-2xl font-semibold tabular-nums">{cards.length}</p></article>
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Active cards</p><p className="mt-2 text-2xl font-semibold tabular-nums">{activeCount}</p></article>
        <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Students available</p><p className="mt-2 text-2xl font-semibold tabular-nums">{students.length}</p></article>
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
        <div className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input aria-label="Search student cards by student or card number" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search student or card number" className={fieldClass + " pl-9"} /></div>
        <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value as "all" | CardType)} className={fieldClass + " w-auto"}><option value="all">All card types</option><option value="student_id">Student ID</option><option value="access">Access card</option></select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as "all" | CardStatus)} className={fieldClass + " w-auto"}><option value="all">All statuses</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
        <button disabled={!selectedForPrint.length} onClick={printCards} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm disabled:opacity-50"><Printer className="size-4" />Print selected ({selectedForPrint.length})</button>
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3"><input aria-label="Select all visible cards" type="checkbox" checked={filteredCards.length > 0 && filteredCards.every((card) => selectedForPrint.includes(card.id))} onChange={(event) => setSelectedForPrint(event.target.checked ? filteredCards.map((card) => card.id) : [])} /></th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Card number</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Issued / expiry</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr></thead>
            <tbody className="divide-y">
              {filteredCards.map((card) => {
                const student = studentById.get(card.student_id);
                return <tr key={card.id} className="hover:bg-muted/30"><td className="px-4 py-3"><input aria-label={"Select " + card.card_number} type="checkbox" checked={selectedForPrint.includes(card.id)} onChange={(event) => setSelectedForPrint((current) => event.target.checked ? [...current, card.id] : current.filter((id) => id !== card.id))} /></td><td className="px-4 py-3"><p className="font-medium">{student ? [student.first_name, student.last_name].filter(Boolean).join(" ") : "Student unavailable"}</p><p className="text-xs text-muted-foreground">{student?.student_code ?? card.student_id}</p></td><td className="px-4 py-3 font-mono text-xs">{card.card_number}</td><td className="px-4 py-3">{cardLabels[card.card_type]}</td><td className="px-4 py-3 text-xs"><p>{new Date(card.issued_at).toLocaleDateString()}</p><p className="text-muted-foreground">{card.expires_at ? "Expires " + new Date(card.expires_at).toLocaleDateString() : "No expiry"}</p></td><td className="px-4 py-3"><span className={"inline-flex rounded-full border px-2 py-1 text-xs " + statusStyles[effectiveCardStatus(card)]}>{statusLabels[effectiveCardStatus(card)]}</span></td><td className="px-4 py-3 text-right">{canChangeStatus && effectiveCardStatus(card) === "active" && <select aria-label={"Change status for " + card.card_number} disabled={saving} defaultValue="" onChange={(event) => { if (event.target.value) void updateStatus(card, event.target.value as CardStatus); }} className="rounded-md border bg-background px-2 py-1.5 text-xs"><option value="" disabled>Change status</option><option value="suspended">Suspend</option><option value="lost">Mark lost</option><option value="returned">Mark returned</option><option value="revoked">Revoke</option></select>}</td></tr>;
              })}
              {!filteredCards.length && <tr><td colSpan={7} className="px-4 py-12 text-center text-sm text-muted-foreground"><ShieldCheck className="mx-auto mb-2 size-6" />No cards found. Issue a card to get started.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {showIssue && <FormSurface open={showIssue} onOpenChange={setShowIssue} ariaLabel="Issue student card"><form onSubmit={issueCard} className="w-full max-w-lg space-y-4 rounded-xl border bg-card p-5 shadow-xl"><div className="flex items-center justify-between"><div><h3 className="font-semibold">Issue student card</h3><p className="text-xs text-muted-foreground">An active card of the same type cannot be duplicated.</p></div><button type="button" onClick={() => setShowIssue(false)} aria-label="Close"><X className="size-4" /></button></div><label><span className={labelClass}>Student</span><select required value={studentId} onChange={(event) => setStudentId(event.target.value)} className={fieldClass}><option value="">Select student</option>{students.map((student) => <option key={student.id} value={student.id}>{student.student_code} · {[student.first_name, student.last_name].filter(Boolean).join(" ")}</option>)}</select></label><label><span className={labelClass}>Card type</span><select value={cardType} onChange={(event) => setCardType(event.target.value as CardType)} className={fieldClass}><option value="student_id">Student ID</option><option value="access">Access card</option></select></label><label><span className={labelClass}>Card template</span><select value={templateId} onChange={(event) => setTemplateId(event.target.value)} className={fieldClass}><option value="">Default layout</option>{templates.filter((template) => template.card_type === cardType).map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}</select></label><label><span className={labelClass}>Expiry date (optional)</span><input type="date" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className={fieldClass} /></label><label><span className={labelClass}>Notes (optional)</span><textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} className={fieldClass} /></label><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowIssue(false)} className="rounded-md border px-3 py-2 text-sm">Cancel</button><button disabled={saving || !studentId} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving ? "Issuing..." : "Issue card"}</button></div></form></FormSurface>}
      {showTemplate && <FormSurface open={showTemplate} onOpenChange={setShowTemplate} ariaLabel="Card templates"><form onSubmit={saveTemplate} className="w-full max-w-lg space-y-4 rounded-xl border bg-card p-5 shadow-xl"><div className="flex items-center justify-between"><div><h3 className="font-semibold">Card templates</h3><p className="text-xs text-muted-foreground">Create a reusable school card layout.</p></div><button type="button" onClick={() => setShowTemplate(false)} aria-label="Close"><X className="size-4" /></button></div><label><span className={labelClass}>Template name</span><input required value={templateName} onChange={(event) => setTemplateName(event.target.value)} className={fieldClass} /></label><label><span className={labelClass}>Card type</span><select value={templateCardType} onChange={(event) => setTemplateCardType(event.target.value as CardType)} className={fieldClass}><option value="student_id">Student ID</option><option value="access">Access card</option></select></label><label><span className={labelClass}>Card heading</span><input value={templateHeading} onChange={(event) => setTemplateHeading(event.target.value)} className={fieldClass} /></label><label><span className={labelClass}>Accent color</span><input type="color" value={templateAccent} onChange={(event) => setTemplateAccent(event.target.value)} className="h-10 w-20 rounded border bg-background p-1" /></label><div className="flex justify-end gap-2"><button type="button" onClick={() => setShowTemplate(false)} className="rounded-md border px-3 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">{saving ? "Saving..." : "Save template"}</button></div></form></FormSurface>}
      <div id="student-card-print-area" className="hidden">
        {selectedCards.map((card) => {
          const student = studentById.get(card.student_id);
          const template = templates.find((item) => item.id === card.template_id);
          const layout = (template?.layout && typeof template.layout === "object" && !Array.isArray(template.layout) ? template.layout : {}) as Record<string, unknown>;
          const accent = typeof layout.accent === "string" ? layout.accent : defaultLayout.accent;
          const heading = typeof layout.heading === "string" ? layout.heading : defaultLayout.heading;
          return <article key={card.id} className="student-print-card rounded-xl border bg-white p-3 text-slate-900"><div className="mb-3 rounded-md px-3 py-2 text-white" style={{ backgroundColor: accent }}><p className="text-[9px] tracking-widest">{heading}</p><p className="text-sm font-semibold">{cardLabels[card.card_type]}</p></div><div className="flex items-center gap-3"><div className="grid size-14 shrink-0 place-items-center rounded-md bg-slate-100"><UserRound className="size-7 text-slate-500" /></div><div className="min-w-0"><p className="truncate text-sm font-bold">{student ? [student.first_name, student.last_name].filter(Boolean).join(" ") : "Student"}</p><p className="text-[10px]">ID: {student?.student_code ?? "—"}</p><p className="text-[10px]">{[student?.class_name, student?.section_name].filter(Boolean).join(" · ")}</p></div></div><div className="mt-3 flex justify-between border-t pt-2 text-[9px]"><span>{card.card_number}</span><span>{card.expires_at ? "Valid to " + card.expires_at : "No expiry"}</span></div><p className="mt-1 break-all text-[8px] text-slate-500">Access reference: {card.qr_token}</p></article>;
        })}
      </div>
    </section>
  );
}
