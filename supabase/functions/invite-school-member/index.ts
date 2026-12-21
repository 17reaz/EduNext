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
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return jsonResponse({ error: "Authentication required" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: "Server configuration is incomplete" }, 500);
  }

  try {
    const token = authorization.slice("Bearer ".length);
    const callerClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await callerClient.auth.getUser(token);
    if (authError || !authData.user) return jsonResponse({ error: "Invalid session" }, 401);

    const body = await request.json();
    const schoolId = String(body.school_id ?? "");
    const email = String(body.email ?? "").trim().toLowerCase();
    const fullName = String(body.full_name ?? "").trim();
    const employeeCode = String(body.employee_code ?? "").trim();
    const roleName = String(body.role_name ?? "Staff").trim();
    if (!schoolId || !email || !fullName || !employeeCode || !["Admin", "Staff"].includes(roleName) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: "A valid email, full name and school are required" }, 400);
    }

    const { data: allowed, error: permissionError } = await callerClient.rpc(
      "can_manage_school_members", { p_school_id: schoolId },
    );
    if (permissionError || allowed !== true) {
      return jsonResponse({ error: "You do not have permission to invite staff to this school" }, 403);
    }

    if (roleName === "Admin") {
      const { data: canAssign, error: assignError } = await callerClient.rpc(
        "can_assign_school_roles", { p_school_id: schoolId },
      );
      if (assignError || canAssign !== true) {
        return jsonResponse({ error: "Only the school owner can invite an Admin" }, 403);
      }
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: inviteData, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(
      email, { data: { full_name: fullName } },
    );
    if (inviteError || !inviteData.user) {
      return jsonResponse({ error: inviteError?.message ?? "Unable to send invitation" }, 400);
    }

    const { error: provisionError } = await adminClient.rpc("provision_invited_school_member", {
      p_school_id: schoolId,
      p_user_id: inviteData.user.id,
      p_full_name: fullName,
      p_employee_code: employeeCode,
      p_role_name: roleName,
    });
    if (provisionError) {
      return jsonResponse({
        error: "Invitation was sent, but school membership setup failed. Contact support before retrying.",
      }, 500);
    }
    return jsonResponse({ invited: true, email });
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected server error" }, 500);
  }
});
