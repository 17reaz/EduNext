import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
function getSmsUnits(message: string) {
  const unicode = Array.from(message).some((character) => character.charCodeAt(0) > 127);
  const single = unicode ? 70 : 160;
  const multipart = unicode ? 67 : 153;
  return message.length <= single ? 1 : Math.ceil(message.length / multipart);
}
Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ success: false, error: "Method not allowed" }, 405);
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return jsonResponse({ success: false, error: "Authentication required" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const apiUser = Deno.env.get("SMS_API_USER");
  const apiKey = Deno.env.get("SMS_API_KEY");
  if (!url || !anonKey || !serviceKey || !apiUser || !apiKey) return jsonResponse({ success: false, error: "SMS service is not configured." }, 500);
  let reservedLogId: string | null = null;
  try {
    const token = authorization.slice(7);
    const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user) return jsonResponse({ success: false, error: "Your session is invalid. Please sign in again." }, 401);
    const body = await request.json();
    const schoolId = typeof body.school_id === "string" ? body.school_id : "";
    const phone = (typeof body.to === "string" ? body.to : "").replace(/[\s-]/g, "");
    const message = typeof body.msg === "string" ? body.msg.trim() : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(schoolId)) return jsonResponse({ success: false, error: "A valid school workspace is required." }, 400);
    if (!/^01[3-9]\d{8}$/.test(phone)) return jsonResponse({ success: false, error: "Incorrect Bangladesh phone number format." }, 400);
    if (!message || message.length > 1000) return jsonResponse({ success: false, error: "Message must contain 1 to 1000 characters." }, 400);
    const { data: allowed, error: permissionError } = await caller.rpc("can_send_school_sms", { p_school_id: schoolId });
    if (permissionError || allowed !== true) return jsonResponse({ success: false, error: "You do not have permission to send SMS from this school." }, 403);
    // Recover reservations left behind by a previous function crash or failed reconciliation call.
    const { data: reconciledCount, error: reconciliationError } = await admin.rpc("sms_mark_stale_processing_for_review", {
      p_older_than_minutes: 15,
    });
    if (reconciliationError) console.warn("Unable to scan stale SMS reservations:", reconciliationError.message);
    else if (Number(reconciledCount) > 0) console.info(`Moved ${reconciledCount} stale SMS reservation(s) to admin review.`);

    const units = getSmsUnits(message);
    const { data: logId, error: reserveError } = await admin.rpc("sms_reserve_credit", {
      p_school_id: schoolId, p_recipient: phone, p_message: message, p_sms_units: units, p_user_id: authData.user.id,
    });
    if (reserveError || !logId) {
      const insufficient = reserveError?.message?.includes("Insufficient SMS credits");
      return jsonResponse({ success: false, error: insufficient ? "Insufficient SMS credits. Please recharge your SMS wallet." : "Unable to reserve SMS credits." }, 402);
    }
    reservedLogId = logId as string;
    const payload = new URLSearchParams({ user: apiUser, key: apiKey, to: phone, msg: message });
    const response = await fetch("https://sendmysms.net/api.php", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: payload, signal: AbortSignal.timeout(15000),
    });
    const responseText = await response.text();
    let providerResult: { status?: string; response?: string };
    try { providerResult = JSON.parse(responseText); }
    catch { throw new Error("SMS provider returned an unexpected response."); }
    const accepted = response.ok && providerResult.status === "OK";
    const { error: finalizeError } = await admin.rpc("sms_finalize_send", {
      p_log_id: reservedLogId, p_success: accepted, p_provider_response: providerResult.response ?? (accepted ? "Accepted by SMS gateway" : "Rejected by SMS gateway"),
    });
    if (finalizeError) console.error("Unable to finalize SMS ledger:", finalizeError.message);
    if (!accepted) return jsonResponse({ success: false, error: providerResult.response ?? "SMS provider rejected the request." }, 400);
    return jsonResponse({ success: true, log_id: reservedLogId, sms_units: units, message: providerResult.response ?? "SMS request accepted by the provider. Delivery is not yet confirmed." });
  } catch (error) {
    // A network timeout or malformed gateway response has an unknown delivery outcome.
    // Move the reservation into an explicit review queue; never refund an uncertain delivery.
    const errorMessage = error instanceof Error ? error.message : "Unknown gateway error";
    if (reservedLogId && url && serviceKey) {
      try {
        const recoveryClient = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
        const { error: reviewError } = await recoveryClient.rpc("sms_mark_send_review", {
          p_log_id: reservedLogId,
          p_provider_response: errorMessage,
        });
        if (reviewError) console.error("Unable to mark SMS for reconciliation:", reviewError.message);
      } catch (recoveryError) {
        console.error("SMS reconciliation request failed:", recoveryError instanceof Error ? recoveryError.message : "Unknown recovery error");
      }
    }
    console.error("SMS gateway error:", errorMessage, reservedLogId ? `Log: ${reservedLogId}` : "");
    return jsonResponse({ success: false, error: "SMS service response is uncertain. It has been sent for administrator review; do not retry until the outcome is confirmed." }, 502);
  }
});