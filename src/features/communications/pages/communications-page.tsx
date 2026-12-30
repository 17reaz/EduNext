/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase custom-schema tables are queried through the runtime schema client. */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowDownToLine, Mail, MessageSquare, RefreshCw, Send, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";

type Contact = { name: string; email?: string; phone?: string };
type Row = Record<string, any> & { id: string };
type Props = { schoolId: string; pageSlug: string };
const db = () => (supabase as any).schema("communications");
const emptyTemplate = { name: "", code: "", channel: "email", subject: "", body: "", status: "active" };
const emptyAudience = { name: "", description: "", recipientsText: "" };
const emptyCampaign = { name: "", channel: "email", audience_group_id: "", subject: "", body: "", scheduled_at: "" };
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString() : "—";
const csvCell = (value: unknown) => '"' + String(value ?? "").replaceAll('"', '""') + '"';

export default function CommunicationsPage({ schoolId, pageSlug }: Props) {
  const confirmDialog = useConfirmDialog();
  const access = useSchoolPermissions(schoolId);
  const [templates, setTemplates] = useState<Row[]>([]);
  const [audiences, setAudiences] = useState<Row[]>([]);
  const [campaigns, setCampaigns] = useState<Row[]>([]);
  const [deliveries, setDeliveries] = useState<Row[]>([]);
  const [newsletters, setNewsletters] = useState<Row[]>([]);
  const [settings, setSettings] = useState({ sender_name: "", reply_to_email: "", daily_sms_limit: 100, parent_notifications: true, newsletter_approval: true });
  const [templateDraft, setTemplateDraft] = useState(emptyTemplate);
  const [audienceDraft, setAudienceDraft] = useState(emptyAudience);
  const [campaignDraft, setCampaignDraft] = useState(emptyCampaign);
  const [newsletterDraft, setNewsletterDraft] = useState({ title: "", subject: "", body: "", publish_at: "" });
  const [messageDraft, setMessageDraft] = useState({ channel: "email", recipient: "", subject: "", body: "" });
  const [editingId, setEditingId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const directEmailKey = useRef<{ fingerprint: string; key: string } | null>(null);

  const permissionKey = useMemo(() => {
    const keys: Record<string, string> = {
      "new-message": "communications.messages.create", messages: "communications.messages.view",
      templates: "communications.templates.view", "audience-groups": "communications.audiences.view",
      campaigns: "communications.campaigns.view", "delivery-logs": "communications.delivery_logs.view",
      newsletters: "communications.newsletters.view", reports: "communications.delivery_logs.view",
      settings: "communications.settings.view",
    };
    return keys[pageSlug] ?? "communications.messages.view";
  }, [pageSlug]);
  const canView = access.can(permissionKey as never);
  const canCreate = access.can("communications.templates.create" as never);
  const canUpdate = access.can(permissionKey.replace(/\.view$/, ".update") as never);
  const canDelete = access.can(permissionKey.replace(/\.view$/, ".delete") as never);
  const canEmail = access.can("communications.email.send" as never);
  const canSms = access.can("communications.sms.send" as never);

  const load = useCallback(async () => {
    if (!schoolId || access.loading || !canView) { setLoading(false); return; }
    setLoading(true); setError("");
    const jobs = [
      db().from("message_templates").select("*").eq("school_id", schoolId).order("updated_at", { ascending: false }).limit(300),
      db().from("audience_groups").select("*").eq("school_id", schoolId).order("name").limit(300),
      db().from("campaigns").select("*").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(300),
      db().from("campaign_deliveries").select("*").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(500),
      db().from("newsletters").select("*").eq("school_id", schoolId).order("created_at", { ascending: false }).limit(300),
      db().from("school_settings").select("settings").eq("school_id", schoolId).maybeSingle(),
    ];
    const [t, a, c, d, n, s] = await Promise.all(jobs);
    const failure = [t,a,c,d,n,s].find((result) => result.error);
    if (failure) setError(failure.error.message);
    setTemplates(t.data ?? []); setAudiences(a.data ?? []); setCampaigns(c.data ?? []);
    setDeliveries(d.data ?? []); setNewsletters(n.data ?? []);
    if (s.data?.settings) setSettings((current) => ({ ...current, ...s.data.settings }));
    setLoading(false);
  }, [schoolId, access.loading, canView]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes the page with Supabase asynchronously.
  useEffect(() => { void load(); }, [load]);

  const filtered = (rows: Row[]) => {
    const term = search.trim().toLowerCase();
    return term ? rows.filter((row) => JSON.stringify(row).toLowerCase().includes(term)) : rows;
  };
  const stats = useMemo(() => ({
    total: deliveries.length,
    accepted: deliveries.filter((row) => row.status === "sent").length,
    failed: deliveries.filter((row) => row.status === "failed").length,
    pending: deliveries.filter((row) => ["queued", "processing"].includes(row.status)).length,
  }), [deliveries]);

  async function saveRow(table: string, payload: Record<string, unknown>, id = "") {
    setSaving(true); setError(""); setNotice("");
    const query = id
      ? db().from(table).update(payload).eq("school_id", schoolId).eq("id", id)
      : db().from(table).insert({ ...payload, school_id: schoolId });
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) { setError(saveError.message); return false; }
    setNotice(id ? "Changes saved." : "Record created."); setEditingId(""); await load(); return true;
  }

  async function removeRow(table: string, id: string) {
    if (!canDelete || !(await confirmDialog({title:"Delete record?",message:"This record will be permanently deleted.",confirmLabel:"Delete",destructive:true}))) return;
    const { error: deleteError } = await db().from(table).delete().eq("school_id", schoolId).eq("id", id);
    if (deleteError) setError(deleteError.message); else { setNotice("Record deleted."); await load(); }
  }

  function startTemplateEdit(row: Row) {
    setEditingId(row.id);
    setTemplateDraft({ name: row.name, code: row.code, channel: row.channel, subject: row.subject ?? "", body: row.body, status: row.status });
  }

  async function submitTemplate(event: FormEvent) {
    event.preventDefault();
    if (!templateDraft.name.trim() || !templateDraft.code.trim() || !templateDraft.body.trim()) { setError("Template name, code and body are required."); return; }
    const saved = await saveRow("message_templates", { ...templateDraft, name: templateDraft.name.trim(), code: templateDraft.code.trim().toUpperCase() }, editingId);
    if (saved) setTemplateDraft(emptyTemplate);
  }

  async function submitAudience(event: FormEvent) {
    event.preventDefault();
    const recipients: Contact[] = audienceDraft.recipientsText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
      const [name, contact] = line.includes(",") ? line.split(",", 2).map((part) => part.trim()) : ["", line];
      return contact.includes("@") ? { name, email: contact.toLowerCase() } : { name, phone: contact.replace(/[\s-]/g, "") };
    });
    if (!audienceDraft.name.trim() || !recipients.length) { setError("Enter a group name and at least one email or phone contact."); return; }
    const invalid = recipients.find((person) => !person.email && !/^01[3-9]\d{8}$/.test(person.phone ?? ""));
    if (invalid) { setError("Every contact must be a valid email or Bangladesh mobile number. Use one contact per line: Name, email/phone."); return; }
    const ok = await saveRow("audience_groups", { name: audienceDraft.name.trim(), description: audienceDraft.description.trim() || null, recipients, is_active: true });
    if (ok) setAudienceDraft(emptyAudience);
  }

  async function deliver(channel: string, recipient: string, subject: string, body: string, idempotencyKey?: string) {
    if (channel === "email") {
      if (!canEmail) throw new Error("Your school role does not have permission to send email.");
      const { data, error: invokeError } = await supabase.functions.invoke("send-email", {
        body: { school_id: schoolId, to: recipient, subject, text: body, idempotency_key: idempotencyKey ?? crypto.randomUUID() },
      });
      if (invokeError) throw new Error(invokeError.message);
      if (!data?.success) throw new Error(data?.error ?? "Email provider rejected the request.");
      return String(data.id ?? "");
    }
    if (!canSms) throw new Error("Your school role does not have permission to send SMS.");
    const { data, error: invokeError } = await supabase.functions.invoke("send-sms", { body: { school_id: schoolId, to: recipient, msg: body } });
    if (invokeError) throw new Error(invokeError.message);
    if (!data?.success) throw new Error(data?.error ?? "SMS provider rejected the request.");
    return String(data.log_id ?? "");
  }

  async function submitMessage(event: FormEvent) {
    event.preventDefault(); setSending("message"); setError(""); setNotice("");
    const recipient = messageDraft.recipient.trim();
    if (messageDraft.channel === "email" ? !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient) : !/^01[3-9]\d{8}$/.test(recipient.replace(/[\s-]/g, ""))) {
      setError("Enter a valid recipient address or Bangladesh mobile number."); setSending(""); return;
    }
    if (!messageDraft.body.trim() || (messageDraft.channel === "email" && !messageDraft.subject.trim())) { setError("Subject and message are required."); setSending(""); return; }
    try {
      const { data: log, error: reserveError } = await db().from("campaign_deliveries").insert({
        school_id: schoolId, channel: messageDraft.channel, recipient, recipient_name: null,
        subject: messageDraft.subject || null, status: "processing",
      }).select("id").single();
      if (reserveError || !log) throw new Error(reserveError?.message ?? "Could not reserve the message log.");
      try {
        const fingerprint = JSON.stringify({ schoolId, recipient, subject: messageDraft.subject, body: messageDraft.body });
        if (messageDraft.channel === "email" && directEmailKey.current?.fingerprint !== fingerprint) directEmailKey.current = { fingerprint, key: crypto.randomUUID() };
        const providerId = await deliver(messageDraft.channel, recipient, messageDraft.subject, messageDraft.body, messageDraft.channel === "email" ? directEmailKey.current?.key : "msg-" + log.id);
        const { error: finalizeError } = await db().from("campaign_deliveries").update({ status: "sent", provider_message_id: providerId || null }).eq("school_id", schoolId).eq("id", log.id);
        if (finalizeError) throw new Error("Provider accepted the message but its log needs administrator reconciliation.");
      } catch (deliveryError) {
        await db().from("campaign_deliveries").update({ status: messageDraft.channel === "sms" && String(deliveryError).toLowerCase().includes("uncertain") ? "review" : "failed", error_message: deliveryError instanceof Error ? deliveryError.message.slice(0, 500) : "Delivery failed" }).eq("school_id", schoolId).eq("id", log.id);
        throw deliveryError;
      }
      setNotice("Message accepted by the delivery provider."); directEmailKey.current = null; setMessageDraft({ channel: "email", recipient: "", subject: "", body: "" }); await load();
    } catch (sendError) { setError(sendError instanceof Error ? sendError.message : "Message could not be sent."); }
    finally { setSending(""); }
  }

  async function submitCampaign(event: FormEvent) {
    event.preventDefault();
    if (!campaignDraft.name.trim() || !campaignDraft.audience_group_id || !campaignDraft.body.trim()) { setError("Campaign name, audience and message are required."); return; }
    if (campaignDraft.channel === "email" && !campaignDraft.subject.trim()) { setError("Email campaigns require a subject."); return; }
    await saveRow("campaigns", { ...campaignDraft, subject: campaignDraft.subject || null, scheduled_at: campaignDraft.scheduled_at ? new Date(campaignDraft.scheduled_at).toISOString() : null, status: campaignDraft.scheduled_at ? "scheduled" : "draft" });
    setCampaignDraft(emptyCampaign);
  }

  async function sendCampaign(campaign: Row) {
    const audience = audiences.find((row) => row.id === campaign.audience_group_id);
    if (!audience || !Array.isArray(audience.recipients)) { setError("Campaign audience is missing or invalid."); return; }
    if (campaign.channel === "email" && !canEmail || campaign.channel === "sms" && !canSms) { setError("Your role cannot send through this channel."); return; }
    const eligible = (audience.recipients as Contact[]).filter((person) => campaign.channel === "email" ? person.email : person.phone);
    if (!eligible.length) { setError("The selected audience has no contacts for this channel."); return; }
    if (eligible.length > 100) { setError("A campaign is limited to 100 recipients per run. Split the audience into smaller groups."); return; }
    setSending(campaign.id); setError(""); setNotice("");
    const { data: locked, error: lockError } = await db().from("campaigns").update({ status: "sending", started_at: new Date().toISOString() })
      .eq("school_id", schoolId).eq("id", campaign.id).in("status", ["draft", "scheduled", "failed"]).select("id").maybeSingle();
    if (lockError || !locked) { setError(lockError?.message ?? "This campaign has already started or is not ready to send."); setSending(""); return; }
    let sent = 0; let failed = 0; let skipped = 0;
    for (const person of eligible) {
      const recipient = campaign.channel === "email" ? person.email! : person.phone!;
      const { data: log, error: reserveError } = await db().from("campaign_deliveries").insert({
        school_id: schoolId, campaign_id: campaign.id, channel: campaign.channel, recipient,
        recipient_name: person.name || null, subject: campaign.subject ?? null, status: "processing",
      }).select("id").single();
      if (reserveError || !log) {
        // Existing recipient rows are deliberately not retried: a previous provider response may have been uncertain.
        skipped++;
        continue;
      }
      try {
        const providerId = await deliver(campaign.channel, recipient, campaign.subject ?? "", campaign.body, "cmp-" + log.id);
        const { error: finalizeError } = await db().from("campaign_deliveries").update({ status: "sent", provider_message_id: providerId || null }).eq("school_id", schoolId).eq("id", log.id);
        if (finalizeError) throw new Error("Provider accepted the message but the delivery log needs reconciliation.");
        sent++;
      } catch (sendError) {
        const uncertain = campaign.channel === "sms" && String(sendError).toLowerCase().includes("uncertain");
        await db().from("campaign_deliveries").update({
          status: uncertain ? "review" : "failed",
          error_message: sendError instanceof Error ? sendError.message.slice(0, 500) : "Delivery failed",
        }).eq("school_id", schoolId).eq("id", log.id);
        failed++;
      }
    }
    await db().from("campaigns").update({ status: failed ? (sent ? "partially_sent" : "failed") : "sent", completed_at: new Date().toISOString() }).eq("school_id", schoolId).eq("id", campaign.id);
    setNotice("Campaign finished: " + sent + " accepted, " + failed + " failed, " + skipped + " skipped for duplicate/uncertain prior attempts. Provider acceptance is not the same as confirmed inbox delivery.");
    setSending(""); await load();
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const { error: settingsError } = await db().from("school_settings").upsert({ school_id: schoolId, settings }, { onConflict: "school_id" });
    setSaving(false);
    if (settingsError) setError(settingsError.message); else setNotice("Communications settings saved.");
  }

  function exportDeliveries() {
    const rows = filtered(deliveries);
    const headers = ["created_at","channel","recipient","recipient_name","subject","status","error_message","provider_message_id"];
    const csv = [headers.join(","), ...rows.map((row) => headers.map((key) => csvCell(row[key])).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "communications-delivery-logs.csv"; anchor.click(); URL.revokeObjectURL(url);
  }

  if (access.loading || loading) return <div className="space-y-3"><div className="h-8 w-56 animate-pulse rounded bg-muted" /><div className="h-40 animate-pulse rounded-lg bg-muted" /><div className="h-56 animate-pulse rounded-lg bg-muted" /></div>;
  if (!canView && pageSlug !== "new-message") return <section className="rounded-lg border bg-card p-8 text-center"><h2 className="font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">Your school role does not grant access to this Communications page.</p></section>;
  const title: Record<string,string> = { "new-message":"New message", messages:"Messages", templates:"Templates", "audience-groups":"Audience groups", campaigns:"Campaigns", "delivery-logs":"Delivery logs", reports:"Delivery analytics", newsletters:"Newsletters", settings:"Communications settings" };
  const heading = title[pageSlug] ?? "Communications";
  const rows = pageSlug === "templates" ? filtered(templates) : pageSlug === "audience-groups" ? filtered(audiences) : pageSlug === "campaigns" ? filtered(campaigns) : pageSlug === "newsletters" ? filtered(newsletters) : filtered(deliveries);
  return <div className="space-y-6">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-medium text-muted-foreground">Communications / {heading}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{heading}</h2><p className="mt-1 text-sm text-muted-foreground">School-scoped messaging, audience management and delivery operations.</p></div><button type="button" onClick={() => void load()} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"><RefreshCw className="size-4" />Refresh</button></header>
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    {["delivery-logs","reports"].includes(pageSlug) && <div className="grid gap-3 sm:grid-cols-4">{[["Attempts",stats.total],["Provider accepted",stats.accepted],["Failed",stats.failed],["Pending",stats.pending]].map(([label,value])=><article key={String(label)} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p></article>)}</div>}
    {pageSlug === "new-message" && <form onSubmit={(event)=>void submitMessage(event)} className="max-w-3xl space-y-4 rounded-lg border bg-card p-5">
      <label className="block space-y-1.5 text-sm font-medium">Channel<select value={messageDraft.channel} onChange={(e)=>setMessageDraft({...messageDraft,channel:e.target.value})} className="h-10 w-full rounded-md border bg-background px-3"><option value="email" disabled={!canEmail}>Email</option><option value="sms" disabled={!canSms}>SMS</option></select></label>
      <label className="block space-y-1.5 text-sm font-medium">{messageDraft.channel === "email" ? "Recipient email" : "Bangladesh mobile number"}<input required value={messageDraft.recipient} onChange={(e)=>setMessageDraft({...messageDraft,recipient:e.target.value})} placeholder={messageDraft.channel === "email" ? "parent@example.com" : "01XXXXXXXXX"} className="h-10 w-full rounded-md border bg-background px-3 font-normal" /></label>
      {messageDraft.channel === "email" && <label className="block space-y-1.5 text-sm font-medium">Subject<input required maxLength={200} value={messageDraft.subject} onChange={(e)=>setMessageDraft({...messageDraft,subject:e.target.value})} className="h-10 w-full rounded-md border bg-background px-3 font-normal" /></label>}
      <label className="block space-y-1.5 text-sm font-medium">Message<textarea required maxLength={10000} rows={7} value={messageDraft.body} onChange={(e)=>setMessageDraft({...messageDraft,body:e.target.value})} className="w-full rounded-md border bg-background px-3 py-2 font-normal" /></label>
      <button disabled={Boolean(sending)||!messageDraft.body.trim()} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"><Send className="size-4" />{sending ? "Sending..." : "Send message"}</button>
    </form>}
    {pageSlug === "templates" && <div className="grid gap-4 xl:grid-cols-[1fr_360px]"><section className="space-y-2">{rows.map((row)=><article key={row.id} className="flex items-start justify-between gap-3 rounded-lg border bg-card p-4"><div><h3 className="font-semibold">{row.name} <span className="ml-2 text-xs font-normal text-muted-foreground">{row.channel} · {row.status}</span></h3><p className="mt-1 text-sm text-muted-foreground">{row.code} · {row.subject || "No subject"}</p><p className="mt-2 line-clamp-2 text-xs text-muted-foreground">{row.body}</p></div><div className="flex gap-1">{canUpdate&&<button className="rounded border px-2 py-1 text-xs" onClick={()=>startTemplateEdit(row)}>Edit</button>}{canDelete&&<button className="rounded border p-2 text-destructive" onClick={()=>void removeRow("message_templates",row.id)} aria-label="Delete template"><Trash2 className="size-4"/></button>}</div></article>)}{!rows.length&&<p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No templates yet.</p>}</section>{(editingId ? canUpdate : canCreate) && <form onSubmit={(e)=>void submitTemplate(e)} className="space-y-3 rounded-lg border bg-card p-4"><h3 className="font-semibold">{editingId?"Edit template":"New template"}</h3><input required placeholder="Template name" value={templateDraft.name} onChange={(e)=>setTemplateDraft({...templateDraft,name:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/><input required placeholder="Unique code" value={templateDraft.code} onChange={(e)=>setTemplateDraft({...templateDraft,code:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/><select value={templateDraft.channel} onChange={(e)=>setTemplateDraft({...templateDraft,channel:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"><option value="email">Email</option><option value="sms">SMS</option><option value="internal">Internal</option></select>{templateDraft.channel==="email"&&<input placeholder="Subject" value={templateDraft.subject} onChange={(e)=>setTemplateDraft({...templateDraft,subject:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/>}<textarea required rows={6} placeholder="Use {{name}}, {{school_name}} placeholders" value={templateDraft.body} onChange={(e)=>setTemplateDraft({...templateDraft,body:e.target.value})} className="w-full rounded border bg-background p-3 text-sm"/><select value={templateDraft.status} onChange={(e)=>setTemplateDraft({...templateDraft,status:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select><button disabled={saving} className="h-10 w-full rounded bg-primary px-4 text-sm font-medium text-primary-foreground">{saving?"Saving...":"Save template"}</button></form>}</div>}
    {pageSlug === "audience-groups" && <div className="grid gap-4 xl:grid-cols-[1fr_360px]"><section className="space-y-2">{rows.map((row)=><article key={row.id} className="rounded-lg border bg-card p-4"><div className="flex justify-between gap-3"><div><h3 className="font-semibold">{row.name}</h3><p className="text-xs text-muted-foreground">{row.description||"No description"} · {(row.recipients as Contact[]).length} contacts</p></div>{canDelete&&<button onClick={()=>void removeRow("audience_groups",row.id)} className="rounded border p-2 text-destructive"><Trash2 className="size-4"/></button>}</div></article>)}{!rows.length&&<p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No audience groups yet.</p>}</section><form onSubmit={(e)=>void submitAudience(e)} className="space-y-3 rounded-lg border bg-card p-4"><h3 className="font-semibold">Create audience group</h3><input required placeholder="Group name" value={audienceDraft.name} onChange={(e)=>setAudienceDraft({...audienceDraft,name:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/><input placeholder="Description" value={audienceDraft.description} onChange={(e)=>setAudienceDraft({...audienceDraft,description:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/><textarea required rows={8} placeholder={"One contact per line: Name, email or phone\nParent, parent@example.com\nGuardian, 017XXXXXXXX"} value={audienceDraft.recipientsText} onChange={(e)=>setAudienceDraft({...audienceDraft,recipientsText:e.target.value})} className="w-full rounded border bg-background p-3 text-sm"/><p className="text-xs text-muted-foreground">Contact lists are private to this school. Maximum 100 recipients per campaign run.</p><button disabled={saving} className="h-10 w-full rounded bg-primary px-4 text-sm font-medium text-primary-foreground">Save audience group</button></form></div>}
    {pageSlug === "campaigns" && <div className="grid gap-4 xl:grid-cols-[1fr_360px]"><section className="space-y-2">{rows.map((row)=><article key={row.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4"><div><h3 className="font-semibold">{row.name}</h3><p className="mt-1 text-xs text-muted-foreground">{row.channel} · {row.status} · Scheduled {dateTime(row.scheduled_at)}</p><p className="mt-1 text-sm text-muted-foreground">{row.subject||row.body}</p></div>{["draft","scheduled","failed"].includes(row.status)&&<button disabled={Boolean(sending)} onClick={()=>void sendCampaign(row)} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50"><Send className="size-4"/>{sending===row.id?"Sending...":"Send now"}</button>}</article>)}{!rows.length&&<p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No campaigns created.</p>}</section><form onSubmit={(e)=>void submitCampaign(e)} className="space-y-3 rounded-lg border bg-card p-4"><h3 className="font-semibold">Create campaign</h3><input required placeholder="Campaign name" value={campaignDraft.name} onChange={(e)=>setCampaignDraft({...campaignDraft,name:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/><select value={campaignDraft.channel} onChange={(e)=>setCampaignDraft({...campaignDraft,channel:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"><option value="email">Email</option><option value="sms">SMS</option></select><select required value={campaignDraft.audience_group_id} onChange={(e)=>setCampaignDraft({...campaignDraft,audience_group_id:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"><option value="">Select audience group</option>{audiences.map((a)=><option key={a.id} value={a.id}>{a.name} ({(a.recipients as Contact[]).length})</option>)}</select>{campaignDraft.channel==="email"&&<input required placeholder="Email subject" value={campaignDraft.subject} onChange={(e)=>setCampaignDraft({...campaignDraft,subject:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/>}<textarea required rows={6} placeholder="Campaign message" value={campaignDraft.body} onChange={(e)=>setCampaignDraft({...campaignDraft,body:e.target.value})} className="w-full rounded border bg-background p-3 text-sm"/><label className="block space-y-1 text-xs text-muted-foreground">Schedule time (optional)<input type="datetime-local" value={campaignDraft.scheduled_at} onChange={(e)=>setCampaignDraft({...campaignDraft,scheduled_at:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm text-foreground"/></label><button disabled={saving} className="h-10 w-full rounded bg-primary px-4 text-sm font-medium text-primary-foreground">Save campaign</button><p className="text-xs text-muted-foreground">Scheduled campaigns are queued only. A scheduled worker/cron is not configured yet; use Send now to dispatch.</p></form></div>}
    {pageSlug === "newsletters" && <div className="grid gap-4 xl:grid-cols-[1fr_360px]"><section className="space-y-2">{rows.map((row)=><article key={row.id} className="rounded-lg border bg-card p-4"><h3 className="font-semibold">{row.title}</h3><p className="mt-1 text-xs text-muted-foreground">{row.status} · {dateTime(row.publish_at)}</p><p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{row.body}</p></article>)}{!rows.length&&<p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">No newsletters yet.</p>}</section><form onSubmit={(e)=>{e.preventDefault();void saveRow("newsletters",{...newsletterDraft,status:newsletterDraft.publish_at?"scheduled":"draft",publish_at:newsletterDraft.publish_at ? new Date(newsletterDraft.publish_at).toISOString() : null}).then((ok)=>{if(ok)setNewsletterDraft({title:"",subject:"",body:"",publish_at:""});});}} className="space-y-3 rounded-lg border bg-card p-4"><h3 className="font-semibold">Create newsletter</h3><input required placeholder="Newsletter title" value={newsletterDraft.title} onChange={(e)=>setNewsletterDraft({...newsletterDraft,title:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/><input placeholder="Email subject" value={newsletterDraft.subject} onChange={(e)=>setNewsletterDraft({...newsletterDraft,subject:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/><textarea required rows={8} placeholder="Newsletter content" value={newsletterDraft.body} onChange={(e)=>setNewsletterDraft({...newsletterDraft,body:e.target.value})} className="w-full rounded border bg-background p-3 text-sm"/><input type="datetime-local" value={newsletterDraft.publish_at} onChange={(e)=>setNewsletterDraft({...newsletterDraft,publish_at:e.target.value})} className="h-10 w-full rounded border bg-background px-3 text-sm"/><button disabled={saving} className="h-10 w-full rounded bg-primary px-4 text-sm font-medium text-primary-foreground">Save newsletter</button></form></div>}
    {pageSlug === "settings" && <form onSubmit={(e)=>void saveSettings(e)} className="max-w-2xl space-y-4 rounded-lg border bg-card p-5"><label className="block space-y-1 text-sm font-medium">Sender name<input value={settings.sender_name} onChange={(e)=>setSettings({...settings,sender_name:e.target.value})} className="h-10 w-full rounded border bg-background px-3 font-normal"/></label><label className="block space-y-1 text-sm font-medium">Reply-to email<input type="email" value={settings.reply_to_email} onChange={(e)=>setSettings({...settings,reply_to_email:e.target.value})} className="h-10 w-full rounded border bg-background px-3 font-normal"/></label><label className="block space-y-1 text-sm font-medium">Daily SMS planning limit<input type="number" min="1" max="10000" value={settings.daily_sms_limit} onChange={(e)=>setSettings({...settings,daily_sms_limit:Number(e.target.value)})} className="h-10 w-full rounded border bg-background px-3 font-normal"/></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.parent_notifications} onChange={(e)=>setSettings({...settings,parent_notifications:e.target.checked})}/>Enable parent notifications</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={settings.newsletter_approval} onChange={(e)=>setSettings({...settings,newsletter_approval:e.target.checked})}/>Require newsletter approval</label><button disabled={saving} className="h-10 rounded bg-primary px-4 text-sm font-medium text-primary-foreground">Save settings</button></form>}
    {["messages","delivery-logs","reports"].includes(pageSlug) && <section className="overflow-hidden rounded-lg border bg-card"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="font-semibold">{pageSlug==="messages"?"Message activity":"Delivery history"}</h3><p className="mt-1 text-xs text-muted-foreground">Provider acceptance and failures recorded for this school.</p></div><div className="flex gap-2"><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search recipient or subject" className="h-9 w-48 rounded border bg-background px-3 text-xs"/><button onClick={exportDeliveries} className="inline-flex h-9 items-center gap-2 rounded border px-3 text-xs"><ArrowDownToLine className="size-3.5"/>CSV</button></div></div><div className="divide-y">{rows.map((row)=><article key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="text-sm font-medium">{row.subject||"SMS message"} · {row.recipient_name||row.recipient}</p><p className="mt-1 text-xs text-muted-foreground">{row.channel} · {dateTime(row.created_at)} {row.error_message?"· "+row.error_message:""}</p></div><span className="rounded-full border px-2.5 py-1 text-xs">{row.status}</span></article>)}{!rows.length&&<p className="p-8 text-center text-sm text-muted-foreground">No message activity yet.</p>}</div></section>}
    <footer className="flex items-center gap-2 text-xs text-muted-foreground"><Mail className="size-3.5"/> Email · <MessageSquare className="size-3.5"/> SMS · Provider acceptance is not confirmed recipient delivery.</footer>
  </div>;
}
