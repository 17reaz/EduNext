import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { FormSurface } from "@/components/ui/form-surface";
import { createTicket, getTicket, listMessages, listTickets, sendReply, setTicketStatus, type Ticket, type TicketMessage, type TicketStatus } from "../api/support-api";
import { replySchema, ticketSchema } from "../schemas/support-schemas";
import { ErrorNote, Field, inputClass, ListState } from "../components/support-ui";
import { useSupportList } from "../components/use-support-list";

const statuses: TicketStatus[] = ["open", "in_progress", "waiting", "resolved", "closed"];
const label = (value: string) => value.replace("_", " ").replace(/^\w/, (c) => c.toUpperCase());
const blank = { subject: "", description: "", priority: "medium" as "low" | "medium" | "high" };
const message = (cause: unknown) => (cause instanceof Error ? cause.message : "Something went wrong.");

function Conversation({ schoolId, ticket, canManage, onChange }: { schoolId: string; ticket: Ticket; canManage: boolean; onChange: () => Promise<void> }) {
  const [messages, setMessages] = useState<TicketMessage[]>();
  const [currentUserId, setCurrentUserId] = useState("");
  const [replyAsRequester, setReplyAsRequester] = useState(false);
  const [hasOlder, setHasOlder] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (active) setCurrentUserId(data.user?.id ?? "");
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    listMessages(ticket.id, undefined, 50)
      .then((data) => { if (active) { setMessages(data.items); setHasOlder(data.hasMore); } })
      .catch((cause) => { if (active) setError(message(cause)); });
    return () => { active = false; };
  }, [ticket.id]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
      await onChange();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  async function loadOlder() {
    const oldest = messages?.[0];
    if (!oldest || loadingOlder) return;
    setLoadingOlder(true);
    setError("");
    try {
      const page = await listMessages(ticket.id, { id: oldest.id, created_at: oldest.created_at }, 50);
      setMessages((current) => {
        const byId = new Map([...(page.items ?? []), ...(current ?? [])].map((item) => [item.id, item]));
        return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
      });
      setHasOlder(page.hasMore);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setLoadingOlder(false);
    }
  }

  async function refreshConversationTail() {
    const page = await listMessages(ticket.id, undefined, 50);
    setMessages((current) => {
      const byId = new Map([...(current ?? []), ...page.items].map((item) => [item.id, item]));
      return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
    });
    setHasOlder((current) => current || page.hasMore);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = replySchema.safeParse(reply);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    setError("");
    void (async () => {
      try {
        await sendReply(schoolId, ticket.id, parsed.data, replyAsRequester);
        setReply("");
        await refreshConversationTail();
        await onChange();
      } catch (cause) {
        setError(message(cause));
      } finally {
        setBusy(false);
      }
    })();
  }

  return (
    <div className="space-y-4 p-5">
      <h3 className="text-lg font-semibold">{ticket.subject}</h3>
      <p className="text-xs text-muted-foreground">{ticket.requester_name ?? "School member"} · {label(ticket.priority)} priority · {label(ticket.status)}</p>
      <p className="whitespace-pre-wrap text-sm">{ticket.description}</p>
      {!messages && !error && <p role="status" className="text-sm text-muted-foreground">Loading replies…</p>}
      {hasOlder && <div className="flex justify-center"><Button variant="outline" disabled={loadingOlder || busy} onClick={() => void loadOlder()}>{loadingOlder ? "Loading older replies…" : "Load older replies"}</Button></div>}
      {messages?.map((item) => (
        <div key={item.id} className="rounded-md border p-3">
          <p className="text-xs text-muted-foreground">{item.is_staff ? "Support team" : "Requester"} · {new Date(item.created_at).toLocaleString()}</p>
          <p className="mt-1 whitespace-pre-wrap text-sm">{item.body}</p>
        </div>
      ))}
      <ErrorNote message={error} />
      {canManage ? (
        <Field label="Status">
          <select className={inputClass} disabled={busy} value={ticket.status} onChange={(e) => void run(() => setTicketStatus(schoolId, ticket.id, e.target.value as TicketStatus))}>
            {statuses.map((value) => <option key={value} value={value}>{label(value)}</option>)}
          </select>
        </Field>
      ) : (
        <Button variant="outline" disabled={busy} onClick={() => void run(() => setTicketStatus(schoolId, ticket.id, ticket.status === "closed" ? "open" : "closed"))}>
          {ticket.status === "closed" ? "Reopen ticket" : "Close ticket"}
        </Button>
      )}
      {canManage && currentUserId && currentUserId === ticket.requester_id && (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={replyAsRequester} onChange={(event) => setReplyAsRequester(event.target.checked)} />
          Reply as requester (reopen ticket instead of waiting for requester)
        </label>
      )}
      {ticket.status !== "closed" && (
        <form onSubmit={submit} className="space-y-2">
          <Field label="Reply"><textarea className={`${inputClass} min-h-24`} maxLength={5000} value={reply} onChange={(e) => setReply(e.target.value)} /></Field>
          <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send reply"}</Button>
        </form>
      )}
    </div>
  );
}

export default function SupportTicketsPage({ schoolId, canManage }: { schoolId: string; canManage: boolean }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const fetcher = useCallback((limit: number) => listTickets(schoolId, search, status, limit), [schoolId, search, status]);
  const list = useSupportList(fetcher);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<Ticket>();
  const [draft, setDraft] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  
  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = ticketSchema.safeParse(draft);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setSaving(true);
    setError("");
    try {
      await createTicket(schoolId, parsed.data);
      setDraft(blank);
      setCreating(false);
      await list.reload();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setSaving(false);
    }
  }

  async function afterChange() {
    if (selected) setSelected(await getTicket(schoolId, selected.id));
    await list.reload();
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Support tickets</h2>
        <Button onClick={() => { setError(""); setCreating(true); }}>New ticket</Button>
      </header>
      <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
        <input aria-label="Search tickets" placeholder="Search by subject" className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} />
        <select aria-label="Filter by status" className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {statuses.map((value) => <option key={value} value={value}>{label(value)}</option>)}
        </select>
      </div>
      <ErrorNote message={list.error} />
      <ListState loading={list.loading && !list.items.length} empty={!list.items.length && !list.error} emptyText="No support tickets found." />
      {list.items.map((ticket) => (
        <button type="button" key={ticket.id} onClick={() => setSelected(ticket)} className="block w-full rounded-lg border bg-card p-4 text-left hover:bg-muted/50">
          <span className="font-medium">{ticket.subject}</span>
          <span className="mt-1 block text-xs text-muted-foreground">
            {label(ticket.status)} · {label(ticket.priority)} priority · {canManage ? `${ticket.requester_name ?? "School member"} · ` : ""}{new Date(ticket.updated_at).toLocaleDateString()}
          </span>
        </button>
      ))}
      {list.hasMore && <Button variant="outline" onClick={list.loadMore}>Load more</Button>}
      <FormSurface open={creating} onOpenChange={setCreating}>
        <form onSubmit={submit} className="space-y-4 p-5">
          <h3 className="text-lg font-semibold">New ticket</h3>
          <Field label="Subject"><input className={inputClass} maxLength={150} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></Field>
          <Field label="Priority">
            <select className={inputClass} value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as typeof blank.priority })}>
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
            </select>
          </Field>
          <Field label="What happened?"><textarea className={`${inputClass} min-h-32`} maxLength={5000} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
          <ErrorNote message={error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreating(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Creating…" : "Create ticket"}</Button>
          </div>
        </form>
      </FormSurface>
      <FormSurface open={Boolean(selected)} onOpenChange={(value) => { if (!value) setSelected(undefined); }} size="wide">
        {selected && (
          <>
            <div className="flex justify-end p-3 pb-0"><Button variant="outline" onClick={() => setSelected(undefined)}>Close panel</Button></div>
            <Conversation key={selected.id} schoolId={schoolId} ticket={selected} canManage={canManage} onChange={afterChange} />
          </>
        )}
      </FormSurface>
    </section>
  );
}
