import { supabase } from "@/lib/supabase/client";
import type { z } from "zod";
import type { articleSchema, ticketSchema } from "../schemas/support-schemas";

export type Article = z.infer<typeof articleSchema> & { id: string; updated_at: string };
export type TicketStatus = "open" | "in_progress" | "waiting" | "resolved" | "closed";
export type Ticket = z.infer<typeof ticketSchema> & {
  id: string; requester_id: string; requester_name: string | null; status: TicketStatus; created_at: string; updated_at: string;
};
export type TicketMessage = { id: string; author_id: string; is_staff: boolean; body: string; created_at: string };

export const PAGE_SIZE = 20;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tables are newer than the generated database types.
const db = () => supabase as any;

function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}
// Strip characters that have a meaning inside a PostgREST filter.
const term = (value: string) => value.replace(/[%,()*\\]/g, " ").trim();

export async function canManageSupport(schoolId: string): Promise<boolean> {
  const rows = unwrap(await db().rpc("get_my_school_permissions", { p_school_id: schoolId })) as { permission_key: string }[];
  return rows.some((row) => row.permission_key === "help-support.manage.manage");
}

export async function listArticles(schoolId: string, search: string, limit: number): Promise<Article[]> {
  let query = db().from("support_articles").select("id,title,category,body,is_published,updated_at").eq("school_id", schoolId);
  const q = term(search);
  if (q) query = query.or(`title.ilike.%${q}%,category.ilike.%${q}%,body.ilike.%${q}%`);
  return unwrap(await query.order("updated_at", { ascending: false }).range(0, limit - 1));
}

export async function saveArticle(schoolId: string, article: z.infer<typeof articleSchema>, id?: string) {
  const table = db().from("support_articles");
  const query = id
    ? table.update({ ...article, updated_at: new Date().toISOString() }).eq("id", id).eq("school_id", schoolId)
    : table.insert({ ...article, school_id: schoolId });
  unwrap(await query.select("id").single());
}

export async function deleteArticle(schoolId: string, id: string) {
  unwrap(await db().from("support_articles").delete().eq("id", id).eq("school_id", schoolId).select("id").single());
}

export async function listTickets(schoolId: string, search: string, status: string, limit: number): Promise<Ticket[]> {
  let query = db().from("support_tickets")
    .select("id,requester_id,requester_name,subject,description,priority,status,created_at,updated_at").eq("school_id", schoolId);
  if (status) query = query.eq("status", status);
  const q = term(search);
  if (q) query = query.ilike("subject", `%${q}%`);
  return unwrap(await query.order("updated_at", { ascending: false }).range(0, limit - 1));
}

export async function getTicket(schoolId: string, id: string): Promise<Ticket> {
  return unwrap(await db().from("support_tickets")
    .select("id,requester_id,requester_name,subject,description,priority,status,created_at,updated_at")
    .eq("id", id).eq("school_id", schoolId).single());
}

export async function createTicket(schoolId: string, ticket: z.infer<typeof ticketSchema>) {
  unwrap(await db().from("support_tickets").insert({ ...ticket, school_id: schoolId }).select("id").single());
}

export async function setTicketStatus(schoolId: string, id: string, status: TicketStatus) {
  unwrap(await db().from("support_tickets").update({ status }).eq("id", id).eq("school_id", schoolId).select("id").single());
}

export type MessageCursor = Pick<TicketMessage, "id" | "created_at">;
export type MessagePage = { items: TicketMessage[]; hasMore: boolean };

export async function listMessages(ticketId: string, before?: MessageCursor, limit = 50): Promise<MessagePage> {
  let query = db().from("support_ticket_messages")
    .select("id,author_id,is_staff,body,created_at")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit + 1);
  if (before) {
    query = query.or(`created_at.lt.${before.created_at},and(created_at.eq.${before.created_at},id.lt.${before.id})`);
  }
  const rows = unwrap(await query) as TicketMessage[];
  return { items: rows.slice(0, limit).reverse(), hasMore: rows.length > limit };
}

export async function sendReply(schoolId: string, ticketId: string, body: string, actingAsRequester = false) {
  unwrap(await db().from("support_ticket_messages").insert({
    school_id: schoolId, ticket_id: ticketId, body, acting_as_requester: actingAsRequester,
  }).select("id").single());
}
