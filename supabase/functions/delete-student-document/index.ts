import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization) return reply({ error: "Authentication required" }, 401);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceRoleKey) return reply({ error: "Storage deletion is not configured" }, 500);

  const caller = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
  const admin = createClient(url, serviceRoleKey);
  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData.user) return reply({ error: "Authentication required" }, 401);

  let body: { school_id?: string; student_id?: string; document_id?: string };
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON body" }, 400); }
  const { school_id, student_id, document_id } = body;
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (![school_id, student_id, document_id].every((value) => typeof value === "string" && uuidPattern.test(value))) {
    return reply({ error: "Invalid school, student or document ID" }, 400);
  }

  const { data: storagePath, error: pathError } = await caller.rpc("get_student_document_delete_path", {
    p_school_id: school_id!, p_student_id: student_id!, p_document_id: document_id!,
  });
  if (pathError || !storagePath) return reply({ error: pathError?.message ?? "Student document not found" }, 404);

  const { error: storageError } = await admin.storage.from("student-files").remove([storagePath]);
  if (storageError) return reply({ error: "The file could not be removed from private storage. Document metadata was kept." }, 502);

  const { error: deleteError } = await caller.rpc("delete_student_document", {
    p_school_id: school_id!, p_student_id: student_id!, p_document_id: document_id!,
  });
  if (deleteError) return reply({ error: "The file was removed but document metadata cleanup failed. Retry this deletion." }, 502);

  return reply({ deleted: true });
});
