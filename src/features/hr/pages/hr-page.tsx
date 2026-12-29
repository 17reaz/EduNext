/* eslint-disable @typescript-eslint/no-explicit-any -- HR tables use dynamic schema records until generated database types are refreshed. */
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { CalendarDays, CheckCircle2, Clock3, Download, FilePlus2, RefreshCw, Search, Users, Wallet } from "lucide-react";
import { FormSurface } from "@/components/ui/form-surface";
import { X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { listSchoolStaff, type StaffMember } from "@/features/staff/staff-api";

type Row = Record<string, any> & { id: string };
type Overview = { employees:number; active_employees:number; present_today:number; pending_leaves:number; pending_profile_requests:number; current_payroll:number };
type HRCheck = { id:string; title:string; count:number; detail:string; tone:"warning"|"info" };
const client = supabase as any;
const today = () => new Date().toISOString().slice(0,10);
const HR_PAGE_SIZE = 50;
const money = (n:number) => new Intl.NumberFormat("en-BD",{style:"currency",currency:"BDT",maximumFractionDigits:0}).format(n||0);
const titles:Record<string,string> = {employees:"Employees",attendance:"Attendance",applications:"Leave applications","employee-documents":"Employee documents",payroll:"Payroll", "schedule-override":"Schedule overrides","profile-update-requests":"Profile update requests","data-checks":"Data checks",reports:"HR reports","work-schedules":"Work schedules",settings:"HR settings"};
const statusTone = (s:string) => s==="approved"||s==="paid"||s==="active"||s==="present" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : s==="rejected"||s==="absent"||s==="terminated" ? "bg-red-500/10 text-red-700 dark:text-red-300" : "bg-amber-500/10 text-amber-700 dark:text-amber-300";

export default function HRPage({schoolId,pageSlug}:{schoolId:string;pageSlug:string}) {
 const [staff,setStaff]=useState<StaffMember[]>([]);
 const [rows,setRows]=useState<Row[]>([]);
 const [overview,setOverview]=useState<Overview>({employees:0,active_employees:0,present_today:0,pending_leaves:0,pending_profile_requests:0,current_payroll:0});
 const [leaveTypes,setLeaveTypes]=useState<Row[]>([]);
 const [periods,setPeriods]=useState<Row[]>([]);
 const [leaveBalances,setLeaveBalances]=useState<Row[]>([]);
 const [carryForwardCap,setCarryForwardCap]=useState("5");
 const [uploadFile,setUploadFile]=useState<File|null>(null);
 const [checks,setChecks]=useState<HRCheck[]>([]);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [showEmployeeForm,setShowEmployeeForm]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [search,setSearch]=useState("");
 const [pageIndex,setPageIndex]=useState(0);
 const [totalRows,setTotalRows]=useState(0);
 const [form,setForm]=useState<Record<string,string>>({});
 const title=titles[pageSlug]??"HR workspace";

 const load=useCallback(async()=>{
  if(!schoolId)return;
  setLoading(true);setError("");
  try{
   const [people,summary,leave,attendance,profiles,documents,requests,payroll,schedules,workSchedules,types,periodData]=await Promise.all([
    listSchoolStaff(schoolId),
    client.rpc("get_hr_overview",{p_school_id:schoolId}),
    client.from("hr_leave_applications").select("*",{count:"exact"}).eq("school_id",schoolId).order("created_at",{ascending:false}).range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1),
    client.from("hr_employee_attendance").select("*",{count:"exact"}).eq("school_id",schoolId).order("attendance_date",{ascending:false}).range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1),
    client.from("hr_employee_profiles").select("*",{count:"exact"}).eq("school_id",schoolId).order("created_at",{ascending:false}).range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1),
    client.from("hr_employee_documents").select("*",{count:"exact"}).eq("school_id",schoolId).order("created_at",{ascending:false}).range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1),
    client.from("hr_profile_update_requests").select("*",{count:"exact"}).eq("school_id",schoolId).order("created_at",{ascending:false}).range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1),
    client.from("hr_payroll_entries").select("*",{count:"exact"}).eq("school_id",schoolId).order("created_at",{ascending:false}).range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1),
    client.from("hr_schedule_overrides").select("*",{count:"exact"}).eq("school_id",schoolId).order("override_date",{ascending:false}).range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1),
    client.from("hr_work_schedules").select("*",{count:"exact"}).eq("school_id",schoolId).order("name").range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1),
    client.from("hr_leave_types").select("*").eq("school_id",schoolId).eq("is_active",true).order("name"),
    client.from("hr_payroll_periods").select("*",{count:"exact"}).eq("school_id",schoolId).order("period_start",{ascending:false}).range(pageIndex*HR_PAGE_SIZE,pageIndex*HR_PAGE_SIZE+HR_PAGE_SIZE-1)
   ]);
   if(people) setStaff(people);
   if(summary.error) throw summary.error;
   setOverview(summary.data as Overview);
   const pick:Record<string,any>={employees:profiles,"employee-documents":documents,attendance,applications:leave,"profile-update-requests":requests,payroll,scheduleOverride:schedules};
   const selected=pageSlug==="schedule-override"?schedules:pageSlug==="work-schedules"?workSchedules:pageSlug==="employees"?{data:people,error:null}:pageSlug==="settings"?{data:types.data??[],error:types.error}:pick[pageSlug];
   if(selected?.error)throw selected.error;
   setRows((selected?.data??[]) as Row[]);
   setTotalRows(selected?.count ?? selected?.data?.length ?? 0);
   if(types.error)throw types.error;if(periodData.error)throw periodData.error;
   setLeaveTypes(types.data??[]);setPeriods(periodData.data??[]);
   const todayDate=today();const within30=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
   const profileRows=(profiles.data??[]) as Row[];const attendanceRows=(attendance.data??[]) as Row[];const documentRows=(documents.data??[]) as Row[];const leaveRows=(leave.data??[]) as Row[];const periodRows=(periodData.data??[]) as Row[];
   const profileIds=new Set(profileRows.map(r=>r.staff_id));
   const missingProfiles=(people??[]).filter(person=>!profileIds.has(person.id)).length;
   const expiringContracts=profileRows.filter(r=>r.contract_end_date&&r.contract_end_date>=todayDate&&r.contract_end_date<=within30).length;
   const openAttendance=attendanceRows.filter(r=>r.attendance_date===todayDate&&r.check_in&&!r.check_out&&!["absent","on_leave","holiday"].includes(r.status)).length;
   const expiringDocuments=documentRows.filter(r=>r.expires_at&&r.expires_at>=todayDate&&r.expires_at<=within30).length;
   const draftPayroll=periodRows.filter(r=>r.status==="draft").length;
   const pendingLeaves=leaveRows.filter(r=>r.status==="pending").length;
   setChecks([
    {id:"profiles",title:"Employees missing HR profiles",count:missingProfiles,detail:"Create an HR profile for each active staff record.",tone:"warning"},
    {id:"contracts",title:"Contracts expiring within 30 days",count:expiringContracts,detail:"Review contract dates and renewal decisions.",tone:"warning"},
    {id:"attendance",title:"Attendance records missing check-out",count:openAttendance,detail:"Review today's open attendance sessions.",tone:"warning"},
    {id:"documents",title:"Employee documents expiring within 30 days",count:expiringDocuments,detail:"Request updated documents before expiry.",tone:"warning"},
    {id:"payroll",title:"Draft payroll periods",count:draftPayroll,detail:"Complete salary entries, then approve the period.",tone:"info"},
    {id:"leave",title:"Leave requests awaiting review",count:pendingLeaves,detail:"Review pending leave applications and balances.",tone:"info"}
   ]);
   if(pageSlug==="applications"){
    const initialized=await client.rpc("initialize_hr_leave_balances",{p_school_id:schoolId});if(initialized.error)throw initialized.error;
    const balances=await client.from("hr_leave_balances").select("*").eq("school_id",schoolId).eq("balance_year",new Date().getFullYear()).order("staff_id");if(balances.error)throw balances.error;setLeaveBalances(balances.data??[]);
   }

  }catch(e){setError(e instanceof Error?e.message:"Unable to load HR data.");}
  finally{setLoading(false);}
 },[schoolId,pageSlug,pageIndex]);

 // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes the view with Supabase records.
 useEffect(()=>{void load();},[load]);
 const visible=useMemo(()=>{const q=search.trim().toLowerCase();return q?rows.filter(r=>JSON.stringify(r).toLowerCase().includes(q)):rows;},[rows,search]);
 const set=(k:string,v:string)=>setForm(p=>({...p,[k]:v}));
 async function submit(e:FormEvent){
  e.preventDefault();setSaving(true);setError("");setNotice("");
  try{
   let table="hr_employee_profiles";let payload:Record<string,any>={school_id:schoolId};
   if(pageSlug==="employees"){
    const staffId=form.staff_id;if(!staffId)throw new Error("Select an employee.");
    const email=String(form.email??"").trim();
    const nationalId=String(form.national_id??"").trim();
    const bankAccount=String(form.bank_account_number??"").trim();
    const emergencyPhone=String(form.emergency_contact_phone??"").trim();
    if(email&&(email.length>254||!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)))throw new Error("Enter a valid employee email address.");
    if(nationalId&&!/^[A-Za-z0-9/-]{5,32}$/.test(nationalId))throw new Error("National ID must be 5–32 letters, digits, slash or hyphen characters.");
    if(bankAccount&&!/^[A-Za-z0-9-]{4,34}$/.test(bankAccount))throw new Error("Bank account number must be 4–34 letters, digits or hyphens.");
    if(emergencyPhone&&!/^[+0-9() .-]{7,20}$/.test(emergencyPhone))throw new Error("Emergency contact phone must be 7–20 valid phone characters.");
    payload={...payload,staff_id:staffId,email:email||null,department:form.department?.trim()||null,employment_type:form.employment_type||"permanent",employment_status:form.employment_status||"active",date_of_birth:form.date_of_birth||null,gender:form.gender||null,emergency_contact_name:form.emergency_contact_name?.trim()||null,emergency_contact_phone:emergencyPhone||null,confirmation_date:form.confirmation_date||null,contract_end_date:form.contract_end_date||null,national_id:nationalId||null,present_address:form.present_address||null,permanent_address:form.permanent_address||null,bank_name:form.bank_name||null,bank_account_name:form.bank_account_name||null,bank_account_number:bankAccount||null};
   }else if(pageSlug==="employee-documents"){
    if(!form.staff_id||!form.title?.trim()||!form.document_type||!uploadFile)throw new Error("Select an employee, document type, title and file.");
    if(!["application/pdf","image/jpeg","image/png"].includes(uploadFile.type)||uploadFile.size>10*1024*1024)throw new Error("Upload a PDF, JPG or PNG file up to 10 MB.");
    const safeName=uploadFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");const storagePath=schoolId+"/"+form.staff_id+"/"+crypto.randomUUID()+"-"+safeName;
    const uploaded=await client.storage.from("hr-employee-documents").upload(storagePath,uploadFile,{contentType:uploadFile.type,upsert:false});if(uploaded.error)throw uploaded.error;
    const metadata=await client.from("hr_employee_documents").insert({school_id:schoolId,staff_id:form.staff_id,title:form.title.trim(),document_type:form.document_type,file_name:uploadFile.name,content_type:uploadFile.type,file_size_bytes:uploadFile.size,storage_path:storagePath,expires_at:form.expires_at||null});
    if(metadata.error){await client.storage.from("hr-employee-documents").remove([storagePath]);throw metadata.error;}
    setForm({});setUploadFile(null);setNotice("Document uploaded to private employee storage.");await load();return;
   }else if(pageSlug==="attendance"){
    table="hr_employee_attendance";payload={...payload,staff_id:form.staff_id,attendance_date:form.attendance_date||today(),status:form.status||"present",check_in:form.check_in||null,check_out:form.check_out||null,remarks:form.remarks||null};
   }else if(pageSlug==="applications"){
    table="hr_leave_applications";const start=form.start_date;const end=form.end_date;
    if(!start||!end||!form.leave_type_id||!form.reason?.trim())throw new Error("Complete the leave type, date range and reason.");
    const elapsed=Date.parse(end)-Date.parse(start);if(!Number.isFinite(elapsed)||elapsed<0)throw new Error("End date must be on or after the start date.");
    const days=Math.floor(elapsed/86400000)+1;
    payload={...payload,staff_id:form.staff_id,leave_type_id:form.leave_type_id,start_date:start,end_date:end,days,reason:form.reason.trim()};
   }else if(pageSlug==="payroll"){
    if(form.mode==="period"){
     const periodName=String(form.period_name??"").trim();
     if(!periodName||periodName.length>120)throw new Error("Payroll period name must contain 1–120 characters.");
     if(!form.period_start||!form.period_end||form.period_end<form.period_start)throw new Error("Enter a valid payroll period date range.");
     table="hr_payroll_periods";payload={...payload,period_name:periodName,period_start:form.period_start,period_end:form.period_end,payment_date:form.payment_date||null,status:"draft"};
    }else{
     const basic=Number(form.basic_salary||0),allowances=Number(form.allowances||0),bonus=Number(form.bonus||0),deductions=Number(form.deductions||0);
     if(![basic,allowances,bonus,deductions].every(Number.isFinite)||[basic,allowances,bonus,deductions].some(value=>value<0)){
      throw new Error("Salary components must be valid non-negative amounts.");
     }
     if(deductions>basic+allowances+bonus){
      throw new Error("Deductions cannot exceed basic salary, allowances and bonus.");
     }
     if(!form.payroll_period_id||!form.staff_id)throw new Error("Select an employee and payroll period.");
     table="hr_payroll_entries";payload={...payload,payroll_period_id:form.payroll_period_id,staff_id:form.staff_id,basic_salary:basic,allowances,deductions,bonus,net_salary:basic+allowances+bonus-deductions};
    }
   }else if(pageSlug==="schedule-override"){
    if(!form.staff_id||!form.override_date||!form.reason?.trim())throw new Error("Select an employee, date and a non-empty reason for the schedule override.");
    if(form.starts_at&&form.ends_at&&form.ends_at<=form.starts_at)throw new Error("Override end time must be after its start time.");
    table="hr_schedule_overrides";payload={...payload,staff_id:form.staff_id,override_date:form.override_date,starts_at:form.starts_at||null,ends_at:form.ends_at||null,reason:form.reason.trim(),status:"pending"};
   }else if(pageSlug==="work-schedules"){
    table="hr_work_schedules";
    const starts=form.starts_at,ends=form.ends_at;
    if(!form.name?.trim()||!starts||!ends||starts>=ends)throw new Error("Enter a schedule name and a valid start/end time.");
    const breakMinutes=Number(form.break_minutes||0);if(!Number.isInteger(breakMinutes)||breakMinutes<0||breakMinutes>480)throw new Error("Break time must be between 0 and 480 minutes.");
    payload={...payload,name:form.name.trim(),starts_at:starts,ends_at:ends,break_minutes:breakMinutes,working_days:[0,1,2,3,4],is_default:form.is_default==="true",is_active:true};
   }else if(pageSlug==="settings"){
    table="hr_leave_types";payload={...payload,name:form.name,annual_quota:Number(form.annual_quota||0),is_paid:form.is_paid==="true",is_active:true};
   }else throw new Error("This page does not accept new records.");
   const write=pageSlug==="attendance"?await client.from(table).upsert(payload,{onConflict:"school_id,staff_id,attendance_date"}):pageSlug==="employees"?await client.from(table).upsert(payload,{onConflict:"school_id,staff_id"}):await client.from(table).insert(payload);if(write.error)throw write.error;
   setForm({});setUploadFile(null);setShowEmployeeForm(false);setNotice("Saved successfully.");await load();
  }catch(e){setError(e instanceof Error?e.message:"Unable to save record.");}
  finally{setSaving(false);}
 }
 async function payrollAction(periodId:string,action:"approve"|"lock"|"pay",reference?:string){
  setError("");setNotice("");
  const {data,error:e}=await client.rpc("hr_payroll_action",{p_school_id:schoolId,p_period_id:periodId,p_action:action,p_payment_reference:reference??null});
  if(e)setError(e.message);else{setNotice("Payroll period "+String(data?.status??action)+".");await load();}
 }
 async function downloadDocument(r:Row){
  const {data,error:e}=await client.storage.from("hr-employee-documents").createSignedUrl(r.storage_path,60);
  if(e)setError(e.message);else if(data?.signedUrl)window.open(data.signedUrl,"_blank","noopener,noreferrer");
 }
 async function rolloverLeaveBalances(){
  const year=new Date().getFullYear();const cap=Number(carryForwardCap);
  if(!Number.isFinite(cap)||cap<0){setError("Carry-forward cap must be zero or greater.");return;}
  setError("");setNotice("");
  const {data,error:e}=await client.rpc("rollover_hr_leave_balances",{p_school_id:schoolId,p_from_year:year-1,p_to_year:year,p_max_carry_forward:cap});
  if(e)setError(e.message);else{setNotice("Carry-forward completed for "+String(data??0)+" employee leave balances.");await load();}
 }
 function printPayslip(r:Row){
  const popup=window.open("","_blank","width=820,height=900");if(!popup){setError("Allow pop-ups to print the payslip.");return;}
  const entities:Record<string,string>={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"};
   // eslint-disable-next-line no-control-regex -- CSV formula guard intentionally skips control characters.
  const safe=(value:unknown)=>String(value??"—").replace(/[&<>"]/g,ch=>entities[ch]??ch);
  const employee=staffName(r.staff_id);const period=periods.find(p=>p.id===r.payroll_period_id);
  popup.document.write("<!doctype html><html><head><title>Salary payslip</title><style>body{font:14px Arial,sans-serif;color:#111;padding:40px;max-width:720px;margin:auto}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:12px;border-bottom:1px solid #ddd}.total{font-weight:bold;font-size:18px}@media print{button{display:none}}</style></head><body><h1>Salary payslip</h1><p><b>Employee:</b> "+safe(employee)+"</p><p><b>Period:</b> "+safe(period?.period_name)+"</p><p><b>Payment status:</b> "+safe(r.payment_status)+"</p><table><tr><td>Basic salary</td><td>"+money(Number(r.basic_salary))+"</td></tr><tr><td>Allowances</td><td>"+money(Number(r.allowances))+"</td></tr><tr><td>Bonus</td><td>"+money(Number(r.bonus))+"</td></tr><tr><td>Deductions</td><td>−"+money(Number(r.deductions))+"</td></tr><tr class='total'><td>Net salary</td><td>"+money(Number(r.net_salary))+"</td></tr></table><p>Payment reference: "+safe(r.payment_reference)+"</p><button onclick='window.print()'>Print / Save as PDF</button></body></html>");popup.document.close();
 }
 async function review(table:string,id:string,status:string){
  setError("");setNotice("");
  const {error:e}=await client.rpc("review_hr_request",{
   p_school_id:schoolId,
   p_request_id:id,
   p_request_type:table,
   p_status:status
  });
  if(e)setError(e.message);else{setNotice("Request "+status+".");await load();}
 }
 const staffName=(id?:string)=>id?staff.find(s=>s.id===id)?.full_name??"Employee":"—";
 const downloadCsv=()=>{
  const exportLimit=5000;
  const exportRows=rows.slice(0,exportLimit);
  const headers=Object.keys(exportRows[0]??rows[0]??{});
  const cell=(value:unknown)=>{
   const raw=String(value??"");
   // eslint-disable-next-line no-control-regex -- skip leading control characters before checking spreadsheet formulas.
   const safe=/^[\s\u0000-\u001f]*[=+\-@]/.test(raw)?"'"+raw:raw;
   return '"'+safe.replaceAll('"','""')+'"';
  };
  const csv=[headers.map(cell).join(","),...exportRows.map(row=>headers.map((key)=>cell(row[key])).join(","))].join("\\r\\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="edunex-hr-export.csv";a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),0);
  if(rows.length>exportLimit)setNotice("Export limited to the first 5,000 rows. Refine your filters for a smaller export.");
 };

 return <div className="space-y-5">
  <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-wide text-primary">Human resources</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h2><p className="mt-1 text-sm text-muted-foreground">Employee lifecycle, workforce operations and payroll for this school.</p></div><div className="flex gap-2"><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><RefreshCw className="size-4"/>Refresh</button>{["employees","employee-documents","attendance","applications","payroll","schedule-override","work-schedules","settings"].includes(pageSlug)&&<button onClick={()=>pageSlug==="employees"?setShowEmployeeForm(true):document.getElementById("hr-form")?.scrollIntoView({behavior:"smooth",block:"center"})} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"><FilePlus2 className="size-4"/>Add new</button>}</div></div>
  {error&&<p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-700 dark:text-emerald-300">{notice}</p>}
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
   {[["Employees",overview.employees,Users],["Active",overview.active_employees,CheckCircle2],["Present today",overview.present_today,Clock3],["Pending leave",overview.pending_leaves,CalendarDays],["Payroll total",money(overview.current_payroll),Wallet]].map(([label,value,Icon]:any)=><article key={label} className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>{label}</span><Icon className="size-4 text-primary"/></div><p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p></article>)}
  </div>
  {pageSlug==="reports"||pageSlug==="data-checks"?<section className="grid gap-3 md:grid-cols-2"><article className="rounded-lg border bg-card p-5"><h3 className="font-semibold">Workforce snapshot</h3><p className="mt-2 text-sm text-muted-foreground">Active employees: {overview.active_employees} of {overview.employees}. Today's attendance: {overview.present_today} marked present, late or half-day.</p></article><article className="rounded-lg border bg-card p-5"><h3 className="font-semibold">Pending actions</h3><p className="mt-2 text-sm text-muted-foreground">{overview.pending_leaves} leave applications and {overview.pending_profile_requests} profile changes awaiting review.</p></article><article className="rounded-lg border bg-card p-5 md:col-span-2"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Actionable data checks</h3><span className="text-xs text-muted-foreground">{checks.reduce((sum,item)=>sum+item.count,0)} findings</span></div><div className="grid gap-2 sm:grid-cols-2">{checks.map(item=><div key={item.id} className="flex items-start justify-between gap-3 rounded-md border p-3"><div><p className="text-sm font-medium">{item.title}</p><p className="mt-1 text-xs text-muted-foreground">{item.detail}</p></div><span className={"rounded px-2 py-1 text-xs font-semibold tabular-nums "+(item.count>0&&item.tone==="warning"?"bg-amber-500/10 text-amber-700":"bg-muted text-muted-foreground")}>{item.count}</span></div>)}</div></article><button onClick={downloadCsv} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><Download className="size-4"/>Export current list (CSV)</button></section>:null}
  {pageSlug==="applications"&&<section className="rounded-lg border bg-card p-4"><div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h3 className="font-semibold">Annual leave balances · {new Date().getFullYear()}</h3><p className="mt-1 text-xs text-muted-foreground">Approved leave is deducted from this yearly balance.</p></div><div className="flex items-end gap-2"><label className="text-xs text-muted-foreground">Carry-forward cap (days)<input type="number" min="0" step="0.5" value={carryForwardCap} onChange={e=>setCarryForwardCap(e.target.value)} className="mt-1 h-9 w-24 rounded-md border bg-background px-2 text-sm text-foreground"/></label><button onClick={()=>void rolloverLeaveBalances()} className="h-9 rounded-md border px-3 text-xs">Carry forward last year</button></div></div>{leaveBalances.length===0?<p className="text-sm text-muted-foreground">No leave balances are available yet. Add an active leave type to initialize balances.</p>:<div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="py-2">Employee</th><th>Leave type</th><th>Allocated</th><th>Carry forward</th><th>Used</th><th>Available</th></tr></thead><tbody>{leaveBalances.map(b=><tr key={b.id} className="border-b last:border-0"><td className="py-2">{staffName(b.staff_id)}</td><td>{leaveTypes.find(t=>t.id===b.leave_type_id)?.name??"Leave"}</td><td>{b.allocated_days}</td><td>{b.carried_forward_days}</td><td>{b.used_days}</td><td className="font-semibold">{Number(b.allocated_days)+Number(b.carried_forward_days)-Number(b.used_days)}</td></tr>)}</tbody></table></div>}</section>}
  {pageSlug==="payroll"&&<section className="rounded-lg border bg-card p-4"><div className="mb-3"><h3 className="font-semibold">Payroll period control</h3><p className="mt-1 text-xs text-muted-foreground">Approve a draft, lock the approved period, then post salary payments.</p></div>{periods.length===0?<p className="text-sm text-muted-foreground">No payroll periods created yet.</p>:<div className="space-y-2">{periods.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"><div><p className="text-sm font-medium">{p.period_name}</p><p className="text-xs text-muted-foreground">{p.period_start} – {p.period_end} · {p.status}</p></div><div className="flex flex-wrap gap-2">{p.status==="draft"&&<button onClick={()=>void payrollAction(p.id,"approve")} className="rounded border px-3 py-1.5 text-xs">Approve</button>}{p.status==="approved"&&<button onClick={()=>void payrollAction(p.id,"lock")} className="rounded border px-3 py-1.5 text-xs">Lock period</button>}{["approved","locked"].includes(p.status)&&<button onClick={()=>void payrollAction(p.id,"pay",window.prompt("Payment reference (optional)")??"")} className="rounded border px-3 py-1.5 text-xs">Post payments</button>}<span className={"rounded-full px-2 py-1 text-xs "+statusTone(p.status)}>{p.status}</span></div></div>)}</div>}</section>}
  {["employees","employee-documents","attendance","applications","payroll","schedule-override","work-schedules","settings"].includes(pageSlug)&&<HRFormSurface modal={pageSlug==="employees"} open={showEmployeeForm} onOpenChange={setShowEmployeeForm}><form id="hr-form" onSubmit={submit} className="space-y-5 rounded-xl border bg-card p-4 sm:p-6"><div className="flex items-start justify-between gap-3 border-b pb-3"><div><h3 className="font-semibold">{pageSlug==="employees"?"Add employee profile":pageSlug==="employee-documents"?"Upload employee document":pageSlug==="attendance"?"Record employee attendance":pageSlug==="applications"?"New leave application":pageSlug==="payroll"?"Create payroll record":pageSlug==="settings"?"Add leave type":pageSlug==="work-schedules"?"Create work schedule":"Create schedule override"}</h3><p className="mt-1 text-xs text-muted-foreground">All records are scoped to the active school.</p></div>{pageSlug==="employees"&&<button type="button" onClick={()=>setShowEmployeeForm(false)} className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Close employee form"><X className="size-4"/></button>}</div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
   {["employees","employee-documents","attendance","applications","payroll","schedule-override"].includes(pageSlug)&&<label className="space-y-1 text-xs font-medium">Employee *<select required value={form.staff_id??""} onChange={e=>set("staff_id",e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select employee</option>{staff.map(s=><option key={s.id} value={s.id}>{s.employee_code} · {s.full_name}</option>)}</select></label>}
   {pageSlug==="employee-documents"&&<><SelectField label="Document type" value={form.document_type??""} change={v=>set("document_type",v)} options={["appointment_letter","contract","national_id","qualification","certificate","other"]} labels={["Appointment letter","Employment contract","National ID","Academic qualification","Certificate","Other"]}/><Field label="Document title" value={form.title??""} change={v=>set("title",v)}/><Field label="Expiry date (optional)" type="date" value={form.expires_at??""} change={v=>set("expires_at",v)}/><label className="space-y-1 text-xs font-medium">File (PDF/JPG/PNG · max 10 MB)<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>setUploadFile(e.target.files?.[0]??null)} className="block h-10 w-full rounded-md border bg-background px-2 py-1.5 text-sm font-normal"/></label></>}
   {pageSlug==="employees"&&<><Field label="Department" value={form.department??""} change={v=>set("department",v)}/><Field label="Email" type="email" value={form.email??""} change={v=>set("email",v)}/><SelectField label="Employment type" value={form.employment_type??"permanent"} change={v=>set("employment_type",v)} options={["permanent","contract","part_time","temporary","intern"]}/><SelectField label="Employment status" value={form.employment_status??"active"} change={v=>set("employment_status",v)} options={["active","probation","on_leave","suspended","resigned","terminated"]}/><Field label="Date of birth" type="date" value={form.date_of_birth??""} change={v=>set("date_of_birth",v)}/><Field label="Confirmation date" type="date" value={form.confirmation_date??""} change={v=>set("confirmation_date",v)}/><Field label="Contract end date" type="date" value={form.contract_end_date??""} change={v=>set("contract_end_date",v)}/><Field label="National ID" value={form.national_id??""} change={v=>set("national_id",v)}/><Field label="Present address" value={form.present_address??""} change={v=>set("present_address",v)}/><Field label="Permanent address" value={form.permanent_address??""} change={v=>set("permanent_address",v)}/><Field label="Bank name" value={form.bank_name??""} change={v=>set("bank_name",v)}/><Field label="Bank account name" value={form.bank_account_name??""} change={v=>set("bank_account_name",v)}/><Field label="Bank account number" value={form.bank_account_number??""} change={v=>set("bank_account_number",v)}/> <SelectField label="Gender" value={form.gender??""} change={v=>set("gender",v)} options={["male","female","other"]}/><Field label="Emergency contact" value={form.emergency_contact_name??""} change={v=>set("emergency_contact_name",v)}/><Field label="Emergency phone" value={form.emergency_contact_phone??""} change={v=>set("emergency_contact_phone",v)}/></>}
   {pageSlug==="attendance"&&<><Field label="Date" type="date" value={form.attendance_date??today()} change={v=>set("attendance_date",v)}/><SelectField label="Status" value={form.status??"present"} change={v=>set("status",v)} options={["present","absent","late","half_day","on_leave","holiday"]}/><Field label="Check in" type="time" value={form.check_in??""} change={v=>set("check_in",v)}/><Field label="Check out" type="time" value={form.check_out??""} change={v=>set("check_out",v)}/><Field label="Remarks" value={form.remarks??""} change={v=>set("remarks",v)}/></>}
   {pageSlug==="applications"&&<><SelectField label="Leave type" value={form.leave_type_id??""} change={v=>set("leave_type_id",v)} options={leaveTypes.map(t=>t.id)} labels={leaveTypes.map(t=>t.name)}/><Field label="Start date" type="date" value={form.start_date??""} change={v=>set("start_date",v)}/><Field label="End date" type="date" value={form.end_date??""} change={v=>set("end_date",v)}/><Field label="Reason" value={form.reason??""} change={v=>set("reason",v)}/></>}
   {pageSlug==="payroll"&&<><SelectField label="Record type" value={form.mode??"period"} change={v=>set("mode",v)} options={["period","entry"]} labels={["Payroll period","Employee salary"]}/>{form.mode==="entry"?<><SelectField label="Payroll period" value={form.payroll_period_id??""} change={v=>set("payroll_period_id",v)} options={periods.map(p=>p.id)} labels={periods.map(p=>p.period_name)}/><Field label="Basic salary (BDT)" type="number" value={form.basic_salary??""} change={v=>set("basic_salary",v)}/><Field label="Allowances" type="number" value={form.allowances??"0"} change={v=>set("allowances",v)}/><Field label="Bonus" type="number" value={form.bonus??"0"} change={v=>set("bonus",v)}/><Field label="Deductions" type="number" value={form.deductions??"0"} change={v=>set("deductions",v)}/></>:<><Field label="Period name" value={form.period_name??""} change={v=>set("period_name",v)}/><Field label="Start date" type="date" value={form.period_start??""} change={v=>set("period_start",v)}/><Field label="End date" type="date" value={form.period_end??""} change={v=>set("period_end",v)}/><Field label="Payment date" type="date" value={form.payment_date??""} change={v=>set("payment_date",v)}/></>}</>}
   {pageSlug==="work-schedules"&&<><Field label="Schedule name" value={form.name??""} change={v=>set("name",v)}/><Field label="Starts at" type="time" value={form.starts_at??"09:00"} change={v=>set("starts_at",v)}/><Field label="Ends at" type="time" value={form.ends_at??"17:00"} change={v=>set("ends_at",v)}/><Field label="Break (minutes)" type="number" value={form.break_minutes??"60"} change={v=>set("break_minutes",v)}/><SelectField label="Default schedule" value={form.is_default??"false"} change={v=>set("is_default",v)} options={["true","false"]} labels={["Yes","No"]}/></>}
   {pageSlug==="schedule-override"&&<><Field label="Override date" type="date" value={form.override_date??today()} change={v=>set("override_date",v)}/><Field label="Starts at" type="time" value={form.starts_at??"09:00"} change={v=>set("starts_at",v)}/><Field label="Ends at" type="time" value={form.ends_at??"17:00"} change={v=>set("ends_at",v)}/><Field label="Reason" value={form.reason??""} change={v=>set("reason",v)}/></>}
   {pageSlug==="settings"&&<><Field label="Leave type name" value={form.name??""} change={v=>set("name",v)}/><Field label="Annual quota (days)" type="number" value={form.annual_quota??"0"} change={v=>set("annual_quota",v)}/><SelectField label="Paid leave" value={form.is_paid??"true"} change={v=>set("is_paid",v)} options={["true","false"]} labels={["Paid","Unpaid"]}/></>}
  </div><button disabled={saving} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving?"Saving...":"Save record"}</button></form></HRFormSurface>}
  <section className="overflow-hidden rounded-lg border bg-card"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="font-semibold">{title} records</h3><p className="mt-1 text-xs text-muted-foreground">{totalRows.toLocaleString()} records · Showing page {pageIndex+1} · {HR_PAGE_SIZE} per page</p></div><div className="flex gap-2"><div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search..." className="h-9 w-48 rounded-md border bg-background pl-8 pr-3 text-sm"/></div><button onClick={downloadCsv} className="rounded-md border px-3 text-sm" title="Export CSV"><Download className="size-4"/></button></div></div>
   {loading?<p className="p-10 text-center text-sm text-muted-foreground">Loading HR records...</p>:visible.length===0?<p className="p-10 text-center text-sm text-muted-foreground">No records found.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Employee / Record</th><th className="px-4 py-3">Date / Period</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Details</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{visible.map(r=><tr key={r.id}><td className="px-4 py-3 font-medium">{r.staff_id?staffName(r.staff_id):r.full_name??r.employee_code??r.period_name??r.name??r.title??"Record"}<p className="text-xs text-muted-foreground">{r.employee_code??r.department??r.reason??r.period_name??r.name??""}</p></td><td className="px-4 py-3 text-muted-foreground">{r.attendance_date??r.start_date??r.period_start??r.override_date??r.created_at?.slice(0,10)??"—"}</td><td className="px-4 py-3"><span className={"rounded-full px-2 py-1 text-xs "+statusTone(r.status??r.employment_status??r.payment_status??"pending")}>{r.status??r.employment_status??r.payment_status??"active"}</span></td><td className="px-4 py-3 text-xs text-muted-foreground">{r.title??r.reason??r.remarks??(r.net_salary!=null?money(Number(r.net_salary)):r.file_name??r.email??r.employment_type??"—")}</td><td className="px-4 py-3">{pageSlug==="employee-documents"?<button onClick={()=>void downloadDocument(r)} className="rounded border px-2 py-1 text-xs">Download</button>:pageSlug==="payroll"?<button onClick={()=>printPayslip(r)} className="rounded border px-2 py-1 text-xs">Print payslip</button>:r.status==="pending"&&["applications","profile-update-requests","schedule-override"].includes(pageSlug)?<div className="flex gap-1"><button onClick={()=>void review(pageSlug==="applications"?"hr_leave_applications":pageSlug==="profile-update-requests"?"hr_profile_update_requests":"hr_schedule_overrides",r.id,"approved")} className="rounded border px-2 py-1 text-xs text-emerald-700">Approve</button><button onClick={()=>void review(pageSlug==="applications"?"hr_leave_applications":pageSlug==="profile-update-requests"?"hr_profile_update_requests":"hr_schedule_overrides",r.id,"rejected")} className="rounded border px-2 py-1 text-xs text-red-700">Reject</button></div>:<span className="text-xs text-muted-foreground">—</span>}</td></tr>)}</tbody></table></div>}
   <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3"><p className="text-xs text-muted-foreground">Search and CSV export apply to the current page.</p><div className="flex items-center gap-2"><button type="button" disabled={pageIndex===0||loading} onClick={()=>setPageIndex(value=>Math.max(0,value-1))} className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-40">Previous</button><span className="text-xs tabular-nums text-muted-foreground">Page {pageIndex+1} of {Math.max(1,Math.ceil(totalRows/HR_PAGE_SIZE))}</span><button type="button" disabled={loading||(pageIndex+1)*HR_PAGE_SIZE>=totalRows} onClick={()=>setPageIndex(value=>value+1)} className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-40">Next</button></div></div>
  </section>
 </div>;
}

function Field({label,value,change,type="text"}:{label:string;value:string;change:(v:string)=>void;type?:string}){return <label className="space-y-1 text-xs font-medium">{label}<input type={type} value={value} onChange={e=>change(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm font-normal" /></label>}
function SelectField({label,value,change,options,labels=options}:{label:string;value:string;change:(v:string)=>void;options:string[];labels?:string[]}){return <label className="space-y-1 text-xs font-medium">{label}<select value={value} onChange={e=>change(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm font-normal"><option value="">Select</option>{options.map((v,i)=><option key={v} value={v}>{labels[i]??v}</option>)}</select></label>}


function HRFormSurface({modal,open,onOpenChange,children}:{modal:boolean;open:boolean;onOpenChange:(open:boolean)=>void;children:ReactNode}) {
 return modal ? <FormSurface open={open} onOpenChange={onOpenChange} size="wide">{children}</FormSurface> : <>{children}</>;
}
