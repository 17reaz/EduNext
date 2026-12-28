import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
type Context = { school_id: string; application_no: string; application_type: string; full_name: string; email: string | null; phone: string | null; status: string; notification_email: string | null; notification_phone: string | null; school_name: string };
Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "Notification service is not configured." }, 500);
  try {
    const body = await request.json();
    const submissionId = String(body.submission_id ?? "");
    const event = String(body.event ?? "");
    const token = typeof body.upload_token === "string" ? body.upload_token : null;
    if (!/^[0-9a-f-]{36}$/i.test(submissionId) || !["application_submitted", "application_reviewed"].includes(event)) return json({ error: "Invalid notification request." }, 400);
    const authorization = request.headers.get("Authorization");
    const caller = createClient(url, anon, {
      global: event === "application_reviewed" && authorization ? { headers: { Authorization: authorization } } : undefined,
      auth: { persistSession: false, autoRefreshToken: false },
    });
    if (event === "application_reviewed" && !authorization?.startsWith("Bearer ")) return json({ error: "Authentication required." }, 401);
    if (event === "application_submitted" && !token) return json({ error: "Upload authorization is required." }, 403);
    if (event === "application_reviewed") {
      const { data: auth, error } = await caller.auth.getUser(authorization!.replace(/^Bearer /, ""));
      if (error || !auth.user) return json({ error: "Session is invalid." }, 401);
    }
    const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
    const contextClient = event === "application_submitted" ? admin : caller;
    const { data, error: contextError } = await contextClient.rpc("get_application_notification_context", {
      p_submission_id: submissionId, p_upload_token: token,
    });
    if (contextError || !data) return json({ error: "Not authorized to send this application notification." }, 403);
    const context = data as Context;
    const isNew = event === "application_submitted";
    const status = String(context.status ?? "submitted").replaceAll("_", " ");
    const subject = isNew ? `Application received — ${context.application_no}` : `Application update — ${context.application_no}`;
    const textBody = isNew
      ? `Dear ${context.full_name},\n\nYour ${context.application_type} application (${context.application_no}) has been received by ${context.school_name}. We will contact you when there is an update.\n\nThank you.`
      : `Dear ${context.full_name},\n\nYour application ${context.application_no} status is now: ${status}. Please contact ${context.school_name} if you need help.\n\nThank you.`;
    const emailKey = Deno.env.get("RESEND_API_KEY");
    const emailFrom = Deno.env.get("EMAIL_FROM") ?? "EduNex <no-reply@no-reply.reaz.shop>";
    const smsUser = Deno.env.get("SMS_API_USER");
    const smsKey = Deno.env.get("SMS_API_KEY");
    const recipients: { channel: "email" | "sms"; value: string }[] = [];
    if (context.email) recipients.push({ channel: "email", value: context.email });
    if (isNew && context.notification_email && context.notification_email.toLowerCase() !== context.email?.toLowerCase()) recipients.push({ channel: "email", value: context.notification_email });
    if (context.phone) recipients.push({ channel: "sms", value: context.phone });
    if (isNew && context.notification_phone && context.notification_phone !== context.phone) recipients.push({ channel: "sms", value: context.notification_phone });
    const results = [];
    for (const recipient of recipients) {
      let statusValue: "sent" | "failed" | "skipped" = "skipped";
      let providerId: string | null = null;
      let errorMessage: string | null = null;
      try {
        if (recipient.channel === "email" && emailKey) {
          const response = await fetch("https://api.resend.com/emails", {
            method: "POST", headers: { Authorization: `Bearer ${emailKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from: emailFrom, to: [recipient.value], subject, text: textBody }),
            signal: AbortSignal.timeout(15000),
          });
          const result = await response.json().catch(() => ({})) as { id?: string; message?: string };
          if (!response.ok || !result.id) throw new Error(result.message ?? "Email provider rejected the request.");
          statusValue = "sent"; providerId = result.id;
        } else if (recipient.channel === "sms" && smsUser && smsKey) {
          const phone = recipient.value.replace(/[\s-]/g, "");
          if (!/^\+?\d{7,15}$/.test(phone)) throw new Error("Invalid recipient phone number.");
          const params = new URLSearchParams({ user: smsUser, key: smsKey, to: phone, msg: textBody.slice(0, 1000) });
          const response = await fetch("https://sendmysms.net/api.php", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: params, signal: AbortSignal.timeout(15000) });
          const provider = await response.json().catch(() => ({})) as { status?: string; response?: string };
          if (!response.ok || provider.status !== "OK") throw new Error(provider.response ?? "SMS provider rejected the request.");
          statusValue = "sent"; providerId = provider.response ?? null;
        } else {
          errorMessage = recipient.channel === "email" ? "RESEND_API_KEY is not configured." : "SMS_API_USER / SMS_API_KEY is not configured.";
        }
      } catch (error) {
        statusValue = "failed"; errorMessage = (error instanceof Error ? error.message : "Delivery failed.").slice(0, 500);
      }
      await admin.from("application_notification_logs").insert({
        school_id: context.school_id, submission_id: submissionId, event_type: event,
        channel: recipient.channel, recipient: recipient.value, status: statusValue,
        provider_message_id: providerId, error_message: errorMessage,
      });
      results.push({ channel: recipient.channel, status: statusValue });
    }
    return json({ success: true, attempted: results.length, results });
  } catch (error) {
    console.error("Application notification failed:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "Notification service is temporarily unavailable." }, 500);
  }
});
