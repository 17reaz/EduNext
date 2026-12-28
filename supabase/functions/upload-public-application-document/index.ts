import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Document service is not configured." }, 500);
  try {
    const form = await request.formData();
    const submissionId = String(form.get("submission_id") ?? "");
    const token = String(form.get("upload_token") ?? "");
    const documentType = String(form.get("document_type") ?? "other");
    const file = form.get("file");
    if (!/^[0-9a-f-]{36}$/i.test(submissionId) || token.length < 32 || token.length > 128) return json({ error: "Invalid upload credentials." }, 400);
    if (!["cv", "certificate", "photo", "other"].includes(documentType)) return json({ error: "Unsupported document category." }, 400);
    if (!(file instanceof File) || file.size < 1 || file.size > 10 * 1024 * 1024) return json({ error: "Choose a file up to 10 MB." }, 400);
    const allowed = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
    if (!allowed.has(file.type)) return json({ error: "Only PDF, JPG, PNG and WebP files are accepted." }, 415);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const validSignature = file.type === "application/pdf" ? new TextDecoder().decode(bytes.slice(0,5)) === "%PDF-" : file.type === "image/jpeg" ? bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff : file.type === "image/png" ? bytes.slice(0,8).join(",") === "137,80,78,71,13,10,26,10" : new TextDecoder().decode(bytes.slice(0,4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8,12)) === "WEBP";
    if (!validSignature) return json({ error: "The file content does not match its declared type." }, 415);
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: context, error: validationError } = await admin.rpc("validate_public_application_upload", { p_submission_id: submissionId, p_upload_token: token });
    if (validationError || !context) return json({ error: "Upload link is invalid, expired, or the document limit has been reached." }, 403);
    const extension = file.type === "application/pdf" ? "pdf" : file.type === "image/jpeg" ? "jpg" : file.type === "image/png" ? "png" : "webp";
    const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "document";
    const path = `${context.school_id}/${submissionId}/${crypto.randomUUID()}-${safeBase.replace(/\.[^.]+$/, "")}.${extension}`;
    const { error: uploadError } = await admin.storage.from("application-documents").upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) return json({ error: "File upload failed. Please try again." }, 502);
    const { data: row, error: insertError } = await admin.from("application_documents").insert({
      school_id: context.school_id, submission_id: submissionId, document_type: documentType,
      file_name: file.name.slice(0, 255), mime_type: file.type, size_bytes: file.size, storage_path: path,
    }).select("id,file_name,document_type,size_bytes").single();
    if (insertError) {
      await admin.storage.from("application-documents").remove([path]);
      return json({ error: "Could not save document details." }, 500);
    }
    return json({ success: true, document: row });
  } catch (error) {
    console.error("Application document upload failed:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "Document upload is temporarily unavailable." }, 500);
  }
});
