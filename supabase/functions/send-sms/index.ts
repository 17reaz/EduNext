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
  if (request.method !== "POST") return jsonResponse({ success: false, error: "Method not allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse({ success: false, error: "Authentication required" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const apiUser = Deno.env.get("SMS_API_USER");
  const apiKey = Deno.env.get("SMS_API_KEY");

  if (!supabaseUrl || !anonKey || !apiUser || !apiKey) {
    return jsonResponse({ success: false, error: "SMS service is not configured." }, 500);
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
    const rawPhone = typeof body.to === "string" ? body.to : "";
    const message = typeof body.msg === "string" ? body.msg.trim() : "";
    const phone = rawPhone.replace(/[\s-]/g, "");

    if (!schoolId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(schoolId)) {
      return jsonResponse({ success: false, error: "A valid school workspace is required." }, 400);
    }
    if (!/^01[3-9]\d{8}$/.test(phone)) {
      return jsonResponse({ success: false, error: "Incorrect Bangladesh phone number format." }, 400);
    }
    if (!message || message.length > 1000) {
      return jsonResponse({ success: false, error: "Message must contain 1 to 1000 characters." }, 400);
    }

    const { data: allowed, error: permissionError } = await callerClient.rpc(
      "can_send_school_sms",
      { p_school_id: schoolId },
    );
    if (permissionError || allowed !== true) {
      return jsonResponse({ success: false, error: "You do not have permission to send SMS from this school." }, 403);
    }

    const payload = new URLSearchParams({
      user: apiUser,
      key: apiKey,
      to: phone,
      msg: message,
    });

    const providerResponse = await fetch("https://sendmysms.net/api.php", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: payload,
      signal: AbortSignal.timeout(15000),
    });

    const providerText = await providerResponse.text();
    let providerResult: { status?: string; response?: string };
    try {
      providerResult = JSON.parse(providerText);
    } catch {
      console.error("SMS provider returned a non-JSON response.");
      return jsonResponse({ success: false, error: "SMS provider returned an unexpected response." }, 502);
    }

    if (!providerResponse.ok || providerResult.status !== "OK") {
      return jsonResponse({
        success: false,
        error: providerResult.response ?? "SMS provider rejected the request.",
      }, 400);
    }

    return jsonResponse({
      success: true,
      message: providerResult.response ?? "SMS request accepted by the provider.",
    });
  } catch (error) {
    console.error("SMS gateway error:", error instanceof Error ? error.message : "Unknown error");
    return jsonResponse({ success: false, error: "SMS service is temporarily unavailable." }, 500);
  }
});
