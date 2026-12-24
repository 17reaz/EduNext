import { createClient } from "npm:@supabase/supabase-js@2";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply({ success: false, error: "Method not allowed" }, 405);
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply({ success: false, error: "Authentication required" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return reply({ success: false, error: "Service is not configured." }, 500);
  try {
    const token = authorization.slice(7);
    const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: authData, error: authError } = await caller.auth.getUser(token);
    if (authError || !authData.user) return reply({ success: false, error: "Invalid session." }, 401);
    const { data: isAdmin, error: adminCheckError } = await caller.rpc("is_edunext_platform_admin");
    if (adminCheckError || isAdmin !== true) return reply({ success: false, error: "EduNex platform administrator access required." }, 403);
    const body = await request.json();
    const requestId = typeof body.request_id === "string" ? body.request_id : "";
    const approve = body.approve === true;
    const note = typeof body.note === "string" ? body.note.slice(0, 500) : null;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) return reply({ success: false, error: "A valid recharge request is required." }, 400);
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await admin.rpc("sms_approve_recharge", { p_request_id: requestId, p_approve: approve, p_review_note: note, p_reviewed_by: authData.user.id });
    if (error) return reply({ success: false, error: error.message }, 400);
    return reply({ success: true, message: approve ? "Recharge approved." : "Recharge rejected." });
  } catch (error) {
    console.error("SMS recharge review error:", error instanceof Error ? error.message : "Unknown error");
    return reply({ success: false, error: "Unable to process the recharge review." }, 500);
  }
});