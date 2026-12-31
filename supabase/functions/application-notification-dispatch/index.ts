import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
type Context = { school_id:string; application_no:string; application_type:string; full_name:string; email:string|null; phone:string|null; status:string; notification_email:string|null; notification_phone:string|null; school_name:string };

Deno.serve(async (request:Request) => {
  if(request.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
  if(request.method!=="POST")return json({error:"Method not allowed."},405);
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!anon||!service)return json({error:"Notification queue is not configured."},500);
  try{
    const body=await request.json();
    const submissionId=String(body.submission_id??""),event=String(body.event??"");
    const token=typeof body.upload_token==="string"?body.upload_token:null;
    if(!/^[0-9a-f-]{36}$/i.test(submissionId)||!["application_submitted","application_reviewed"].includes(event))return json({error:"Invalid notification request."},400);
    const authorization=request.headers.get("Authorization");
    const caller=createClient(url,anon,{global:event==="application_reviewed"&&authorization?{headers:{Authorization:authorization}}:undefined,auth:{persistSession:false,autoRefreshToken:false}});
    if(event==="application_reviewed"&&!authorization?.startsWith("Bearer "))return json({error:"Authentication required."},401);
    if(event==="application_submitted"&&!token)return json({error:"Application upload authorization is required."},403);
    if(event==="application_reviewed"){
      const {data:auth,error}=await caller.auth.getUser(authorization!.replace(/^Bearer /,""));
      if(error||!auth.user)return json({error:"Session is invalid."},401);
    }
    const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const contextClient=event==="application_submitted"?admin:caller;
    const {data,error:contextError}=await contextClient.rpc("get_application_notification_context",{p_submission_id:submissionId,p_upload_token:token});
    if(contextError||!data)return json({error:"Not authorized to queue this application notification."},403);
    const context=data as Context;
    const {data:schoolSettings,error:settingsError}=await admin.schema("communications").from("school_settings")
      .select("settings").eq("school_id",context.school_id).maybeSingle();
    if(settingsError)throw settingsError;
    const parentNotificationsEnabled=schoolSettings?.settings?.parent_notifications!==false;
    const isNew=event==="application_submitted";
    const status=String(context.status??"submitted").replaceAll("_"," ");
    const subject=isNew?"Application received — "+context.application_no:"Application update — "+context.application_no;
    const message=isNew
      ?"Dear "+context.full_name+",\n\nYour "+context.application_type+" application ("+context.application_no+") has been received by "+context.school_name+". We will contact you when there is an update.\n\nThank you."
      :"Dear "+context.full_name+",\n\nYour application "+context.application_no+" status is now: "+status+". Please contact "+context.school_name+" if you need help.\n\nThank you.";
    const recipients:{channel:"email"|"sms";recipient:string}[]=[];
    if(context.email)recipients.push({channel:"email",recipient:context.email});
    if(isNew&&parentNotificationsEnabled&&context.notification_email&&context.notification_email.toLowerCase()!==context.email?.toLowerCase())recipients.push({channel:"email",recipient:context.notification_email});
    if(context.phone)recipients.push({channel:"sms",recipient:context.phone});
    if(isNew&&parentNotificationsEnabled&&context.notification_phone&&context.notification_phone!==context.phone)recipients.push({channel:"sms",recipient:context.notification_phone});
    const deduped=recipients.filter((item,index,all)=>all.findIndex(other=>other.channel===item.channel&&other.recipient.toLowerCase()===item.recipient.toLowerCase())===index);
    let queued=0;
    for(const item of deduped){
      const dedupeKey=event+":"+status+":"+item.channel+":"+item.recipient.toLowerCase();
      const {error}=await admin.from("application_notification_logs").insert({
        school_id:context.school_id,submission_id:submissionId,event_type:event,channel:item.channel,recipient:item.recipient,
        status:"queued",subject,message_body:message,idempotency_key:"app-notif-"+crypto.randomUUID(),dedupe_key:dedupeKey,
      });
      if(error&&error.code!=="23505")throw error;
      if(!error)queued+=1;
    }
    return json({success:true,queued,message:"Notification requests are queued. A school administrator can send them using the school's email and SMS permissions and balances."});
  }catch(error){
    console.error("Application notification queue failed:",error instanceof Error?error.message:"Unknown error");
    return json({error:"Could not queue application notifications."},500);
  }
});
