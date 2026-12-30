import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import ModuleLoadingState from "@/components/modules/module-loading-state";
import { FormSurface } from "@/components/ui/form-surface";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { CalendarDays, CircleDollarSign, ClipboardList, FileText, Plus, RefreshCw, Search, Users, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { localDateInputValue } from "@/lib/date-only";

type ApplicantChoice = { id: string; applicant_no: string; full_name: string };
const ADMISSION_PAGE_SIZE = 50;
type Applicant = {
  id: string; applicant_no: string; full_name: string; date_of_birth: string | null; gender: string | null;
  guardian_name: string | null; guardian_phone: string | null; applicant_phone: string | null; applicant_email: string | null;
  father_name: string | null; mother_name: string | null; present_address: string | null; previous_school: string | null;
  applied_class_id: string | null; applied_session_id: string | null; application_fee: number; status: string;
  applied_at: string; remarks: string | null; converted_student_id: string | null;
};
type Choice = { id: string; name: string };
type Assessment = { id: string; applicant_id: string; title: string; assessment_date: string | null; total_marks: number; obtained_marks: number | null; status: string; notes: string | null };
type Paper = { id: string; title: string; applied_class_id: string | null; subject_id: string | null; academic_session_id: string | null; exam_date: string | null; duration_minutes: number; total_marks: number; instructions: string | null; storage_path: string | null; status: string };
type Collection = { id: string; applicant_id: string; receipt_no: string; amount: number; payment_method: string; transaction_reference: string | null; payment_status: string; paid_at: string; reversal_reason?: string | null };
type ApprovalStep = { id: string; step_order: number; step_name: string; permission_key: string; is_required: boolean };
type ApprovalRequest = { id: string; applicant_id: string; status: string; current_step: number; submitted_at: string };
type ApprovalAction = { id: string; request_id: string; step_order: number; step_name: string; action: string; comment: string | null; acted_at: string };
type Tab = "overview" | "applicants" | "approvals" | "assessments" | "question-papers" | "collections" | "settings";
const statuses = ["submitted","under_review","assessment_scheduled","waitlisted","pending_approval","accepted","rejected","enrolled","withdrawn"];
const statusLabel = (value: string) => value.replaceAll("_"," ").replace(/\b\w/g,(c)=>c.toUpperCase());
const money = (value: number) => new Intl.NumberFormat("en-BD",{style:"currency",currency:"BDT",maximumFractionDigits:0}).format(Number(value)||0);
const today = () => localDateInputValue();
const emptyApplicant = { full_name:"", date_of_birth:"", gender:"", father_name:"", mother_name:"", guardian_name:"", guardian_phone:"", applicant_phone:"", applicant_email:"", present_address:"", previous_school:"", applied_class_id:"", applied_session_id:"", application_fee:"", remarks:"" };

export default function AdmissionPage({ schoolId, pageSlug = "overview" }: { schoolId: string; pageSlug?: string }) {
  const confirmDialog = useConfirmDialog();
  const [tab,setTab]=useState<Tab>(pageSlug as Tab);
  useEffect(() => {
    const nextTab = (["overview", "applicants", "approvals", "assessments", "question-papers", "collections", "settings"] as const).includes(pageSlug as Tab)
      ? pageSlug as Tab
      : "overview";
    setTab(nextTab);
  }, [pageSlug]);
  const [applicants,setApplicants]=useState<Applicant[]>([]);
  const [applicantChoices,setApplicantChoices]=useState<ApplicantChoice[]>([]);
  const [applicantPage,setApplicantPage]=useState(0);
  const [assessmentPage,setAssessmentPage]=useState(0);
  const [collectionPage,setCollectionPage]=useState(0);
  const [applicantTotal,setApplicantTotal]=useState(0);
  const [assessmentTotal,setAssessmentTotal]=useState(0);
  const [collectionTotal,setCollectionTotal]=useState(0);
  const [dashboardSummary,setDashboardSummary]=useState({total_applicants:0,under_review:0,accepted:0,fees_collected:0,paid_receipts:0});
  const [assessments,setAssessments]=useState<Assessment[]>([]);
  const [papers,setPapers]=useState<Paper[]>([]);
  const [collections,setCollections]=useState<Collection[]>([]);
  const [approvalSteps,setApprovalSteps]=useState<ApprovalStep[]>([]);
  const [approvalRequests,setApprovalRequests]=useState<ApprovalRequest[]>([]);
  const [approvalActions,setApprovalActions]=useState<ApprovalAction[]>([]);
  const [approvalComment,setApprovalComment]=useState<Record<string,string>>({});
  const [newStep,setNewStep]=useState({step_name:"",permission_key:"admission.approvals.first_review"});

  const [classes,setClasses]=useState<Choice[]>([]);
  const [sections,setSections]=useState<(Choice & {class_id:string})[]>([]);
  const [sessions,setSessions]=useState<Choice[]>([]);
  const [subjects,setSubjects]=useState<Choice[]>([]);
  const [classSubjectMappings,setClassSubjectMappings]=useState<{class_id:string;subject_id:string}[]>([]);
  const [search,setSearch]=useState("");
  const [statusFilter,setStatusFilter]=useState("all");
  const [showApplicantForm,setShowApplicantForm]=useState(false);
  const [editingApplicant,setEditingApplicant]=useState<string|null>(null);
  const [applicantForm,setApplicantForm]=useState(emptyApplicant);
  const [showAssessmentForm,setShowAssessmentForm]=useState(false);
  const [assessmentForm,setAssessmentForm]=useState({applicant_id:"",title:"Admission test",assessment_date:today(),total_marks:"100",obtained_marks:"",status:"scheduled",notes:""});
  const [showPaperForm,setShowPaperForm]=useState(false);
  const [paperFile,setPaperFile]=useState<File|null>(null);
  const [conversionApplicant,setConversionApplicant]=useState<Applicant|null>(null);
  const [conversionForm,setConversionForm]=useState({student_code:"",section_id:"",roll_number:""});
  const [reversalCollection,setReversalCollection]=useState<Collection|null>(null);
  const [reversalForm,setReversalForm]=useState({action:"refunded",reason:""});
  const [paperForm,setPaperForm]=useState({title:"",applied_class_id:"",subject_id:"",academic_session_id:"",exam_date:"",duration_minutes:"60",total_marks:"100",instructions:"",status:"draft"});
  const [showCollectionForm,setShowCollectionForm]=useState(false);
  const [collectionForm,setCollectionForm]=useState({applicant_id:"",amount:"",payment_method:"cash",transaction_reference:"",notes:""});
  const [settings,setSettings]=useState({admission_open:true,application_fee:"0",academic_session_id:"",instructions:""});
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Supabase custom schema client is registered at runtime.
  const admission=useMemo(()=> (supabase as any).schema("admission"),[]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Supabase custom schema client is registered at runtime.
  const academics=useMemo(()=> (supabase as any).schema("academics"),[]);

  const load=useCallback(async()=>{
    if(!schoolId)return;
    setLoading(true);setError("");
    const [a,as,p,c,cl,se,su,cs,sc,st,apSteps,apRequests,apActions,applicantChoiceRows,summary]=await Promise.all([
      admission.from("applicants").select("*",{count:"exact"}).eq("school_id",schoolId).order("applied_at",{ascending:false}).order("id",{ascending:false}).range(applicantPage*ADMISSION_PAGE_SIZE,(applicantPage+1)*ADMISSION_PAGE_SIZE-1),
      admission.from("assessments").select("*",{count:"exact"}).eq("school_id",schoolId).order("assessment_date",{ascending:true}).order("id",{ascending:true}).range(assessmentPage*ADMISSION_PAGE_SIZE,(assessmentPage+1)*ADMISSION_PAGE_SIZE-1),
      admission.from("question_papers").select("*").eq("school_id",schoolId).order("created_at",{ascending:false}).limit(300),
      admission.from("collections").select("*",{count:"exact"}).eq("school_id",schoolId).order("paid_at",{ascending:false}).order("id",{ascending:false}).range(collectionPage*ADMISSION_PAGE_SIZE,(collectionPage+1)*ADMISSION_PAGE_SIZE-1),
      academics.from("classes").select("id,name").eq("school_id",schoolId).order("numeric_level"),
      academics.from("academic_sessions").select("id,name").eq("school_id",schoolId).order("start_date",{ascending:false}),
      academics.from("subjects").select("id,name").eq("school_id",schoolId).order("name"),
      academics.from("class_subjects").select("class_id,subject_id").eq("school_id",schoolId),
      academics.from("sections").select("id,name,class_id").eq("school_id",schoolId).order("name"),
      admission.from("school_settings").select("*").eq("school_id",schoolId).maybeSingle(),
      admission.from("approval_steps").select("*").eq("school_id",schoolId).order("step_order"),
      admission.from("approval_requests").select("*").eq("school_id",schoolId).order("submitted_at",{ascending:false}).limit(300),
      admission.from("approval_actions").select("*").eq("school_id",schoolId).order("acted_at",{ascending:false}).limit(1000),
      admission.from("applicants").select("id,applicant_no,full_name").eq("school_id",schoolId).order("applied_at",{ascending:false}).limit(2000),
      admission.rpc("get_admission_dashboard_summary",{p_school_id:schoolId}),
    ]);
    const failure=[a,as,p,c,cl,se,su,cs,sc,st,apSteps,apRequests,apActions,applicantChoiceRows,summary].find(x=>x.error);
    if(failure?.error)setError(failure.error.message);
    setApplicants(a.data??[]);setAssessments(as.data??[]);setPapers(p.data??[]);setCollections(c.data??[]);
    setApplicantChoices((applicantChoiceRows.data??[]) as ApplicantChoice[]);
    setApplicantTotal(a.count??0);setAssessmentTotal(as.count??0);setCollectionTotal(c.count??0);
    if(summary.data)setDashboardSummary(summary.data as typeof dashboardSummary);
    setClasses(cl.data??[]);setSessions(se.data??[]);setSubjects(su.data??[]);setClassSubjectMappings(cs.data??[]);setSections(sc.data??[]);
    setApprovalSteps(apSteps.data??[]);setApprovalRequests(apRequests.data??[]);setApprovalActions(apActions.data??[]);
    if(st.data)setSettings({admission_open:st.data.admission_open,application_fee:String(st.data.application_fee??0),academic_session_id:st.data.academic_session_id??"",instructions:st.data.instructions??""});
    setLoading(false);
  },[schoolId,admission,academics,applicantPage,assessmentPage,collectionPage]);
  useEffect(()=>{void load();},[load]);

  const filtered=useMemo(()=>applicants.filter(a=>{
    const matchesStatus=statusFilter==="all"||a.status===statusFilter;
    const q=search.trim().toLowerCase();
    return matchesStatus&&(!q||[a.applicant_no,a.full_name,a.guardian_name,a.guardian_phone,a.applicant_phone,a.applicant_email].some(v=>(v??"").toLowerCase().includes(q)));
  }),[applicants,statusFilter,search]);
  const className=(id:string|null)=>classes.find(x=>x.id===id)?.name??"—";
  const applicantName=(id:string)=>applicantChoices.find(x=>x.id===id)?.full_name??"Applicant";
  const availablePaperSubjects=paperForm.applied_class_id
    ? subjects.filter(subject=>classSubjectMappings.some(mapping=>mapping.class_id===paperForm.applied_class_id&&mapping.subject_id===subject.id))
    : [];
  const paidTotal=Number(dashboardSummary.fees_collected??0);
  const stat=(status:string)=>status==="under_review"?dashboardSummary.under_review:status==="accepted"?dashboardSummary.accepted:applicants.filter(x=>x.status===status).length;

  function editApplicant(a:Applicant){
    setEditingApplicant(a.id);
    setApplicantForm({full_name:a.full_name,date_of_birth:a.date_of_birth??"",gender:a.gender??"",father_name:a.father_name??"",mother_name:a.mother_name??"",guardian_name:a.guardian_name??"",guardian_phone:a.guardian_phone??"",applicant_phone:a.applicant_phone??"",applicant_email:a.applicant_email??"",present_address:a.present_address??"",previous_school:a.previous_school??"",applied_class_id:a.applied_class_id??"",applied_session_id:a.applied_session_id??"",application_fee:String(a.application_fee??0),remarks:a.remarks??""});
    setShowApplicantForm(true);
  }
  async function saveApplicant(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");setNotice("");
    const payload={...applicantForm,date_of_birth:applicantForm.date_of_birth||null,gender:applicantForm.gender||null,father_name:applicantForm.father_name||null,mother_name:applicantForm.mother_name||null,guardian_name:applicantForm.guardian_name||null,guardian_phone:applicantForm.guardian_phone||null,applicant_phone:applicantForm.applicant_phone||null,applicant_email:applicantForm.applicant_email||null,present_address:applicantForm.present_address||null,previous_school:applicantForm.previous_school||null,applied_class_id:applicantForm.applied_class_id||null,applied_session_id:applicantForm.applied_session_id||null,application_fee:Number(applicantForm.application_fee)||0,remarks:applicantForm.remarks||null};
    if(editingApplicant) {
      const {error:saveError}=await admission.rpc("update_school_applicant",{p_school_id:schoolId,p_applicant_id:editingApplicant,p_payload:payload});
      setSaving(false);
      if(saveError){setError(saveError.message);return;}
    } else {
      const {error:createError}=await admission.rpc("create_school_applicant",{p_school_id:schoolId,p_payload:payload});
      setSaving(false);
      if(createError){setError(createError.message);return;}
    }
    setNotice(editingApplicant?"Applicant updated.":"Application received and applicant number generated.");
    setShowApplicantForm(false);setEditingApplicant(null);setApplicantForm(emptyApplicant);await load();
  }
  async function submitForApproval(id:string){
    setSaving(true);setError("");
    const {error:e}=await admission.rpc("start_applicant_approval",{p_school_id:schoolId,p_applicant_id:id});
    setSaving(false);if(e){setError(e.message);return;}setNotice("Application submitted to the approval workflow.");await load();
  }
  async function decideApproval(requestId:string,decision:"approved"|"rejected"){
    setSaving(true);setError("");
    const {data,error:e}=await admission.rpc("decide_applicant_approval",{p_school_id:schoolId,p_request_id:requestId,p_decision:decision,p_comment:approvalComment[requestId]||null});
    setSaving(false);if(e){setError(e.message);return;}
    setNotice(decision==="rejected"?"Application rejected with an audit record.":data==="approved"?"All approval stages completed. Applicant accepted.":"Approval recorded; forwarded to the next stage.");
    setApprovalComment(v=>({...v,[requestId]:""}));await load();
  }
  async function addApprovalStep(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");
    const {error:e2}=await admission.from("approval_steps").insert({school_id:schoolId,step_order:(approvalSteps.at(-1)?.step_order??0)+1,step_name:newStep.step_name.trim(),permission_key:newStep.permission_key,is_required:true});
    setSaving(false);if(e2){setError(e2.message);return;}setNewStep({step_name:"",permission_key:"admission.approvals.first_review"});setNotice("Approval stage added.");await load();
  }
  async function removeApprovalStep(step:ApprovalStep){
    if(!(await confirmDialog({title:"Remove approval stage?",message:"Remove this approval stage? Existing approval history will remain.",confirmLabel:"Remove stage",destructive:true})))return;
    setSaving(true);setError("");const {error:e}=await admission.from("approval_steps").delete().eq("id",step.id).eq("school_id",schoolId);
    setSaving(false);if(e){setError(e.message);return;}setNotice("Approval stage removed.");await load();
  }
  async function changeStatus(id:string,status:string){
    setSaving(true);setError("");
    const {error:e}=await admission.rpc("review_applicant",{p_school_id:schoolId,p_applicant_id:id,p_status:status});
    setSaving(false);if(e)setError(e.message);else{setNotice("Application status updated.");await load();}
  }
  async function enrollApplicant(event:FormEvent){
    event.preventDefault();if(!conversionApplicant)return;setSaving(true);setError("");
    const {error:e}=await admission.rpc("review_applicant",{p_school_id:schoolId,p_applicant_id:conversionApplicant.id,p_status:"enrolled",p_student_code:conversionForm.student_code,p_section_id:conversionForm.section_id,p_roll_number:conversionForm.roll_number||null});
    setSaving(false);if(e){setError(e.message);return;}
    setNotice("Applicant enrolled and student record created.");setConversionApplicant(null);await load();
  }
  async function saveAssessment(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");
    const total=Number(assessmentForm.total_marks);const obtained=assessmentForm.obtained_marks===""?null:Number(assessmentForm.obtained_marks);
    if(!assessmentForm.title.trim()||!Number.isFinite(total)||total<=0||(obtained!==null&&(!Number.isFinite(obtained)||obtained<0||obtained>total))||(assessmentForm.status==="completed"&&obtained===null)||(assessmentForm.status==="scheduled"&&!assessmentForm.assessment_date)){
      setSaving(false);setError("Enter a title, valid marks and a date for scheduled assessments. Completed assessments require a score.");return;
    }
    const {error:e2}=await admission.from("assessments").insert({...assessmentForm,school_id:schoolId,assessment_date:assessmentForm.assessment_date||null,total_marks:total,obtained_marks:obtained});
    setSaving(false);if(e2){setError(e2.message);return;}setNotice("Assessment saved.");setShowAssessmentForm(false);await load();
  }
  async function savePaper(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");
    let storagePath:string|null=null;
    try{
      if(!paperForm.title.trim()||Number(paperForm.duration_minutes)<=0||Number(paperForm.total_marks)<=0)throw new Error("Enter a title, positive duration and total marks.");
      if(paperFile&&(paperFile.type!=="application/pdf"||paperFile.size>10*1024*1024))throw new Error("Question paper must be a PDF no larger than 10 MB.");
      if(paperForm.status==="published"&&!paperFile)throw new Error("Upload the PDF before publishing the question paper.");
      if(paperForm.subject_id&&(!paperForm.applied_class_id||!classSubjectMappings.some(mapping=>mapping.class_id===paperForm.applied_class_id&&mapping.subject_id===paperForm.subject_id)))throw new Error("Select a subject mapped to the chosen class.");

      const paperId=crypto.randomUUID();
      if(paperFile){
        storagePath=schoolId+"/"+paperId+"/"+paperFile.name.replace(/[^a-zA-Z0-9._-]/g,"_");
        const {error:uploadError}=await supabase.storage.from("admission-question-papers").upload(storagePath,paperFile,{contentType:"application/pdf",upsert:false});
        if(uploadError)throw uploadError;
      }
      const payload={...paperForm,id:paperId,school_id:schoolId,applied_class_id:paperForm.applied_class_id||null,subject_id:paperForm.subject_id||null,academic_session_id:paperForm.academic_session_id||null,exam_date:paperForm.exam_date||null,duration_minutes:Number(paperForm.duration_minutes),total_marks:Number(paperForm.total_marks),storage_path:storagePath,status:paperForm.status};
      const {error:createError}=await admission.from("question_papers").insert(payload);
      if(createError)throw createError;

      setNotice("Question paper saved"+(storagePath?" with verified PDF file.":" as draft."));
      setShowPaperForm(false);setPaperFile(null);await load();
    }catch(err){
      const message=err instanceof Error?err.message:"Unable to save the question paper.";
      if(storagePath){
        const {error:cleanupError}=await supabase.storage.from("admission-question-papers").remove([storagePath]);
        if(cleanupError)setError(message+" Cleanup also failed: "+cleanupError.message+". The unlinked file remains at "+storagePath+".");
        else setError(message);
      }else setError(message);
    }finally{setSaving(false);}
  }
  async function saveCollection(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");
    const {data,error:e2}=await admission.rpc("record_collection",{p_school_id:schoolId,p_applicant_id:collectionForm.applicant_id,p_amount:Number(collectionForm.amount),p_payment_method:collectionForm.payment_method,p_transaction_reference:collectionForm.transaction_reference||null,p_notes:collectionForm.notes||null});
    setSaving(false);if(e2){setError(e2.message);return;}const receipt=Array.isArray(data)?data[0]?.receipt_no:data?.receipt_no;setNotice("Payment received. Receipt: "+(receipt??"generated"));setShowCollectionForm(false);await load();
  }
  async function reverseCollection(event:FormEvent){
    event.preventDefault();if(!reversalCollection)return;setSaving(true);setError("");
    const {error:e}=await admission.rpc("reverse_collection",{p_school_id:schoolId,p_collection_id:reversalCollection.id,p_action:reversalForm.action,p_reason:reversalForm.reason});
    setSaving(false);if(e){setError(e.message);return;}setNotice("Collection reversal recorded.");setReversalCollection(null);await load();
  }
  async function saveSettings(e:FormEvent){
    e.preventDefault();setSaving(true);setError("");
    const payload={school_id:schoolId,admission_open:settings.admission_open,application_fee:Number(settings.application_fee)||0,academic_session_id:settings.academic_session_id||null,instructions:settings.instructions||null};
    const {error:e2}=await admission.from("school_settings").upsert(payload,{onConflict:"school_id"});
    setSaving(false);if(e2){setError(e2.message);return;}setNotice("Admission settings saved.");await load();
  }

  const tabs:[Tab,string,typeof Users][]=[["overview","Overview",Users],["applicants","Applicants",Users],["approvals","Approvals",ClipboardList],["assessments","Assessments",ClipboardList],["question-papers","Question papers",FileText],["collections","Collections",CircleDollarSign],["settings","Settings",CalendarDays]];
  const field="h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring";
  const label="mb-1.5 block text-xs font-medium text-muted-foreground";
  const input=(name:keyof typeof applicantForm,caption:string,type="text")=><label className={label}>{caption}<input type={type} className={field} value={applicantForm[name]} onChange={e=>setApplicantForm(v=>({...v,[name]:e.target.value}))}/></label>;

  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><p className="text-xs font-medium text-muted-foreground">School operations / Admission</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Admission</h1><p className="mt-1 text-sm text-muted-foreground">Manage applications, selection, assessments and admission fees in one workspace.</p></div>
      <div className="flex gap-2"><button onClick={()=>void load()} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"><RefreshCw className="size-4"/>Refresh</button><button onClick={()=>{setEditingApplicant(null);setApplicantForm({...emptyApplicant,application_fee:settings.application_fee,applied_session_id:settings.academic_session_id});setShowApplicantForm(true);}} disabled={!settings.admission_open} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"><Plus className="size-4"/>New application</button></div>
    </header>
    <nav className="flex gap-1 overflow-x-auto border-b pb-px">{tabs.map(([key,title,Icon])=><button key={key} onClick={()=>setTab(key)} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-2.5 text-sm ${tab===key?"border-primary font-medium text-foreground":"border-transparent text-muted-foreground hover:text-foreground"}`}><Icon className="size-4"/>{title}</button>)}</nav>
    {error&&<p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
    {notice&&<p className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    {loading?<ModuleLoadingState label="admission" />:null}

    {!loading&&tab==="overview"&&<div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[[ "Total applicants",applicants.length,"All applications"],["Under review",stat("under_review"),"Being processed"],["Accepted",stat("accepted"),"Ready for enrollment"],["Fees collected",money(paidTotal),dashboardSummary.paid_receipts+" successful receipts"]].map(([title,value,desc])=><article key={String(title)} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{title}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p><p className="mt-1 text-xs text-muted-foreground">{desc}</p></article>)}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
        <section className="rounded-lg border bg-card"><div className="border-b p-4"><h2 className="text-sm font-semibold">Application pipeline</h2><p className="mt-1 text-xs text-muted-foreground">Current status of applications</p></div><div className="divide-y">{statuses.map(s=><div key={s} className="flex items-center justify-between px-4 py-3"><span className="text-sm">{statusLabel(s)}</span><span className="text-sm font-semibold tabular-nums">{stat(s)}</span></div>)}</div></section>
        <section className="rounded-lg border bg-card"><div className="border-b p-4"><h2 className="text-sm font-semibold">Recent applicants</h2><p className="mt-1 text-xs text-muted-foreground">Latest submissions</p></div><div className="divide-y">{applicants.slice(0,6).map(a=><button key={a.id} onClick={()=>{setTab("applicants");setSearch(a.applicant_no);}} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-muted/50"><span className="min-w-0"><span className="block truncate text-sm font-medium">{a.full_name}</span><span className="text-xs text-muted-foreground">{a.applicant_no}</span></span><span className="text-xs text-muted-foreground">{statusLabel(a.status)}</span></button>)}{!applicants.length&&<p className="p-6 text-center text-sm text-muted-foreground">No applications yet.</p>}</div></section>
      </div>
    </div>}

    {!loading&&tab==="applicants"&&<section className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h2 className="text-sm font-semibold">Applicants</h2><p className="mt-1 text-xs text-muted-foreground">{filtered.length} shown on this page · {applicantTotal} total applications</p></div><div className="flex flex-wrap gap-2"><div className="relative"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search this page by name, ID or phone" className={field+" w-56 pl-9"}/></div><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className={field+" w-44"}><option value="all">All statuses</option>{statuses.map(s=><option key={s} value={s}>{statusLabel(s)}</option>)}</select></div></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr>{["Applicant","Applicant ID","Class","Guardian contact","Applied","Status","Actions"].map(x=><th key={x} className="whitespace-nowrap px-4 py-3 font-medium">{x}</th>)}</tr></thead><tbody className="divide-y">{filtered.map(a=><tr key={a.id} className="hover:bg-muted/30"><td className="px-4 py-3"><p className="font-medium">{a.full_name}</p><p className="text-xs text-muted-foreground">{a.applicant_email||a.applicant_phone||"—"}</p></td><td className="whitespace-nowrap px-4 py-3 font-mono text-xs">{a.applicant_no}</td><td className="px-4 py-3">{className(a.applied_class_id)}</td><td className="whitespace-nowrap px-4 py-3">{a.guardian_phone||"—"}</td><td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{new Date(a.applied_at).toLocaleDateString()}</td><td className="px-4 py-3"><select value={a.status} disabled={saving||a.status==="enrolled"} onChange={e=>void changeStatus(a.id,e.target.value)} className="h-8 max-w-40 rounded-md border bg-background px-2 text-xs">{statuses.filter(s=>s!=="enrolled"&&(a.status!=="pending_approval"||s==="pending_approval"||s==="withdrawn")).map(s=><option key={s} value={s}>{statusLabel(s)}</option>)}</select>{(a.status==="accepted"||a.status==="waitlisted")&&!a.converted_student_id&&<button onClick={()=>{setConversionApplicant(a);setConversionForm({student_code:"",section_id:"",roll_number:""});}} className="ml-2 rounded-md border px-2 py-1.5 text-xs">Enroll</button>}</td><td className="px-4 py-3"><div className="flex gap-1"><button disabled={saving||["pending_approval","accepted","rejected","enrolled","withdrawn"].includes(a.status)} onClick={()=>void submitForApproval(a.id)} className="rounded-md border px-2.5 py-1.5 text-xs hover:bg-muted">Submit for approval</button><button onClick={()=>editApplicant(a)} className="rounded-md border px-2.5 py-1.5 text-xs hover:bg-muted">Edit</button></div></td></tr>)}{!filtered.length&&<tr><td colSpan={7} className="p-10 text-center text-sm text-muted-foreground">No matching applicants.</td></tr>}</tbody></table></div>
    <div className="flex items-center justify-between border-t p-3"><span className="text-xs text-muted-foreground">Page {applicantPage + 1} · {applicantTotal} total</span><div className="flex gap-2"><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={applicantPage === 0 || saving} onClick={() => setApplicantPage((v) => Math.max(0,v-1))}>Previous</button><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={(applicantPage+1)*ADMISSION_PAGE_SIZE >= applicantTotal || saving} onClick={() => setApplicantPage((v) => v+1)}>Next</button></div></div></section>}

    {!loading&&tab==="approvals"&&<div className="space-y-4">
      <section className="rounded-lg border bg-card">
        <div className="border-b p-4"><h2 className="text-sm font-semibold">Approval queue</h2><p className="mt-1 text-xs text-muted-foreground">Applications move through each configured stage. Each decision is recorded with reviewer and timestamp.</p></div>
        <div className="divide-y">{approvalRequests.filter(r=>r.status==="pending").map(r=>{
          const step=approvalSteps.find(s=>s.step_order===r.current_step);
          const applicant=applicants.find(a=>a.id===r.applicant_id);
          const history=approvalActions.filter(a=>a.request_id===r.id);
          return <article key={r.id} className="space-y-3 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-sm font-semibold">{applicant?.full_name??"Applicant"}</p><p className="text-xs text-muted-foreground">{applicant?.applicant_no??r.applicant_id} · Submitted {new Date(r.submitted_at).toLocaleString()}</p></div><span className="rounded-md border px-2 py-1 text-xs">{step?.step_name??"Stage "+r.current_step}</span></div>
            <textarea rows={2} maxLength={500} placeholder="Decision note (required for rejection)" value={approvalComment[r.id]??""} onChange={e=>setApprovalComment(v=>({...v,[r.id]:e.target.value}))} className="w-full rounded-md border bg-background p-2 text-sm"/>
            <div className="flex flex-wrap gap-2"><button disabled={saving} onClick={()=>void decideApproval(r.id,"approved")} className="h-8 rounded-md bg-primary px-3 text-xs text-primary-foreground">Approve stage</button><button disabled={saving||(approvalComment[r.id]??"").trim().length<5} onClick={()=>void decideApproval(r.id,"rejected")} className="h-8 rounded-md border px-3 text-xs">Reject application</button></div>
            {history.length>0&&<div className="border-t pt-2"><p className="mb-2 text-xs font-medium text-muted-foreground">Approval history</p>{history.map(h=><p key={h.id} className="text-xs text-muted-foreground">{h.step_name}: {statusLabel(h.action)} · {new Date(h.acted_at).toLocaleString()} {h.comment? "· "+h.comment:""}</p>)}</div>}
          </article>;
        })}{!approvalRequests.some(r=>r.status==="pending")&&<p className="p-8 text-center text-sm text-muted-foreground">No applications waiting for approval.</p>}</div>
      </section>
      <section className="rounded-lg border bg-card">
        <div className="border-b p-4"><h2 className="text-sm font-semibold">Approval stages</h2><p className="mt-1 text-xs text-muted-foreground">Configure the sequence and the permission required at each stage. Assign these permissions to your school's dynamic roles in Role & Permissions.</p></div>
        <div className="divide-y">{approvalSteps.map(s=><div key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3"><div><p className="text-sm font-medium">{s.step_order}. {s.step_name}</p><p className="text-xs text-muted-foreground">{s.permission_key}</p></div><button disabled={saving||approvalRequests.some(request=>request.status==="pending"&&request.current_step<=s.step_order)} title={approvalRequests.some(request=>request.status==="pending"&&request.current_step<=s.step_order)?"A pending request still needs this stage":undefined} onClick={()=>void removeApprovalStep(s)} className="rounded-md border px-2.5 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50">Remove</button></div>)}</div>
        <form onSubmit={addApprovalStep} className="grid gap-2 border-t p-4 sm:grid-cols-[1fr_1fr_auto]">
          <input required minLength={2} maxLength={80} value={newStep.step_name} onChange={e=>setNewStep(v=>({...v,step_name:e.target.value}))} placeholder="Stage name" className={field}/>
          <select value={newStep.permission_key} onChange={e=>setNewStep(v=>({...v,permission_key:e.target.value}))} className={field}><option value="admission.approvals.first_review">First-stage reviewer permission</option><option value="admission.approvals.final_approval">Final approval permission</option><option value="admission.approvals.configure">Approval manager permission</option></select>
          <button disabled={saving||!newStep.step_name.trim()} className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">Add stage</button>
        </form>
      </section>
      <section className="rounded-lg border bg-card"><div className="border-b p-4"><h2 className="text-sm font-semibold">Completed approvals</h2></div><div className="divide-y">{approvalRequests.filter(r=>r.status!=="pending").slice(0,30).map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm"><span>{applicantName(r.applicant_id)}</span><span className="text-xs text-muted-foreground">{statusLabel(r.status)} · {new Date(r.submitted_at).toLocaleDateString()}</span></div>)}</div></section>
    </div>}

    {!loading&&tab==="assessments"&&<section className="overflow-hidden rounded-lg border bg-card"><div className="flex items-center justify-between border-b p-4"><div><h2 className="text-sm font-semibold">Admission assessments</h2><p className="mt-1 text-xs text-muted-foreground">Schedule tests and record applicant results.</p></div><button onClick={()=>{setAssessmentForm(v=>({...v,applicant_id:applicantChoices[0]?.id??""}));setShowAssessmentForm(true);}} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm text-primary-foreground"><Plus className="size-4"/>Schedule assessment</button></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr>{["Applicant","Assessment","Date","Marks","Status"].map(x=><th key={x} className="px-4 py-3 font-medium">{x}</th>)}</tr></thead><tbody className="divide-y">{assessments.map(a=><tr key={a.id}><td className="px-4 py-3 font-medium">{applicantName(a.applicant_id)}</td><td className="px-4 py-3">{a.title}</td><td className="px-4 py-3">{a.assessment_date||"—"}</td><td className="px-4 py-3">{a.obtained_marks??"—"} / {a.total_marks}</td><td className="px-4 py-3">{statusLabel(a.status)}</td></tr>)}{!assessments.length&&<tr><td colSpan={5} className="p-10 text-center text-sm text-muted-foreground">No assessments scheduled.</td></tr>}</tbody></table></div><div className="flex items-center justify-between border-t p-3"><span className="text-xs text-muted-foreground">Page {assessmentPage + 1} · {assessmentTotal} total</span><div className="flex gap-2"><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={assessmentPage === 0 || saving} onClick={() => setAssessmentPage((v) => Math.max(0,v-1))}>Previous</button><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={(assessmentPage+1)*ADMISSION_PAGE_SIZE >= assessmentTotal || saving} onClick={() => setAssessmentPage((v) => v+1)}>Next</button></div></div></section>}

    {!loading&&tab==="question-papers"&&<section className="overflow-hidden rounded-lg border bg-card"><div className="flex items-center justify-between border-b p-4"><div><h2 className="text-sm font-semibold">Question papers</h2><p className="mt-1 text-xs text-muted-foreground">Maintain admission test paper metadata and instructions.</p></div><button onClick={()=>setShowPaperForm(true)} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm text-primary-foreground"><Plus className="size-4"/>New question paper</button></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr>{["Title","Class","Exam date","Duration","Total marks","Status"].map(x=><th key={x} className="px-4 py-3 font-medium">{x}</th>)}</tr></thead><tbody className="divide-y">{papers.map(p=><tr key={p.id}><td className="px-4 py-3 font-medium">{p.title}</td><td className="px-4 py-3">{className(p.applied_class_id)}</td><td className="px-4 py-3">{p.exam_date||"—"}</td><td className="px-4 py-3">{p.duration_minutes} min</td><td className="px-4 py-3">{p.total_marks}</td><td className="px-4 py-3">{statusLabel(p.status)}</td></tr>)}{!papers.length&&<tr><td colSpan={6} className="p-10 text-center text-sm text-muted-foreground">No question papers created.</td></tr>}</tbody></table></div></section>}

    {!loading&&tab==="collections"&&<section className="overflow-hidden rounded-lg border bg-card"><div className="flex items-center justify-between border-b p-4"><div><h2 className="text-sm font-semibold">Admission fee collections</h2><p className="mt-1 text-xs text-muted-foreground">Application fees and payment receipts.</p></div><button onClick={()=>{setCollectionForm(v=>({...v,applicant_id:applicants[0]?.id??"",amount:settings.application_fee}));setShowCollectionForm(true);}} className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm text-primary-foreground"><Plus className="size-4"/>Record payment</button></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr>{["Receipt","Applicant","Amount","Method","Reference","Paid at","Status"].map(x=><th key={x} className="px-4 py-3 font-medium">{x}</th>)}</tr></thead><tbody className="divide-y">{collections.map(c=><tr key={c.id}><td className="px-4 py-3 font-mono text-xs">{c.receipt_no}</td><td className="px-4 py-3">{applicantName(c.applicant_id)}</td><td className="px-4 py-3 font-medium">{money(c.amount)}</td><td className="px-4 py-3 capitalize">{c.payment_method}</td><td className="px-4 py-3">{c.transaction_reference||"—"}</td><td className="px-4 py-3">{new Date(c.paid_at).toLocaleDateString()}</td><td className="px-4 py-3"><span>{statusLabel(c.payment_status)}</span>{c.payment_status==="paid"&&<button onClick={()=>{setReversalCollection(c);setReversalForm({action:"refunded",reason:""});}} className="ml-2 rounded-md border px-2 py-1 text-xs">Refund / Void</button>}{c.reversal_reason&&<p className="mt-1 text-xs text-muted-foreground">{c.reversal_reason}</p>}</td></tr>)}{!collections.length&&<tr><td colSpan={7} className="p-10 text-center text-sm text-muted-foreground">No admission payments recorded.</td></tr>}</tbody></table></div><div className="flex items-center justify-between border-t p-3"><span className="text-xs text-muted-foreground">Page {collectionPage + 1} · {collectionTotal} total</span><div className="flex gap-2"><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={collectionPage === 0 || saving} onClick={() => setCollectionPage((v) => Math.max(0,v-1))}>Previous</button><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={(collectionPage+1)*ADMISSION_PAGE_SIZE >= collectionTotal || saving} onClick={() => setCollectionPage((v) => v+1)}>Next</button></div></div></section>}

    {!loading&&tab==="settings"&&<form onSubmit={saveSettings} className="max-w-3xl space-y-4 rounded-lg border bg-card p-5"><div><h2 className="text-sm font-semibold">Admission settings</h2><p className="mt-1 text-xs text-muted-foreground">Configure application availability, default fee and academic session.</p></div><label className="flex items-center justify-between rounded-md border p-3"><span><span className="block text-sm font-medium">Accepting applications</span><span className="text-xs text-muted-foreground">Allow staff to create new applications.</span></span><input type="checkbox" checked={settings.admission_open} onChange={e=>setSettings(v=>({...v,admission_open:e.target.checked}))} className="size-4 accent-primary"/></label><label className={label}>Default application fee (BDT)<input type="number" min="0" step="1" className={field} value={settings.application_fee} onChange={e=>setSettings(v=>({...v,application_fee:e.target.value}))}/></label><label className={label}>Default academic session<select className={field} value={settings.academic_session_id} onChange={e=>setSettings(v=>({...v,academic_session_id:e.target.value}))}><option value="">Select session</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className={label}>Application instructions<textarea rows={4} className="w-full rounded-md border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring" value={settings.instructions} onChange={e=>setSettings(v=>({...v,instructions:e.target.value}))}/></label><button disabled={saving} className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving?"Saving…":"Save settings"}</button></form>}

    {showApplicantForm&&<FormSurface open={showApplicantForm} onOpenChange={setShowApplicantForm} size="wide"><form onSubmit={saveApplicant} className="my-auto w-full max-w-3xl rounded-xl border bg-background shadow-2xl"><div className="flex items-center justify-between border-b p-4"><div><h2 className="font-semibold">{editingApplicant?"Edit applicant":"New admission application"}</h2><p className="mt-1 text-xs text-muted-foreground">Applicant ID will be generated automatically.</p></div><button type="button" onClick={()=>setShowApplicantForm(false)} className="rounded-md p-2 hover:bg-muted"><X className="size-4"/></button></div><div className="grid gap-3 p-4 sm:grid-cols-2">{input("full_name","Applicant full name")}{input("date_of_birth","Date of birth","date")}<label className={label}>Gender<select className={field} value={applicantForm.gender} onChange={e=>setApplicantForm(v=>({...v,gender:e.target.value}))}><option value="">Select gender</option><option>Male</option><option>Female</option><option>Other</option></select></label>{input("applicant_phone","Applicant phone","tel")}{input("applicant_email","Applicant email","email")}{input("father_name","Father's name")}{input("mother_name","Mother's name")}{input("guardian_name","Guardian name")}{input("guardian_phone","Guardian phone","tel")}<label className={label}>Applying for class<select className={field} value={applicantForm.applied_class_id} onChange={e=>setApplicantForm(v=>({...v,applied_class_id:e.target.value}))}><option value="">Select class</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className={label}>Academic session<select className={field} value={applicantForm.applied_session_id} onChange={e=>setApplicantForm(v=>({...v,applied_session_id:e.target.value}))}><option value="">Select session</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{input("application_fee","Application fee (BDT)","number")}{input("previous_school","Previous school")}<label className={label+" sm:col-span-2"}>Present address<textarea rows={2} className="w-full rounded-md border bg-background p-3 text-sm" value={applicantForm.present_address} onChange={e=>setApplicantForm(v=>({...v,present_address:e.target.value}))}/></label><label className={label+" sm:col-span-2"}>Remarks<textarea rows={2} className="w-full rounded-md border bg-background p-3 text-sm" value={applicantForm.remarks} onChange={e=>setApplicantForm(v=>({...v,remarks:e.target.value}))}/></label></div><div className="flex justify-end gap-2 border-t p-4"><button type="button" onClick={()=>setShowApplicantForm(false)} className="h-9 rounded-md border px-4 text-sm">Cancel</button><button disabled={saving} className="h-9 rounded-md bg-primary px-4 text-sm text-primary-foreground disabled:opacity-50">{saving?"Saving…":"Save application"}</button></div></form></FormSurface>}

    {showAssessmentForm&&<FormSurface open={showAssessmentForm} onOpenChange={setShowAssessmentForm} size="default"><form onSubmit={saveAssessment} className="w-full max-w-lg space-y-3 rounded-xl border bg-background p-5 shadow-2xl"><div className="flex items-center justify-between"><h2 className="font-semibold">Schedule assessment</h2><button type="button" onClick={()=>setShowAssessmentForm(false)}><X className="size-4"/></button></div><label className={label}>Applicant<select required className={field} value={assessmentForm.applicant_id} onChange={e=>setAssessmentForm(v=>({...v,applicant_id:e.target.value}))}><option value="">Select applicant</option>{applicantChoices.map(a=><option key={a.id} value={a.id}>{a.applicant_no} · {a.full_name}</option>)}</select></label><label className={label}>Assessment title<input required className={field} value={assessmentForm.title} onChange={e=>setAssessmentForm(v=>({...v,title:e.target.value}))}/></label><div className="grid grid-cols-2 gap-3"><label className={label}>Date<input type="date" required={assessmentForm.status==="scheduled"} className={field} value={assessmentForm.assessment_date} onChange={e=>setAssessmentForm(v=>({...v,assessment_date:e.target.value}))}/></label><label className={label}>Total marks<input type="number" min="1" className={field} value={assessmentForm.total_marks} onChange={e=>setAssessmentForm(v=>({...v,total_marks:e.target.value}))}/></label><label className={label}>Obtained marks<input type="number" required={assessmentForm.status==="completed"} min="0" max={assessmentForm.total_marks} className={field} value={assessmentForm.obtained_marks} onChange={e=>setAssessmentForm(v=>({...v,obtained_marks:e.target.value}))}/></label><label className={label}>Status<select className={field} value={assessmentForm.status} onChange={e=>setAssessmentForm(v=>({...v,status:e.target.value}))}><option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="absent">Absent</option><option value="cancelled">Cancelled</option></select></label></div><label className={label}>Notes<textarea rows={2} className="w-full rounded-md border bg-background p-3 text-sm" value={assessmentForm.notes} onChange={e=>setAssessmentForm(v=>({...v,notes:e.target.value}))}/></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setShowAssessmentForm(false)} className="h-9 rounded-md border px-3 text-sm">Cancel</button><button disabled={saving||!applicantChoices.length} className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">Save assessment</button></div></form></FormSurface>}

    {showPaperForm&&<FormSurface open={showPaperForm} onOpenChange={setShowPaperForm} size="default"><form onSubmit={savePaper} className="w-full max-w-lg space-y-3 rounded-xl border bg-background p-5 shadow-2xl"><div className="flex items-center justify-between"><h2 className="font-semibold">New question paper</h2><button type="button" onClick={()=>setShowPaperForm(false)}><X className="size-4"/></button></div><label className={label}>Paper title<input required className={field} value={paperForm.title} onChange={e=>setPaperForm(v=>({...v,title:e.target.value}))}/></label><div className="grid grid-cols-2 gap-3"><label className={label}>Class<select className={field} value={paperForm.applied_class_id} onChange={e=>setPaperForm(v=>({...v,applied_class_id:e.target.value,subject_id:""}))}><option value="">Select class</option>{classes.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className={label}>Subject<select className={field} disabled={!paperForm.applied_class_id||availablePaperSubjects.length===0} value={paperForm.subject_id} onChange={e=>setPaperForm(v=>({...v,subject_id:e.target.value}))}><option value="">{!paperForm.applied_class_id?"Select class first":availablePaperSubjects.length===0?"No mapped subjects":"Select subject"}</option>{availablePaperSubjects.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className={label}>Exam date<input type="date" className={field} value={paperForm.exam_date} onChange={e=>setPaperForm(v=>({...v,exam_date:e.target.value}))}/></label><label className={label}>Session<select className={field} value={paperForm.academic_session_id} onChange={e=>setPaperForm(v=>({...v,academic_session_id:e.target.value}))}><option value="">Select session</option>{sessions.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className={label}>Duration (minutes)<input type="number" min="1" className={field} value={paperForm.duration_minutes} onChange={e=>setPaperForm(v=>({...v,duration_minutes:e.target.value}))}/></label><label className={label}>Total marks<input type="number" min="1" className={field} value={paperForm.total_marks} onChange={e=>setPaperForm(v=>({...v,total_marks:e.target.value}))}/></label></div><label className={label}>Instructions<textarea rows={3} className="w-full rounded-md border bg-background p-3 text-sm" value={paperForm.instructions} onChange={e=>setPaperForm(v=>({...v,instructions:e.target.value}))}/></label><label className={label}>Question paper PDF (max 10 MB)<input type="file" accept="application/pdf,.pdf" className={field+" py-1"} onChange={e=>setPaperFile(e.target.files?.[0]??null)}/></label><label className={label}>Status<select className={field} value={paperForm.status} onChange={e=>setPaperForm(v=>({...v,status:e.target.value}))}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setShowPaperForm(false)} className="h-9 rounded-md border px-3 text-sm">Cancel</button><button disabled={saving} className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">Save paper</button></div></form></FormSurface>}

    {conversionApplicant&&<FormSurface open={!!conversionApplicant} onOpenChange={open=>{if(!open)setConversionApplicant(null);}} size="default"><form onSubmit={enrollApplicant} className="w-full max-w-lg space-y-3 rounded-xl border bg-background p-5 shadow-2xl"><h2 className="font-semibold">Enroll {conversionApplicant.full_name}</h2><label className={label}>Student ID<input required className={field} value={conversionForm.student_code} onChange={e=>setConversionForm(v=>({...v,student_code:e.target.value}))}/></label><label className={label}>Section<select required className={field} value={conversionForm.section_id} onChange={e=>setConversionForm(v=>({...v,section_id:e.target.value}))}><option value="">Select section</option>{sections.filter(x=>x.class_id===conversionApplicant.applied_class_id).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label className={label}>Roll number<input className={field} value={conversionForm.roll_number} onChange={e=>setConversionForm(v=>({...v,roll_number:e.target.value}))}/></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setConversionApplicant(null)} className="h-9 rounded-md border px-3 text-sm">Cancel</button><button disabled={saving} className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">Create student & enroll</button></div></form></FormSurface>}
    {reversalCollection&&<FormSurface open={!!reversalCollection} onOpenChange={open=>{if(!open)setReversalCollection(null);}} size="default"><form onSubmit={reverseCollection} className="w-full max-w-lg space-y-3 rounded-xl border bg-background p-5 shadow-2xl"><h2 className="font-semibold">Reverse receipt {reversalCollection.receipt_no}</h2><label className={label}>Action<select className={field} value={reversalForm.action} onChange={e=>setReversalForm(v=>({...v,action:e.target.value}))}><option value="refunded">Refunded</option><option value="void">Void</option></select></label><label className={label}>Reason<textarea required minLength={5} maxLength={500} rows={3} className="w-full rounded-md border bg-background p-3 text-sm" value={reversalForm.reason} onChange={e=>setReversalForm(v=>({...v,reason:e.target.value}))}/></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setReversalCollection(null)} className="h-9 rounded-md border px-3 text-sm">Cancel</button><button disabled={saving||reversalForm.reason.trim().length<5} className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">Confirm reversal</button></div></form></FormSurface>}
    {showCollectionForm&&<FormSurface open={showCollectionForm} onOpenChange={setShowCollectionForm} size="default"><form onSubmit={saveCollection} className="w-full max-w-lg space-y-3 rounded-xl border bg-background p-5 shadow-2xl"><div className="flex items-center justify-between"><h2 className="font-semibold">Record admission payment</h2><button type="button" onClick={()=>setShowCollectionForm(false)}><X className="size-4"/></button></div><label className={label}>Applicant<select required className={field} value={collectionForm.applicant_id} onChange={e=>setCollectionForm(v=>({...v,applicant_id:e.target.value}))}><option value="">Select applicant</option>{applicants.map(a=><option key={a.id} value={a.id}>{a.applicant_no} · {a.full_name}</option>)}</select></label><div className="grid grid-cols-2 gap-3"><label className={label}>Amount (BDT)<input required type="number" min="1" className={field} value={collectionForm.amount} onChange={e=>setCollectionForm(v=>({...v,amount:e.target.value}))}/></label><label className={label}>Payment method<select className={field} value={collectionForm.payment_method} onChange={e=>setCollectionForm(v=>({...v,payment_method:e.target.value}))}>{["cash","bank","bkash","nagad","rocket","card","other"].map(x=><option key={x} value={x}>{x.toUpperCase()}</option>)}</select></label></div><label className={label}>Transaction reference<input className={field} value={collectionForm.transaction_reference} onChange={e=>setCollectionForm(v=>({...v,transaction_reference:e.target.value}))}/></label><label className={label}>Notes<textarea rows={2} className="w-full rounded-md border bg-background p-3 text-sm" value={collectionForm.notes} onChange={e=>setCollectionForm(v=>({...v,notes:e.target.value}))}/></label><div className="flex justify-end gap-2"><button type="button" onClick={()=>setShowCollectionForm(false)} className="h-9 rounded-md border px-3 text-sm">Cancel</button><button disabled={saving||!applicants.length} className="h-9 rounded-md bg-primary px-3 text-sm text-primary-foreground">Save payment</button></div></form></FormSurface>}
  </div>;
}
