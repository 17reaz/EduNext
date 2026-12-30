import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, ClipboardList, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";

/* eslint-disable @typescript-eslint/no-explicit-any -- Supabase custom-schema rows are dynamically shaped. */
type Row = Record<string, any>;
type Field = { key: string; label: string; type?: string; required?: boolean; options?: string; placeholder?: string };
type Config = { title: string; description: string; table?: string; fields?: Field[]; columns?: string[]; readOnly?: boolean };

const CONFIG: Record<string, Config> = {
  routines: { title: "Class routines", description: "Build the weekly timetable by class, section, subject, teacher and period.", table: "class_routines", fields: [
    {key:"class_id",label:"Class",type:"select",options:"classes",required:true},{key:"section_id",label:"Section",type:"select",options:"sections"},
    {key:"subject_id",label:"Subject",type:"select",options:"subjects",required:true},{key:"staff_id",label:"Teacher",type:"select",options:"staff"},
    {key:"weekday",label:"Weekday",type:"select",options:"weekdays",required:true},{key:"period_no",label:"Period",type:"number",required:true},
    {key:"starts_at",label:"Starts at",type:"time",required:true},{key:"ends_at",label:"Ends at",type:"time",required:true},{key:"room",label:"Room"}
  ], columns:["weekday","period_no","starts_at","ends_at","class_id","section_id","subject_id","staff_id","room"] },
  "teacher-assignments": { title: "Teacher assignments", description: "Assign teaching staff to a subject, class, section and academic session.", table: "teacher_assignments", fields: [
    {key:"session_id",label:"Academic session",type:"select",options:"sessions",required:true},{key:"staff_id",label:"Teacher",type:"select",options:"staff",required:true},
    {key:"class_id",label:"Class",type:"select",options:"classes",required:true},{key:"section_id",label:"Section",type:"select",options:"sections"},
    {key:"subject_id",label:"Subject",type:"select",options:"subjects",required:true}
  ], columns:["session_id","staff_id","class_id","section_id","subject_id","created_at"] },
  "lesson-plans": { title: "Lesson plans", description: "Plan learning objectives, lesson content and teaching dates.", table: "lesson_plans", fields: [
    {key:"session_id",label:"Academic session",type:"select",options:"sessions",required:true},{key:"staff_id",label:"Teacher",type:"select",options:"staff"},
    {key:"class_id",label:"Class",type:"select",options:"classes",required:true},{key:"section_id",label:"Section",type:"select",options:"sections"},
    {key:"subject_id",label:"Subject",type:"select",options:"subjects",required:true},{key:"title",label:"Lesson title",required:true},
    {key:"learning_objectives",label:"Learning objectives",type:"textarea"},{key:"lesson_content",label:"Lesson content",type:"textarea"},
    {key:"planned_date",label:"Planned date",type:"date"},{key:"status",label:"Status",type:"select",options:"lessonStatus",required:true}
  ], columns:["title","planned_date","status","class_id","subject_id","staff_id"] },
  "teacher-studio": { title: "Teacher studio", description: "A focused workspace for teachers to prepare and review lesson plans.", table: "lesson_plans", fields: [
    {key:"session_id",label:"Academic session",type:"select",options:"sessions",required:true},{key:"staff_id",label:"Teacher",type:"select",options:"staff"},
    {key:"class_id",label:"Class",type:"select",options:"classes",required:true},{key:"section_id",label:"Section",type:"select",options:"sections"},
    {key:"subject_id",label:"Subject",type:"select",options:"subjects",required:true},{key:"title",label:"Lesson title",required:true},
    {key:"learning_objectives",label:"Learning objectives",type:"textarea"},{key:"lesson_content",label:"Lesson content",type:"textarea"},
    {key:"planned_date",label:"Planned date",type:"date"},{key:"status",label:"Status",type:"select",options:"lessonStatus",required:true}
  ], columns:["title","planned_date","status","class_id","subject_id","staff_id"] },
  substitutions: { title: "Teacher substitutions", description: "Record cover arrangements when the assigned teacher is unavailable.", table: "substitutions", fields: [
    {key:"session_id",label:"Academic session",type:"select",options:"sessions",required:true},{key:"substitution_date",label:"Date",type:"date",required:true},
    {key:"class_id",label:"Class",type:"select",options:"classes",required:true},{key:"section_id",label:"Section",type:"select",options:"sections"},
    {key:"subject_id",label:"Subject",type:"select",options:"subjects",required:true},{key:"absent_staff_id",label:"Absent teacher",type:"select",options:"staff",required:true},
    {key:"substitute_staff_id",label:"Substitute teacher",type:"select",options:"staff",required:true},{key:"period_no",label:"Period",type:"number",required:true},
    {key:"status",label:"Status",type:"select",options:"substitutionStatus",required:true},{key:"notes",label:"Notes",type:"textarea"}
  ], columns:["substitution_date","period_no","class_id","subject_id","absent_staff_id","substitute_staff_id","status"] },
  syllabus: { title: "Syllabus", description: "Break each subject syllabus into numbered units with target dates and progress.", table: "syllabus_units", fields: [
    {key:"session_id",label:"Academic session",type:"select",options:"sessions",required:true},{key:"class_id",label:"Class",type:"select",options:"classes",required:true},
    {key:"subject_id",label:"Subject",type:"select",options:"subjects",required:true},{key:"unit_no",label:"Unit number",type:"number",required:true},
    {key:"title",label:"Unit title",required:true},{key:"description",label:"Description",type:"textarea"},{key:"planned_start",label:"Start date",type:"date"},
    {key:"planned_end",label:"End date",type:"date"},{key:"status",label:"Progress",type:"select",options:"syllabusStatus",required:true}
  ], columns:["unit_no","title","class_id","subject_id","planned_start","planned_end","status"] },
  "curriculum-plan": { title: "Curriculum plans", description: "Map curriculum outcomes and learning content to each class, subject and session.", table: "curriculum_plans", fields: [
    {key:"session_id",label:"Academic session",type:"select",options:"sessions",required:true},{key:"framework_id",label:"Framework",type:"select",options:"frameworks"},
    {key:"class_id",label:"Class",type:"select",options:"classes",required:true},{key:"subject_id",label:"Subject",type:"select",options:"subjects",required:true},
    {key:"title",label:"Plan title",required:true},{key:"learning_outcomes",label:"Learning outcomes",type:"textarea"},{key:"content",label:"Curriculum content",type:"textarea"},
    {key:"start_date",label:"Start date",type:"date"},{key:"end_date",label:"End date",type:"date"},{key:"status",label:"Status",type:"select",options:"planStatus",required:true}
  ], columns:["title","session_id","class_id","subject_id","start_date","end_date","status"] },
  "curriculum-frameworks": { title: "Curriculum frameworks", description: "Maintain the curriculum frameworks and versions used by this institution.", table: "curriculum_frameworks", fields: [
    {key:"name",label:"Framework name",required:true},{key:"version",label:"Version"},{key:"description",label:"Description",type:"textarea"},{key:"is_active",label:"Active",type:"checkbox"}
  ], columns:["name","version","description","is_active"] },
  "book-list": { title: "Academic book list", description: "Maintain required and recommended books by class, subject and academic session.", table: "academic_book_lists", fields: [
    {key:"session_id",label:"Academic session",type:"select",options:"sessions",required:true},{key:"class_id",label:"Class",type:"select",options:"classes",required:true},
    {key:"subject_id",label:"Subject",type:"select",options:"subjects",required:true},{key:"title",label:"Book title",required:true},
    {key:"author",label:"Author"},{key:"publisher",label:"Publisher"},{key:"isbn",label:"ISBN"},{key:"is_required",label:"Required book",type:"checkbox"},{key:"notes",label:"Notes",type:"textarea"}
  ], columns:["title","author","publisher","class_id","subject_id","is_required"] },
};

const STATIC_OPTIONS: Record<string, {value:string;label:string}[]> = {
  weekdays:[{value:"0",label:"Sunday"},{value:"1",label:"Monday"},{value:"2",label:"Tuesday"},{value:"3",label:"Wednesday"},{value:"4",label:"Thursday"},{value:"5",label:"Friday"},{value:"6",label:"Saturday"}],
  lessonStatus:["draft","planned","completed"].map(value=>({value,label:value.replace("_"," ")})),
  substitutionStatus:["assigned","completed","cancelled"].map(value=>({value,label:value})),
  syllabusStatus:["not_started","in_progress","completed"].map(value=>({value,label:value.replace("_"," ")})),
  planStatus:["draft","approved","in_progress","completed"].map(value=>({value,label:value.replace("_"," ")})),
};

export default function AcademicWorkspacePage({schoolId,pageSlug}:{schoolId:string;pageSlug:string}) {
  const confirmDialog = useConfirmDialog();
  const config = CONFIG[pageSlug];
  const [rows,setRows]=useState<Row[]>([]);
  const [relatedCounts,setRelatedCounts]=useState({routines:0,assignments:0,lessons:0,substitutions:0,syllabus:0,curriculum:0,books:0,enrollments:0,classSubjects:0,classesWithoutSubjects:0});
  const [sessions,setSessions]=useState<Row[]>([]);
  const [classes,setClasses]=useState<Row[]>([]);
  const [sections,setSections]=useState<Row[]>([]);
  const [subjects,setSubjects]=useState<Row[]>([]);
  const [staff,setStaff]=useState<Row[]>([]);
  const [frameworks,setFrameworks]=useState<Row[]>([]);
  const [values,setValues]=useState<Record<string,any>>({});
  const [editingId,setEditingId]=useState<string|null>(null);
  const [fromSession,setFromSession]=useState("");
  const [toSession,setToSession]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const table = (name:string) => (supabase as any).schema("academics").from(name);
  const people = (name:string) => (supabase as any).schema("people").from(name);
  const load=useCallback(async()=>{
    if(!schoolId)return;
    setLoading(true);setError("");
    try{
      const [sessionRes,classRes,sectionRes,subjectRes,staffRes,frameworkRes,rowRes,routineRes,assignmentRes,lessonRes,substitutionRes,syllabusRes,curriculumRes,bookRes,enrollmentRes,mappingRes]=await Promise.all([
        table("academic_sessions").select("*").eq("school_id",schoolId),
        table("classes").select("*").eq("school_id",schoolId),
        table("sections").select("*").eq("school_id",schoolId),
        table("subjects").select("*").eq("school_id",schoolId),
        people("staff").select("id,full_name,employee_code").eq("school_id",schoolId).eq("status","active"),
        table("curriculum_frameworks").select("*").eq("school_id",schoolId),
        config?.table ? table(config.table).select("*").eq("school_id",schoolId) : Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?table("class_routines").select("id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?table("teacher_assignments").select("id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?table("lesson_plans").select("id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?table("substitutions").select("id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?table("syllabus_units").select("id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?table("curriculum_plans").select("id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?table("academic_book_lists").select("id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?people("student_enrollments").select("id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
        pageSlug==="reports"||pageSlug==="data-checks"?table("class_subjects").select("class_id,subject_id").eq("school_id",schoolId):Promise.resolve({data:[],error:null}),
      ]);
      for(const result of [sessionRes,classRes,sectionRes,subjectRes,staffRes,frameworkRes,rowRes,routineRes,assignmentRes,lessonRes,substitutionRes,syllabusRes,curriculumRes,bookRes,enrollmentRes,mappingRes])if(result.error)throw result.error;
      setSessions(sessionRes.data??[]);setClasses(classRes.data??[]);setSections(sectionRes.data??[]);setSubjects(subjectRes.data??[]);
      setStaff(staffRes.data??[]);setFrameworks(frameworkRes.data??[]);setRows(rowRes.data??[]);
      setRelatedCounts({routines:routineRes.data?.length??0,assignments:assignmentRes.data?.length??0,lessons:lessonRes.data?.length??0,substitutions:substitutionRes.data?.length??0,syllabus:syllabusRes.data?.length??0,curriculum:curriculumRes.data?.length??0,books:bookRes.data?.length??0,enrollments:enrollmentRes.data?.length??0,classSubjects:mappingRes.data?.length??0,classesWithoutSubjects:(classRes.data??[]).filter((row:Row)=>!(mappingRes.data??[]).some((mapping:Row)=>mapping.class_id===row.id)).length});
      setFromSession(current=>current||sessionRes.data?.find((x:Row)=>x.is_active)?.id||sessionRes.data?.[0]?.id||"");
      setToSession(current=>current||sessionRes.data?.find((x:Row)=>!x.is_active)?.id||"");
    }catch(e){setError(e instanceof Error?e.message:"Unable to load academic workspace.");}
    finally{setLoading(false);}
  },[schoolId,pageSlug,config?.table]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load performs an asynchronous Supabase request.
  useEffect(()=>{void load();},[load]);

  const optionSets:Record<string,{value:string;label:string}[]> = useMemo(()=>({
    sessions:sessions.map(x=>({value:x.id,label:x.name})),
    classes:classes.map(x=>({value:x.id,label:x.name})),
    sections:sections.map(x=>({value:x.id,label:(classes.find(c=>c.id===x.class_id)?.name??"Class")+" / "+x.name})),
    subjects:subjects.map(x=>({value:x.id,label:x.code?x.name+" ("+x.code+")":x.name})),
    staff:staff.map(x=>({value:x.id,label:x.full_name+" · "+x.employee_code})),
    frameworks:frameworks.map(x=>({value:x.id,label:x.name+(x.version?" · "+x.version:"")})),
    ...STATIC_OPTIONS
  }),[sessions,classes,sections,subjects,staff,frameworks]);
  const labelFor=(key:string,value:any)=>{
    const field=config?.fields?.find(x=>x.key===key);
    const options=field?.options?optionSets[field.options]:undefined;
    return options?.find(x=>x.value===String(value))?.label??(typeof value==="boolean"?(value?"Yes":"No"):value??"—");
  };
  const beginEdit=(row:Row)=>{
    const draft:Record<string,any>={};
    for(const field of config?.fields??[])draft[field.key]=row[field.key]??(field.type==="checkbox"?false:"");
    setValues(draft);setEditingId(row.id);setError("");setNotice("");
  };
  const resetEditor=()=>{setValues({});setEditingId(null);};
  const handleCreate=async(event:FormEvent)=>{
    event.preventDefault();if(!config?.table)return;
    setSaving(true);setError("");setNotice("");
    try{
      const payload:Row={school_id:schoolId};
      for(const field of config.fields??[]){
        const raw=values[field.key];
        if(raw===undefined||raw==="")continue;
        payload[field.key]=field.type==="number"?Number(raw):field.type==="checkbox"?Boolean(raw):raw;
      }
      if(config.table==="class_routines"&&payload.ends_at<=payload.starts_at)throw new Error("End time must be after start time.");
      if((config.table==="syllabus_units"||config.table==="curriculum_plans")&&((payload.planned_end&&payload.planned_start&&payload.planned_end<payload.planned_start)||(payload.end_date&&payload.start_date&&payload.end_date<payload.start_date)))throw new Error("The end date must be on or after the start date.");
      if(config.table==="substitutions"&&payload.absent_staff_id===payload.substitute_staff_id)throw new Error("Choose a different substitute teacher.");
      if(payload.section_id&&!sections.some(section=>section.id===payload.section_id&&section.class_id===payload.class_id))throw new Error("The selected section does not belong to the selected class.");
      if(payload.subject_id&&!subjects.some(subject=>subject.id===payload.subject_id))throw new Error("Choose a valid subject.");
      if(payload.staff_id&&!staff.some(person=>person.id===payload.staff_id))throw new Error("Choose an active teacher.");
      if(config.table==="teacher_assignments"&&rows.some(row=>row.id!==editingId&&row.session_id===payload.session_id&&row.staff_id===payload.staff_id&&row.class_id===payload.class_id&&row.section_id===payload.section_id&&row.subject_id===payload.subject_id))throw new Error("This teacher assignment already exists.");
      if(config.table==="class_routines"){
        const sameDay=rows.filter(row=>row.id!==editingId&&Number(row.weekday)===Number(payload.weekday));
        const overlaps=(leftStart:string,leftEnd:string,rightStart:string,rightEnd:string)=>leftStart<rightEnd&&rightStart<leftEnd;
        if(sameDay.some(row=>row.class_id===payload.class_id&&(!row.section_id||!payload.section_id||row.section_id===payload.section_id)&&overlaps(payload.starts_at,payload.ends_at,row.starts_at,row.ends_at)))throw new Error("This class or section already has a routine during the selected time.");
        if(payload.staff_id&&sameDay.some(row=>row.staff_id===payload.staff_id&&overlaps(payload.starts_at,payload.ends_at,row.starts_at,row.ends_at)))throw new Error("This teacher already has a routine during the selected time.");
        if(payload.room?.trim()&&sameDay.some(row=>row.room?.trim().toLowerCase()===payload.room.trim().toLowerCase()&&overlaps(payload.starts_at,payload.ends_at,row.starts_at,row.ends_at)))throw new Error("This room is already booked during the selected time.");
      }
      const query=editingId?table(config.table).update(payload).eq("school_id",schoolId).eq("id",editingId):table(config.table).insert(payload);
      const {error:saveError}=await query;
      if(saveError)throw saveError;
      resetEditor();setNotice(editingId?"Academic record updated successfully.":"Academic record created successfully.");await load();
    }catch(e){setError(e instanceof Error?e.message:"Unable to save this record.");}
    finally{setSaving(false);}
  };
  const handleDelete=async(id:string)=>{
    if(!config?.table||!(await confirmDialog({title:"Delete academic record?",message:"This record will be permanently deleted.",confirmLabel:"Delete record",destructive:true})))return;
    setSaving(true);setError("");setNotice("");
    try{const {error:deleteError}=await table(config.table).delete().eq("school_id",schoolId).eq("id",id);if(deleteError)throw deleteError;setNotice("Record deleted.");await load();}
    catch(e){setError(e instanceof Error?e.message:"Unable to delete this record.");}
    finally{setSaving(false);}
  };
  const migrate=async()=>{
    if(!fromSession||!toSession||fromSession===toSession){setError("Choose two different academic sessions.");return;}
    if(!(await confirmDialog({title:"Copy student enrollments?",message:"All student enrollments will be copied from the source session to the target session. Existing target enrollments will be skipped.",confirmLabel:"Copy enrollments"})))return;
    setSaving(true);setError("");setNotice("");
    try{
      const {data,error:migrationError}=await (supabase as any).schema("academics").rpc("migrate_student_enrollments",{p_school_id:schoolId,p_from_session_id:fromSession,p_to_session_id:toSession});
      if(migrationError)throw migrationError;setNotice(String(data??0)+" student enrollments copied. Existing target enrollments were skipped.");
    }catch(e){setError(e instanceof Error?e.message:"Session migration failed.");}
    finally{setSaving(false);}
  };

  if(!config&&pageSlug!=="session-migration"&&pageSlug!=="reports"&&pageSlug!=="data-checks"&&pageSlug!=="settings")return <div className="rounded-lg border p-8 text-sm text-muted-foreground">This academic workspace page is not configured yet.</div>;
  const title=config?.title??({ "session-migration":"Session migration",reports:"Academic reports","data-checks":"Academic data checks",settings:"Academic settings"} as Record<string,string>)[pageSlug];
  const summary=rows.length;
  const className=(id:any)=>classes.find(x=>x.id===id)?.name??"—";
  const subjectName=(id:any)=>subjects.find(x=>x.id===id)?.name??"—";
  const staffName=(id:any)=>staff.find(x=>x.id===id)?.full_name??"—";
  const sessionName=(id:any)=>sessions.find(x=>x.id===id)?.name??"—";
  const renderValue=(key:string,value:any)=>{
    if(key==="class_id")return className(value);if(key==="subject_id")return subjectName(value);if(key==="staff_id"||key==="absent_staff_id"||key==="substitute_staff_id")return staffName(value);
    if(key==="session_id")return sessionName(value);if(key==="section_id")return sections.find(x=>x.id===value)?.name??"—";
    if(key==="framework_id")return frameworks.find(x=>x.id===value)?.name??"—";return labelFor(key,value);
  };
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-medium text-muted-foreground">ACADEMIC MANAGEMENT</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{config?.description??"Manage academic operations and institutional records."}</p></div><button type="button" onClick={()=>void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><RefreshCw className="size-4"/>Refresh</button></div>
    {error&&<p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    {pageSlug==="session-migration"?<section className="max-w-3xl rounded-lg border bg-card p-5"><h3 className="font-semibold">Promote students to a new session</h3><p className="mt-1 text-sm text-muted-foreground">Copies existing class, section and roll assignments into another session. It does not move or delete source records.</p><div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-sm">From session<select value={fromSession} onChange={e=>setFromSession(e.target.value)} className="mt-1 h-10 w-full rounded-md border bg-background px-3">{sessions.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label className="text-sm">To session<select value={toSession} onChange={e=>setToSession(e.target.value)} className="mt-1 h-10 w-full rounded-md border bg-background px-3"><option value="">Select target</option>{sessions.filter(x=>x.id!==fromSession).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label></div><button type="button" onClick={()=>void migrate()} disabled={saving||loading} className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">Copy enrollments</button></section>
    :pageSlug==="reports"?<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{label:"Academic sessions",value:sessions.length},{label:"Classes",value:classes.length},{label:"Sections",value:sections.length},{label:"Subjects",value:subjects.length},{label:"Active teachers",value:staff.length},{label:"Class subject mappings",value:relatedCounts.classSubjects},{label:"Student enrollments",value:relatedCounts.enrollments},{label:"Class routines",value:relatedCounts.routines},{label:"Teacher assignments",value:relatedCounts.assignments},{label:"Lesson plans",value:relatedCounts.lessons},{label:"Substitutions",value:relatedCounts.substitutions},{label:"Syllabus units",value:relatedCounts.syllabus},{label:"Curriculum plans",value:relatedCounts.curriculum},{label:"Book list entries",value:relatedCounts.books}].map(x=><article key={x.label} className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">{x.label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{x.value}</p></article>)}</div>
    :pageSlug==="data-checks"?<section className="max-w-3xl space-y-3">{[{label:"Academic session configured",ok:sessions.length>0,detail:sessions.length+" session(s) found"},{label:"An active session is selected",ok:sessions.some(x=>x.is_active),detail:sessions.find(x=>x.is_active)?.name??"No active session"},{label:"Classes have sections",ok:classes.every(c=>sections.some(s=>s.class_id===c.id)),detail:classes.filter(c=>!sections.some(s=>s.class_id===c.id)).length+" class(es) without sections"},{label:"Every class has subject mappings",ok:classes.length>0&&relatedCounts.classesWithoutSubjects===0,detail:relatedCounts.classesWithoutSubjects+" class(es) without subject mappings"},{label:"Class routines configured",ok:relatedCounts.routines>0,detail:relatedCounts.routines+" routine(s) found"},{label:"Teacher assignments configured",ok:relatedCounts.assignments>0,detail:relatedCounts.assignments+" assignment(s) found"},{label:"Teachers available",ok:staff.length>0,detail:staff.length+" active staff member(s)"}].map(x=><article key={x.label} className="flex items-start gap-3 rounded-lg border bg-card p-4">{x.ok?<CheckCircle2 className="mt-0.5 size-5 text-emerald-600"/>:<AlertTriangle className="mt-0.5 size-5 text-amber-600"/>}<div><p className="text-sm font-medium">{x.label}</p><p className="mt-1 text-xs text-muted-foreground">{x.detail}</p></div></article>)}</section>
    :pageSlug==="settings"?<section className="max-w-3xl rounded-lg border bg-card p-5"><h3 className="font-semibold">Academic defaults</h3><dl className="mt-4 grid gap-4 sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Active session</dt><dd className="mt-1 text-sm font-medium">{sessions.find(x=>x.is_active)?.name??"Not configured"}</dd></div><div><dt className="text-xs text-muted-foreground">School timezone</dt><dd className="mt-1 text-sm font-medium">Asia/Dhaka</dd></div><div><dt className="text-xs text-muted-foreground">Academic records</dt><dd className="mt-1 text-sm font-medium">{summary}</dd></div><div><dt className="text-xs text-muted-foreground">Data isolation</dt><dd className="mt-1 text-sm font-medium">School-scoped RLS</dd></div></dl></section>
    :<div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="overflow-hidden rounded-lg border bg-card"><div className="border-b p-4"><div className="flex items-center justify-between"><div><h3 className="font-semibold">{config?.title}</h3><p className="mt-1 text-xs text-muted-foreground">{summary} records</p></div><span className="rounded-md bg-muted px-2 py-1 text-xs">School data</span></div></div>
        {loading?<p className="p-8 text-center text-sm text-muted-foreground">Loading records...</p>:rows.length===0?<div className="p-10 text-center"><ClipboardList className="mx-auto size-8 text-muted-foreground"/><p className="mt-3 text-sm font-medium">No records yet</p><p className="mt-1 text-xs text-muted-foreground">Add the first record using the form.</p></div>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{(config?.columns??[]).map(k=><th key={k} className="whitespace-nowrap px-3 py-3">{config?.fields?.find(f=>f.key===k)?.label??k.replaceAll("_"," ")}</th>)}<th className="px-3 py-3 text-right">Action</th></tr></thead><tbody className="divide-y">{rows.map(row=><tr key={row.id}>{(config?.columns??[]).map(k=><td key={k} className="max-w-48 truncate whitespace-nowrap px-3 py-3">{renderValue(k,row[k])}</td>)}<td className="px-3 py-2 text-right"><div className="inline-flex gap-1"><button type="button" onClick={()=>beginEdit(row)} disabled={saving} aria-label="Edit record" className="rounded-md p-2 text-muted-foreground hover:bg-muted"><Pencil className="size-4"/></button><button type="button" onClick={()=>void handleDelete(row.id)} disabled={saving} aria-label="Delete record" className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-destructive"><Trash2 className="size-4"/></button></div></td></tr>)}</tbody></table></div>}
      </section>
      <section className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2">{editingId?<Pencil className="size-4"/>:<Plus className="size-4"/>}<h3 className="font-semibold">{editingId?"Edit":"Add"} {config?.title.toLowerCase()}</h3></div>{editingId&&<button type="button" onClick={resetEditor} aria-label="Cancel edit" className="rounded-md border p-2 hover:bg-muted"><X className="size-4"/></button>}</div><form onSubmit={handleCreate} className="mt-4 space-y-3">{(config?.fields??[]).map(field=><label key={field.key} className="block text-xs font-medium text-muted-foreground">{field.label}{field.type==="checkbox"?<input type="checkbox" checked={Boolean(values[field.key])} onChange={e=>setValues(v=>({...v,[field.key]:e.target.checked}))} className="ml-2 align-middle"/>:field.type==="textarea"?<textarea required={field.required} value={values[field.key]??""} onChange={e=>setValues(v=>({...v,[field.key]:e.target.value}))} rows={3} className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground"/>:field.type==="select"?<select required={field.required} value={values[field.key]??""} onChange={e=>setValues(v=>({...v,[field.key]:e.target.value}))} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"><option value="">Select {field.label.toLowerCase()}</option>{(field.options==="sections"?(optionSets.sections??[]).filter(option=>sections.some(section=>section.id===option.value&&section.class_id===values.class_id)):(optionSets[field.options??""]??[])).map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>:<input required={field.required} type={field.type??"text"} value={values[field.key]??""} onChange={e=>setValues(v=>({...v,[field.key]:e.target.value}))} placeholder={field.placeholder} className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground"/>}</label>)}<button type="submit" disabled={saving||loading} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50">{saving?"Saving...": editingId?"Save changes":"Save record"}</button></form></section>
    </div>}
  </div>;
}
