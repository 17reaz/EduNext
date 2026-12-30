import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization");
 if(!auth?.startsWith("Bearer "))return reply({error:"Authentication required"},401);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!secret)return reply({error:"Server configuration is incomplete"},500);
 try{
  const caller=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:u,error:ue}=await caller.auth.getUser(auth.slice(7));
  if(ue||!u.user)return reply({error:"Invalid session"},401);
  const b=await req.json(),school=String(b.school_id??""),action=String(b.action??"invite");
  const configuredRedirect=Deno.env.get("INVITE_REDIRECT_URL")??"https://edu.reaz.shop";
  let redirectTo:string;
  try{
   const redirectBase=new URL(configuredRedirect);
   const approvedOrigins=new Set(["https://edu.reaz.shop","http://localhost:5173"]);
   if(!approvedOrigins.has(redirectBase.origin)||redirectBase.username||redirectBase.password)throw new Error("Invalid invitation redirect URL");
   redirectTo=new URL("/accept-invitation",redirectBase.origin).toString();
  }catch{
   return reply({error:"Server invitation redirect URL is invalid"},500);
  }
  if(!school)return reply({error:"School is required"},400);
  const {data:allowed,error:pe}=await caller.rpc("can_manage_school_members",{p_school_id:school});
  if(pe||allowed!==true)return reply({error:"You cannot manage school invitations"},403);
  const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
  if(action==="resend"){
   const {data:claimed,error:claimError}=await caller.rpc("claim_school_invitation_resend",{p_school_id:school,p_invitation_id:String(b.invitation_id??"")});
   if(claimError)return reply({error:claimError.message.includes("cooldown")?"Please wait before resending this invitation.":"Pending invitation not found or resend is not permitted."},claimError.message.includes("cooldown")?429:404);
   const row=Array.isArray(claimed)?claimed[0]:claimed;
   if(!row?.email||!row?.full_name)return reply({error:"Pending invitation not found or expired"},404);
   const recordResult=async(success:boolean,errorMessage:string|null=null)=>{
    const {error}=await admin.rpc("complete_school_invitation_resend",{p_school_id:school,p_invitation_id:String(b.invitation_id),p_success:success,p_error:errorMessage});
    if(error)console.error("Invitation resend audit update failed:",error.message);
   };
   try{
    const {data:link,error:le}=await admin.auth.admin.generateLink({type:"invite",email:row.email,options:{data:{full_name:row.full_name},redirectTo}});
    if(le||!link.properties?.action_link){
     await recordResult(false,le?.message??"Could not generate invitation link");
     return reply({error:"Could not generate invitation link"},502);
    }
    const key=Deno.env.get("RESEND_API_KEY");
    if(!key){await recordResult(false,"Resend is not configured");return reply({error:"Resend is not configured for invitation delivery"},500);}
    const mail=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:JSON.stringify({from:Deno.env.get("EMAIL_FROM")??"EduNex <no-reply@no-reply.reaz.shop>",to:[row.email],subject:"Your EduNex school invitation",html:`<p>Hello ${String(row.full_name).replace(/[&<>"]/g,"")},</p><p>You have been invited to join a school on EduNex.</p><p><a href="${link.properties.action_link}">Accept invitation and set up your account</a></p>`}),signal:AbortSignal.timeout(20000)});
    if(!mail.ok){await recordResult(false,"Email provider could not send the invitation");return reply({error:"Email provider could not send the invitation"},502);}
    await recordResult(true);
    return reply({resent:true,email:row.email});
   }catch(sendError){
    await recordResult(false,sendError instanceof Error?sendError.message.slice(0,500):"Unexpected invitation delivery failure");
    throw sendError;
   }
  }
  if(action!=="invite")return reply({error:"Unsupported action"},400);
  const email=String(b.email??"").trim().toLowerCase(),name=String(b.full_name??"").trim(),code=String(b.employee_code??"").trim();
  let roleId=String(b.role_id??"");
  const roleName=String(b.role_name??"Staff").trim().toLowerCase();
  if(!email||email.length>254||!name||name.length>120||!code||code.length>64||!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email))return reply({error:"Enter a valid email (max 254), full name (max 120), and employee ID (max 64)."},400);
  const {data:roles,error:re}=await caller.rpc("get_invitable_school_roles",{p_school_id:school});
  if(re)return reply({error:"Unable to load school roles"},400);
  if(!roleId)roleId=(roles??[]).find((r:{role_id:string;role_name:string})=>r.role_name.toLowerCase()===roleName)?.role_id??"";
  if(!roleId||!(roles??[]).some((r:{role_id:string})=>r.role_id===roleId))return reply({error:"Selected role is not available"},403);
  const {data:invite,error:ie}=await admin.auth.admin.inviteUserByEmail(email,{data:{full_name:name},...(redirectTo?{redirectTo}:{})});
  if(ie||!invite.user)return reply({error:ie?.message??"Unable to send invitation"},400);
  const {error:provisionError}=await admin.rpc("provision_invited_school_member",{p_school_id:school,p_user_id:invite.user.id,p_full_name:name,p_employee_code:code,p_role_id:roleId,p_invited_by:u.user.id});
  if(provisionError){return reply({error:"School invitation setup failed. The Auth account was left untouched to protect any pre-existing account; resolve the school membership conflict before retrying."},409);}
  return reply({invited:true,email});
 }catch(e){return reply({error:e instanceof Error?e.message:"Unexpected server error"},500);}
});