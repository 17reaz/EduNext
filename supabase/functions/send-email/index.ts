import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") {
    return jsonResponse({ success: false, error: "Method not allowed." }, 405);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ success: false, error: "Authentication required." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const sender = Deno.env.get("EMAIL_FROM") ?? "EduNex <no-reply@no-reply.reaz.shop>";

  if (!supabaseUrl || !anonKey || !resendApiKey) {
    return jsonResponse({ success: false, error: "Email service is not configured. Add RESEND_API_KEY in Supabase Function Secrets." }, 500);
  }

  try {
    const token = authorization.slice("Bearer ".length);
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: authData, error: authError } = await callerClient.auth.getUser(token);
    if (authError || !authData.user) {
      return jsonResponse({ success: false, error: "Your session is invalid. Please sign in again." }, 401);
    }

    const body = await request.json();
    const schoolId = typeof body.school_id === "string" ? body.school_id : "";
    const recipient = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "";
    const message = typeof body.text === "string" ? body.text.trim() : "";

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(schoolId)) {
      return jsonResponse({ success: false, error: "A valid school workspace is required." }, 400);
    }
    if (recipient.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return jsonResponse({ success: false, error: "Enter a valid recipient email address." }, 400);
    }
    if (!subject || subject.length > 200) {
      return jsonResponse({ success: false, error: "Subject must contain 1 to 200 characters." }, 400);
    }
    if (!message || message.length > 10000) {
      return jsonResponse({ success: false, error: "Email message must contain 1 to 10000 characters." }, 400);
    }

    const { data: allowed, error: permissionError } = await callerClient.rpc(
      "can_send_school_email",
      { p_school_id: schoolId },
    );
    if (permissionError || allowed !== true) {
      return jsonResponse({ success: false, error: "You do not have permission to send email from this school." }, 403);
    }

    async function saveLog(status: "sent" | "failed", providerMessageId: string | null, errorMessage: string | null) {
      const { error } = await callerClient.schema("communications").from("email_logs").insert({
        school_id: schoolId,
        recipient_email: recipient,
        subject,
        status,
        provider_message_id: providerMessageId,
        error_message: errorMessage,
        created_by: authData.user.id,
      });
      if (error) console.error("Email log insert failed:", error.message);
    }

    const providerResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: sender, to: [recipient], subject, text: message }),
      signal: AbortSignal.timeout(20000),
    });

    const providerResult = await providerResponse.json().catch(() => ({})) as {
      id?: string;
      message?: string;
      name?: string;
    };

    if (!providerResponse.ok || !providerResult.id) {
      const providerError = providerResult.message ?? "Resend could not accept the email request.";
      await saveLog("failed", null, providerError.slice(0, 500));
      return jsonResponse({ success: false, error: providerError }, 502);
    }

    await saveLog("sent", providerResult.id, null);
    return jsonResponse({
      success: true,
      message: "Email accepted by Resend for delivery.",
      id: providerResult.id,
    });
  } catch (error) {
    console.error("Email delivery failed:", error instanceof Error ? error.message : "Unknown error");
    return jsonResponse({ success: false, error: "Email service is temporarily unavailable." }, 500);
  }
});
