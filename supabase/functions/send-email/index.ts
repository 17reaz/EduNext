import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ success: false, error: "Method not allowed." }, 405);
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return jsonResponse({ success: false, error: "Authentication required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const sender = Deno.env.get("EMAIL_FROM") ?? "EduNex <no-reply@no-reply.reaz.shop>";
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !resendApiKey) {
    return jsonResponse({ success: false, error: "Email service is not configured." }, 500);
  }

  let failureContext: { updateFailed: (message: string) => Promise<void> } | null = null;
  try {
    const token = authorization.slice("Bearer ".length);
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await callerClient.auth.getUser(token);
    if (authError || !authData.user) return jsonResponse({ success: false, error: "Your session is invalid. Please sign in again." }, 401);

    const body = await request.json();
    const schoolId = typeof body.school_id === "string" ? body.school_id : "";
    const recipient = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.text === "string" ? body.text.trim() : "";
    const idempotencyKey = (request.headers.get("Idempotency-Key") ?? body.idempotency_key ?? "").toString().trim();

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(schoolId)) {
      return jsonResponse({ success: false, error: "A valid school workspace is required." }, 400);
    }
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(idempotencyKey)) {
      return jsonResponse({ success: false, error: "A valid Idempotency-Key (8–128 characters) is required." }, 400);
    }
    if (recipient.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return jsonResponse({ success: false, error: "Enter a valid recipient email address." }, 400);
    }
    if (!subject || subject.length > 200) return jsonResponse({ success: false, error: "Subject must contain 1 to 200 characters." }, 400);
    if (!message || message.length > 10000) return jsonResponse({ success: false, error: "Email message must contain 1 to 10000 characters." }, 400);

    const { data: allowed, error: permissionError } = await callerClient.rpc("can_send_school_email", { p_school_id: schoolId });
    if (permissionError || allowed !== true) return jsonResponse({ success: false, error: "You do not have permission to send email from this school." }, 403);

    const payload = JSON.stringify({ schoolId, recipient, subject, message });
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
    const payloadHash = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const adminClient = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: schoolSettings, error: schoolSettingsError } = await adminClient.schema("communications").from("school_settings")
      .select("settings").eq("school_id", schoolId).maybeSingle();
    if (schoolSettingsError) return jsonResponse({ success: false, error: "Could not load this school's email settings." }, 500);
    const emailSettings = schoolSettings?.settings ?? {};
    const configuredSenderName = typeof emailSettings.sender_name === "string" ? emailSettings.sender_name.replace(/[\\r\\n<>"]/g, "").trim().slice(0, 100) : "";
    const configuredReplyTo = typeof emailSettings.reply_to_email === "string" ? emailSettings.reply_to_email.trim() : "";
    if (configuredReplyTo && !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(configuredReplyTo)) {
      return jsonResponse({ success: false, error: "The school's configured reply-to email is invalid." }, 400);
    }
    const senderAddress = sender.match(/<([^>]+)>/)?.[1]?.trim() ?? sender.trim();
    const schoolSender = configuredSenderName ? configuredSenderName + " <" + senderAddress + ">" : sender;

    const { data: inserted, error: insertError } = await adminClient.schema("communications").from("email_logs")
      .insert({
        school_id: schoolId, recipient_email: recipient, subject, status: "failed",
        error_message: "Delivery pending; retry with the same idempotency key.",
        created_by: authData.user.id, idempotency_key: idempotencyKey, payload_hash: payloadHash,
      })
      .select("id,payload_hash,provider_message_id,status")
      .maybeSingle();

    let log = inserted;
    if (insertError) {
      if (insertError.code !== "23505") {
        console.error("Email idempotency reservation failed:", insertError.message);
        return jsonResponse({ success: false, error: "Could not reserve this email request." }, 500);
      }
      const { data: existing, error: lookupError } = await adminClient.schema("communications").from("email_logs")
        .select("id,payload_hash,provider_message_id,status")
        .eq("school_id", schoolId).eq("idempotency_key", idempotencyKey).maybeSingle();
      if (lookupError || !existing) return jsonResponse({ success: false, error: "Could not verify the previous email request." }, 500);
      log = existing;
    }
    if (!log || log.payload_hash !== payloadHash) {
      return jsonResponse({ success: false, error: "This idempotency key was already used with a different email payload." }, 409);
    }
    if (log.provider_message_id) {
      return jsonResponse({ success: true, duplicate: true, message: "This email was already accepted for delivery.", id: log.provider_message_id });
    }

    failureContext = {
      updateFailed: async (message: string) => {
        const { error: logUpdateError } = await adminClient.schema("communications").from("email_logs")
          .update({ status: "failed", error_message: message.slice(0, 500) })
          .eq("school_id", schoolId).eq("id", log!.id);
        if (logUpdateError) console.error("Unable to persist email failure:", logUpdateError.message);
      },
    };

    const providerResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendApiKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify({ from: schoolSender, to: [recipient], subject, text: message, ...(configuredReplyTo ? { reply_to: configuredReplyTo } : {}) }),
      signal: AbortSignal.timeout(20000),
    });
    const providerResult = await providerResponse.json().catch(() => ({})) as { id?: string; message?: string };
    if (!providerResponse.ok || !providerResult.id) {
      const providerError = (providerResult.message ?? "Resend could not accept the email request.").slice(0, 500);
      await adminClient.schema("communications").from("email_logs").update({ status: "failed", error_message: providerError })
        .eq("school_id", schoolId).eq("id", log.id);
      return jsonResponse({ success: false, error: providerError }, 502);
    }
    await adminClient.schema("communications").from("email_logs").update({
      status: "sent", provider_message_id: providerResult.id, error_message: null,
    }).eq("school_id", schoolId).eq("id", log.id);
    return jsonResponse({ success: true, message: "Email accepted by Resend for delivery.", id: providerResult.id });
  } catch (error) {
    const safeError = (error instanceof Error ? error.message : "Unknown provider/network error").slice(0, 500);
    if (failureContext) {
      try {
        await failureContext.updateFailed("Email provider request failed: " + safeError);
      } catch (logError) {
        console.error("Email failure log update failed:", logError instanceof Error ? logError.message : "Unknown log error");
      }
    }
    console.error("Email delivery failed:", safeError);
    return jsonResponse({ success: false, error: "Email service is temporarily unavailable. Retry with the same idempotency key." }, 502);
  }
});
