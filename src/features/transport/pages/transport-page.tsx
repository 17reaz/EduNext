import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDownToLine, Bus, CheckCircle2, Fuel, Gauge, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { FormSurface } from "@/components/ui/form-surface";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";
import { supabase } from "@/lib/supabase/client";

/* eslint-disable @typescript-eslint/no-explicit-any -- transport schema rows are dynamically joined across tenant tables. */
type Row = Record<string, any> & { id: string };
type StudentOption = { id: string; student_code: string; first_name: string; last_name: string | null };
type Field = { key: string; label: string; type?: "text" | "number" | "date" | "time" | "textarea" | "select"; required?: boolean; options?: { value: string; label: string }[] };
const db = () => (supabase as any).schema("transport");
const today = () => new Date().toISOString().slice(0, 10);
const money = (value: unknown) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 2 }).format(Number(value ?? 0));
const dateLabel = (value?: string | null) => value ? new Date(value + "T00:00:00").toLocaleDateString() : "—";
const blank = (fields: Field[]) => Object.fromEntries(fields.map(field => [field.key, field.type === "date" && field.required ? today() : ""]));

function FieldInput({ field, value, onChange }: { field: Field; value: unknown; onChange: (value: string) => void }) {
  const common = "h-10 w-full rounded-md border bg-background px-3 text-sm";
  return <label className={field.type === "textarea" ? "block space-y-1.5 text-sm sm:col-span-2" : "block min-w-0 space-y-1.5 text-sm"}>
    <span className="font-medium">{field.label}{field.required && <span className="text-destructive"> *</span>}</span>
    {field.type === "select" ? <select required={field.required} value={String(value ?? "")} onChange={e => onChange(e.target.value)} className={common}>
      <option value="">Select...</option>{(field.options ?? []).map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select> : field.type === "textarea" ? <textarea required={field.required} rows={3} value={String(value ?? "")} onChange={e => onChange(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2 text-sm" /> :
      <input required={field.required} type={field.type ?? "text"} min={field.type === "number" ? 0 : undefined} step={field.type === "number" ? "any" : undefined} value={String(value ?? "")} onChange={e => onChange(e.target.value)} className={common} />}
  </label>;
}

const statusTone = (status: string) => status === "active" || status === "completed" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : status === "cancelled" || status === "inactive" || status === "suspended" ? "bg-muted text-muted-foreground" : "bg-amber-500/10 text-amber-700 dark:text-amber-300";

export default function TransportPage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const confirmDialog = useConfirmDialog();
  const [routes, setRoutes] = useState<Row[]>([]);
  const [vehicles, setVehicles] = useState<Row[]>([]);
  const [stops, setStops] = useState<Row[]>([]);
  const [assignments, setAssignments] = useState<Row[]>([]);
  const [fuelLogs, setFuelLogs] = useState<Row[]>([]);
  const [maintenance, setMaintenance] = useState<Row[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const [formFields, setFormFields] = useState<Field[]>([]);
  const [formTable, setFormTable] = useState("");
  const [formTitle, setFormTitle] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true); setError("");
    try {
      const needsRoutes = ["transport-requests","passenger-assignments","student-assignments","reports"].includes(pageSlug);
      const needsVehicles = pageSlug !== "settings";
      const needsStops = ["transport-requests","student-assignments","reports"].includes(pageSlug);
      const needsAssignments = ["passenger-assignments","student-assignments","reports"].includes(pageSlug);
      const needsFuel = ["fuel","reports"].includes(pageSlug);
      const needsMaintenance = ["maintenance","reports"].includes(pageSlug);
      const needsSettings = pageSlug === "settings" || pageSlug === "transport-requests";
      const needsStudents = pageSlug === "student-assignments";
      const empty = {data:[],error:null};
      const [r,v,s,a,f,m,st,studentRows] = await Promise.all([
        needsRoutes ? db().from("routes").select("*").eq("school_id",schoolId).order("name") : Promise.resolve(empty),
        needsVehicles ? db().from("vehicles").select("*").eq("school_id",schoolId).order("registration_no") : Promise.resolve(empty),
        needsStops ? db().from("route_stops").select("*").eq("school_id",schoolId).order("stop_order") : Promise.resolve(empty),
        needsAssignments ? db().from("passenger_assignments").select("*").eq("school_id",schoolId).order("created_at",{ascending:false}) : Promise.resolve(empty),
        needsFuel ? db().from("fuel_logs").select("*").eq("school_id",schoolId).order("fuel_date",{ascending:false}).limit(500) : Promise.resolve(empty),
        needsMaintenance ? db().from("maintenance_records").select("*").eq("school_id",schoolId).order("service_date",{ascending:false}).limit(500) : Promise.resolve(empty),
        needsSettings ? db().from("transport_settings").select("settings").eq("school_id",schoolId).maybeSingle() : Promise.resolve({data:null,error:null}),
        needsStudents ? db().rpc("get_transport_students",{p_school_id:schoolId}) : Promise.resolve(empty),
      ]);
      for (const result of [r,v,s,a,f,m,st,studentRows]) if (result.error) throw result.error;
      setRoutes(r.data ?? []); setVehicles(v.data ?? []); setStops(s.data ?? []); setAssignments(a.data ?? []);
      setFuelLogs(f.data ?? []); setMaintenance(m.data ?? []); setSettings((st.data?.settings as Record<string,unknown>) ?? {});
      setStudents(studentRows.data ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load transport records."); }
    finally { setLoading(false); }
  },[schoolId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes this page with tenant data.
  useEffect(() => { void load(); },[load]);

  const pageTitle = pageSlug === "transport-requests" ? "Routes & Stops" : pageSlug === "passenger-assignments" ? "Fleet Vehicles" :
    pageSlug === "student-assignments" ? "Passenger Assignments" : pageSlug === "fuel" ? "Fuel Management" :
    pageSlug === "maintenance" ? "Vehicle Maintenance" : pageSlug === "reports" ? "Transport Reports" : "Transport Settings";

  const vehicleOptions = useMemo(() => vehicles.map(v => ({ value:v.id, label:v.registration_no + (v.vehicle_type ? " · "+v.vehicle_type : "") })),[vehicles]);
  const routeOptions = useMemo(() => routes.map(r => ({ value:r.id, label:r.name + " · "+(r.start_point ?? "Start")+" → "+(r.end_point ?? "Destination") })),[routes]);
  const studentOptions = useMemo(() => students.map(s => ({ value:s.id, label:s.student_code+" · "+s.first_name+" "+(s.last_name ?? "") })),[students]);
  const stopOptions = useMemo(() => stops.filter(s => !draft.route_id || s.route_id === draft.route_id).map(s => ({ value:s.id, label:s.stop_order+". "+s.stop_name })),[stops,draft.route_id]);

  const routeFields: Field[] = [
    {key:"name",label:"Route name",required:true},{key:"start_point",label:"Starting point"},{key:"end_point",label:"Destination"},
    {key:"monthly_fee",label:"Monthly fee (BDT)",type:"number",required:true},
    {key:"vehicle_id",label:"Assigned vehicle",type:"select",options:vehicleOptions},
    {key:"status",label:"Status",type:"select",required:true,options:["active","inactive","suspended"].map(v=>({value:v,label:v}))},
  ];
  const vehicleFields: Field[] = [
    {key:"registration_no",label:"Registration number",required:true},{key:"vehicle_type",label:"Vehicle type"},
    {key:"capacity",label:"Passenger capacity",type:"number",required:true},
    {key:"status",label:"Status",type:"select",required:true,options:["active","maintenance","inactive"].map(v=>({value:v,label:v}))},
  ];
  const stopFields: Field[] = [
    {key:"route_id",label:"Route",type:"select",required:true,options:routeOptions},{key:"stop_name",label:"Stop name",required:true},
    {key:"stop_order",label:"Stop sequence",type:"number",required:true},{key:"pickup_time",label:"Pickup time",type:"time"},
    {key:"dropoff_time",label:"Drop-off time",type:"time"},{key:"monthly_fee",label:"Stop monthly fee (BDT)",type:"number"},
    {key:"status",label:"Status",type:"select",required:true,options:[{value:"active",label:"Active"},{value:"inactive",label:"Inactive"}]},
  ];
  const assignmentFields: Field[] = [
    {key:"student_id",label:"Student",type:"select",required:true,options:studentOptions},
    {key:"route_id",label:"Route",type:"select",required:true,options:routeOptions},
    {key:"stop_id",label:"Pickup / drop-off stop",type:"select",options:stopOptions},
    {key:"start_date",label:"Start date",type:"date",required:true},{key:"end_date",label:"End date",type:"date"},
    {key:"status",label:"Assignment status",type:"select",required:true,options:["pending","active","suspended","completed","cancelled"].map(v=>({value:v,label:v}))},
    {key:"notes",label:"Notes",type:"textarea"},
  ];
  const fuelFields: Field[] = [
    {key:"vehicle_id",label:"Vehicle",type:"select",required:true,options:vehicleOptions},
    {key:"fuel_date",label:"Fuel date",type:"date",required:true},{key:"litres",label:"Fuel quantity (litres)",type:"number",required:true},
    {key:"unit_price",label:"Price per litre (BDT)",type:"number",required:true},{key:"odometer",label:"Odometer (km)",type:"number"},
    {key:"supplier",label:"Fuel station / supplier"},{key:"receipt_reference",label:"Receipt reference"},{key:"notes",label:"Notes",type:"textarea"},
  ];
  const maintenanceFields: Field[] = [
    {key:"vehicle_id",label:"Vehicle",type:"select",required:true,options:vehicleOptions},
    {key:"service_type",label:"Service / repair type",required:true},{key:"service_date",label:"Service date",type:"date",required:true},
    {key:"odometer",label:"Odometer (km)",type:"number"},{key:"cost",label:"Service cost (BDT)",type:"number"},
    {key:"vendor",label:"Workshop / vendor"},{key:"next_service_date",label:"Next service due",type:"date"},
    {key:"status",label:"Status",type:"select",required:true,options:["scheduled","in-progress","completed","cancelled"].map(v=>({value:v,label:v}))},
    {key:"notes",label:"Notes",type:"textarea"},
  ];

  function openForm(table:string,title:string,fields:Field[],row?:Row) {
    setFormTable(table); setFormTitle(title); setFormFields(fields); setEditingId(row?.id ?? null);
    const initial = row ? Object.fromEntries(fields.map(f=>[f.key,row[f.key] ?? ""])) : blank(fields);
    if (!row && table === "routes") {
      initial.status = "active";
      initial.monthly_fee = settings.default_monthly_fee == null ? "" : String(settings.default_monthly_fee);
    }
    if (!row && table === "vehicles") { initial.status = "active"; initial.capacity = "40"; }
    if (!row && table === "route_stops") { initial.status = "active"; initial.stop_order = String(stops.length+1); }
    if (!row && table === "passenger_assignments") initial.status = "active";
    if (!row && table === "maintenance_records") initial.status = "scheduled";
    setDraft(initial); setError(""); setNotice(""); setModalOpen(true);
  }
  function setField(key:string,value:string) {
    setDraft(current => ({...current,[key]:value,...(key==="route_id" && formTable==="passenger_assignments" ? {stop_id:""} : {})}));
  }

  async function save(e:FormEvent) {
    e.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const payload:Record<string,unknown> = {...draft,school_id:schoolId};
      for (const field of formFields) {
        if (field.type === "number") payload[field.key] = draft[field.key] === "" || draft[field.key] == null ? (field.required ? null : null) : Number(draft[field.key]);
        if (field.type !== "number" && payload[field.key] === "") payload[field.key] = null;
      }
      if (formTable === "route_stops" && payload.monthly_fee == null) payload.monthly_fee = 0;
      if (formTable === "maintenance_records" && payload.cost == null) payload.cost = 0;
      if (formTable === "routes" && Number(payload.monthly_fee ?? 0) < 0) throw new Error("Monthly fee cannot be negative.");
      if (formTable === "vehicles" && (!Number.isInteger(Number(payload.capacity)) || Number(payload.capacity) < 1)) throw new Error("Passenger capacity must be a positive whole number.");
      if (formTable === "route_stops" && (!Number.isInteger(Number(payload.stop_order)) || Number(payload.stop_order) < 1)) throw new Error("Stop sequence must be a positive whole number.");
      if (formTable === "fuel_logs" && (Number(payload.litres) <= 0 || Number(payload.unit_price) < 0)) throw new Error("Fuel quantity must be positive and price cannot be negative.");
      if (formTable === "maintenance_records" && payload.next_service_date && String(payload.next_service_date) < String(payload.service_date)) throw new Error("Next service date cannot be before the service date.");
      if (formTable === "passenger_assignments" && payload.end_date && String(payload.end_date) < String(payload.start_date)) throw new Error("End date cannot be before the start date.");
      const query = editingId ? db().from(formTable).update(payload).eq("id",editingId).eq("school_id",schoolId) : db().from(formTable).insert(payload);
      const result = await query; if(result.error)throw result.error;
      setModalOpen(false); setNotice(editingId ? "Record updated successfully." : "Record created successfully."); await load();
    } catch(e) { setError(e instanceof Error ? e.message : "Unable to save transport record."); }
    finally { setSaving(false); }
  }

  async function remove(table:string,id:string) {
    if (!(await confirmDialog({title:"Delete record?",message:"This record will be permanently deleted. This action cannot be undone.",confirmLabel:"Delete record",destructive:true}))) return;
    setError("");setNotice("");
    const {error:e}=await db().from(table).delete().eq("id",id).eq("school_id",schoolId);
    if(e)setError(e.message);else{setNotice("Record deleted.");await load();}
  }

  async function saveSettings(e:FormEvent) {
    e.preventDefault();setSaving(true);setError("");setNotice("");
    try {
      const numericKeys=["fuel_alert_litres","maintenance_alert_days","default_monthly_fee","max_vehicle_age_years"];
      const saved={...settings,...draft};
      for(const key of numericKeys){if(saved[key]!==""&&saved[key]!=null){const n=Number(saved[key]);if(!Number.isFinite(n)||n<0)throw new Error("Settings values must be non-negative numbers.");saved[key]=n;}}
      const {error:e}=await db().from("transport_settings").upsert({school_id:schoolId,settings:saved,updated_by:(await supabase.auth.getUser()).data.user?.id??null},{onConflict:"school_id"});
      if(e)throw e;setSettings(saved);setDraft(saved);setNotice("Transport settings saved.");
    }catch(e){setError(e instanceof Error?e.message:"Unable to save settings.");}
    finally{setSaving(false);}
  }

  const visibleFuel = useMemo(()=>{const q=search.trim().toLowerCase();return fuelLogs.filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q));},[fuelLogs,search]);
  const visibleMaintenance = useMemo(()=>{const q=search.trim().toLowerCase();return maintenance.filter(r=>!q||JSON.stringify(r).toLowerCase().includes(q));},[maintenance,search]);
  const activePassengers = assignments.filter(a=>a.status==="active");
  const totalFuelCost = fuelLogs.reduce((sum,r)=>sum+Number(r.total_cost??0),0);
  const totalMaintenanceCost = maintenance.reduce((sum,r)=>sum+Number(r.cost??0),0);
  const vehicleName = (id:string) => vehicles.find(v=>v.id===id)?.registration_no ?? "Vehicle";
  const studentName = (id:string) => {const s=students.find(x=>x.id===id);return s?s.student_code+" · "+s.first_name+" "+(s.last_name??""):"Student";};
  const routeName = (id:string) => routes.find(r=>r.id===id)?.name ?? "Route";
  const stopName = (id:string|null) => stops.find(s=>s.id===id)?.stop_name ?? "—";
  const exportCsv = (rows:Row[],filename:string) => {
    const values=rows.map((row)=>{ const safe=Object.fromEntries(Object.entries(row).filter(([key])=>!["id","school_id","created_at","updated_at"].includes(key))); if(typeof safe.vehicle_id==="string")safe.vehicle=vehicleName(safe.vehicle_id); if(typeof safe.route_id==="string")safe.route=routeName(safe.route_id); if(typeof safe.stop_id==="string")safe.stop=stopName(safe.stop_id); if(typeof safe.student_id==="string")safe.student=studentName(safe.student_id); delete safe.vehicle_id;delete safe.route_id;delete safe.stop_id;delete safe.student_id;return safe; });
    const keys=[...new Set(values.flatMap(row=>Object.keys(row)))];
    const csv=[keys.join(","),...values.map(row=>keys.map(key=>JSON.stringify(row[key]??"")).join(","))].join("\n");
    const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
  };

  function renderRows(rows:Row[], columns:{key:string;label:string;render?:(row:Row)=>ReactNode}[], table:string, fields:Field[], title:string) {
    const q=search.trim().toLowerCase();
    const filtered=rows.filter(row=>!q||JSON.stringify(row).toLowerCase().includes(q));
    return <section className="overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="font-semibold">{title}</h3><p className="mt-1 text-xs text-muted-foreground">{filtered.length} records</p></div><div className="flex gap-2"><div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search records..." className="h-9 w-48 rounded-md border bg-background pl-8 pr-3 text-sm"/></div><button onClick={()=>exportCsv(filtered,title.toLowerCase().replaceAll(" ","-")+".csv")} className="grid size-9 place-items-center rounded-md border" title="Export CSV"><ArrowDownToLine className="size-4"/></button></div></div>
      {filtered.length===0?<p className="p-10 text-center text-sm text-muted-foreground">No records found.</p>:<div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr>{columns.map(c=><th key={c.key} className="px-4 py-3">{c.label}</th>)}<th className="px-4 py-3 text-right">Actions</th></tr></thead><tbody className="divide-y">{filtered.map(row=><tr key={row.id}>{columns.map(c=><td key={c.key} className="px-4 py-3">{c.render?c.render(row):String(row[c.key]??"—")}</td>)}<td className="px-4 py-3"><div className="flex justify-end gap-1"><button onClick={()=>openForm(table,title,fields,row)} className="rounded-md p-2 hover:bg-muted" aria-label={"Edit "+title}><Pencil className="size-4"/></button><button onClick={()=>void remove(table,row.id)} className="rounded-md p-2 text-destructive hover:bg-destructive/10" aria-label={"Delete "+title}><Trash2 className="size-4"/></button></div></td></tr>)}</tbody></table></div>}
    </section>;
  }

  const pageAction = (title:string,table:string,fields:Field[]) => <button onClick={()=>openForm(table,title,fields)} className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"><Plus className="size-4"/>Add {title.toLowerCase()}</button>;

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-primary">Transport management</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{pageTitle}</h2><p className="mt-1 text-sm text-muted-foreground">School fleet, route planning, student transport, fuel and maintenance operations.</p></div><button onClick={()=>void load()} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><RefreshCw className="size-4"/>Refresh</button></div>
    {error&&<p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}{notice&&<p role="status" className="rounded-md border border-emerald-500/20 bg-emerald-500/5 p-3 text-sm text-emerald-700">{notice}</p>}
    {pageSlug==="reports"&&<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[
      {label:"Fleet vehicles",value:vehicles.length,icon:Bus},{label:"Active routes",value:routes.filter(r=>r.status==="active").length,icon:Gauge},{label:"Active passengers",value:activePassengers.length,icon:CheckCircle2},{label:"Operating cost",value:money(totalFuelCost+totalMaintenanceCost),icon:Fuel}
    ].map(item=><article key={item.label} className="rounded-xl border bg-card p-4"><div className="flex items-center justify-between text-sm text-muted-foreground"><span>{item.label}</span><item.icon className="size-4 text-primary"/></div><p className="mt-3 text-2xl font-semibold tabular-nums">{item.value}</p></article>)}</div>}
    {loading?<div className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">Loading transport records...</div>:<>
      {pageSlug==="transport-requests"&&<div className="space-y-4">
        <div className="flex flex-wrap justify-end gap-2">{pageAction("route","routes",routeFields)}{pageAction("stop","route_stops",stopFields)}</div>
        {renderRows(routes,[{key:"name",label:"Route"},{key:"start_point",label:"Start"},{key:"end_point",label:"Destination"},{key:"monthly_fee",label:"Monthly fee",render:r=>money(r.monthly_fee)},{key:"vehicle_id",label:"Vehicle",render:r=>vehicleName(r.vehicle_id)},{key:"status",label:"Status",render:r=><span className={"rounded-full px-2 py-1 text-xs "+statusTone(r.status)}>{r.status}</span>}],"routes",routeFields,"Routes")}
        <section className="overflow-hidden rounded-xl border bg-card"><div className="border-b p-4"><h3 className="font-semibold">Route stop sequence</h3><p className="mt-1 text-xs text-muted-foreground">Pickup and drop-off times, ordered stops and stop-level monthly fees.</p></div>{stops.length===0?<p className="p-8 text-center text-sm text-muted-foreground">No stops added yet.</p>:<div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="px-4 py-3">Route</th><th className="px-4 py-3">Stop</th><th className="px-4 py-3">Sequence</th><th className="px-4 py-3">Pickup</th><th className="px-4 py-3">Drop-off</th><th className="px-4 py-3">Monthly fee</th><th className="px-4 py-3">Actions</th></tr></thead><tbody className="divide-y">{stops.map(s=><tr key={s.id}><td className="px-4 py-3">{routeName(s.route_id)}</td><td className="px-4 py-3 font-medium">{s.stop_name}</td><td className="px-4 py-3">{s.stop_order}</td><td className="px-4 py-3">{s.pickup_time??"—"}</td><td className="px-4 py-3">{s.dropoff_time??"—"}</td><td className="px-4 py-3">{money(s.monthly_fee)}</td><td className="px-4 py-3"><button onClick={()=>openForm("route_stops","Stop",stopFields,s)} className="rounded p-2 hover:bg-muted"><Pencil className="size-4"/></button><button onClick={()=>void remove("route_stops",s.id)} className="rounded p-2 text-destructive hover:bg-destructive/10"><Trash2 className="size-4"/></button></td></tr>)}</tbody></table></div>}</section>
      </div>}
      {pageSlug==="passenger-assignments"&&<div className="space-y-4">{pageAction("vehicle","vehicles",vehicleFields)}{renderRows(vehicles,[{key:"registration_no",label:"Registration"},{key:"vehicle_type",label:"Type"},{key:"capacity",label:"Seats"},{key:"status",label:"Status",render:r=><span className={"rounded-full px-2 py-1 text-xs "+statusTone(r.status)}>{r.status}</span>},{key:"assigned",label:"Active passengers",render:r=>assignments.filter(a=>a.status==="active"&&routes.find(x=>x.id===a.route_id)?.vehicle_id===r.id).length+" / "+r.capacity}],"vehicles",vehicleFields,"Fleet vehicles")}</div>}
      {pageSlug==="student-assignments"&&<div className="space-y-4">{pageAction("passenger assignment","passenger_assignments",assignmentFields)}{renderRows(assignments,[{key:"student_id",label:"Student",render:r=>studentName(r.student_id)},{key:"route_id",label:"Route",render:r=>routeName(r.route_id)},{key:"stop_id",label:"Stop",render:r=>stopName(r.stop_id)},{key:"start_date",label:"Start date",render:r=>dateLabel(r.start_date)},{key:"end_date",label:"End date",render:r=>dateLabel(r.end_date)},{key:"status",label:"Status",render:r=><span className={"rounded-full px-2 py-1 text-xs "+statusTone(r.status)}>{r.status}</span>}],"passenger_assignments",assignmentFields,"Passenger assignments")}</div>}
      {pageSlug==="fuel"&&<div className="space-y-4">{pageAction("fuel entry","fuel_logs",fuelFields)}{renderRows(visibleFuel,[{key:"fuel_date",label:"Date",render:r=>dateLabel(r.fuel_date)},{key:"vehicle_id",label:"Vehicle",render:r=>vehicleName(r.vehicle_id)},{key:"litres",label:"Litres"},{key:"unit_price",label:"Price / litre",render:r=>money(r.unit_price)},{key:"total_cost",label:"Total",render:r=>money(r.total_cost)},{key:"odometer",label:"Odometer"}],"fuel_logs",fuelFields,"Fuel log")}</div>}
      {pageSlug==="maintenance"&&<div className="space-y-4">{pageAction("service record","maintenance_records",maintenanceFields)}{renderRows(visibleMaintenance,[{key:"vehicle_id",label:"Vehicle",render:r=>vehicleName(r.vehicle_id)},{key:"service_type",label:"Service"},{key:"service_date",label:"Date",render:r=>dateLabel(r.service_date)},{key:"cost",label:"Cost",render:r=>money(r.cost)},{key:"next_service_date",label:"Next due",render:r=>dateLabel(r.next_service_date)},{key:"status",label:"Status",render:r=><span className={"rounded-full px-2 py-1 text-xs "+statusTone(r.status)}>{r.status}</span>}],"maintenance_records",maintenanceFields,"Maintenance register")}</div>}
      {pageSlug==="reports"&&<div className="space-y-4"><div className="flex justify-end"><button onClick={()=>exportCsv([...routes,...vehicles,...assignments,...fuelLogs,...maintenance],"transport-report.csv")} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><ArrowDownToLine className="size-4"/>Export report CSV</button></div><div className="grid gap-3 md:grid-cols-2"><section className="rounded-xl border bg-card p-4"><h3 className="font-semibold">Fleet utilization</h3><p className="mt-2 text-sm text-muted-foreground">{activePassengers.length} active student assignments across {routes.length} routes and {vehicles.length} vehicles.</p>{vehicles.map(v=><div key={v.id} className="mt-3 flex items-center justify-between text-sm"><span>{v.registration_no}</span><span className="font-medium">{assignments.filter(a=>a.status==="active"&&routes.find(r=>r.id===a.route_id)?.vehicle_id===v.id).length} / {v.capacity} seats</span></div>)}</section><section className="rounded-xl border bg-card p-4"><h3 className="font-semibold">Operating expenses</h3><div className="mt-3 flex justify-between text-sm"><span>Fuel expense</span><strong>{money(totalFuelCost)}</strong></div><div className="mt-2 flex justify-between text-sm"><span>Maintenance expense</span><strong>{money(totalMaintenanceCost)}</strong></div><div className="mt-3 border-t pt-3 flex justify-between text-sm"><span>Total</span><strong>{money(totalFuelCost+totalMaintenanceCost)}</strong></div></section></div><section className="rounded-xl border bg-card p-4"><h3 className="font-semibold">Upcoming maintenance</h3>{maintenance.filter(m=>m.next_service_date&&m.next_service_date>=today()&&m.status!=="cancelled").sort((a,b)=>String(a.next_service_date).localeCompare(String(b.next_service_date))).slice(0,10).map(m=><div key={m.id} className="flex justify-between gap-3 border-b py-2 text-sm last:border-0"><span>{vehicleName(m.vehicle_id)} · {m.service_type}</span><span className="text-muted-foreground">{dateLabel(m.next_service_date)}</span></div>)}</section></div>}
      {pageSlug==="settings"&&<form onSubmit={saveSettings} className="rounded-xl border bg-card p-5"><div className="mb-4"><h3 className="font-semibold">School transport settings</h3><p className="mt-1 text-xs text-muted-foreground">Saved separately for this school. These values guide alerts and default billing.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[{key:"fuel_alert_litres",label:"Low fuel alert (litres)"},{key:"maintenance_alert_days",label:"Maintenance reminder (days)"},{key:"default_monthly_fee",label:"Default monthly transport fee (BDT)"},{key:"max_vehicle_age_years",label:"Vehicle age review threshold (years)"},{key:"transport_manager_name",label:"Transport manager"},{key:"transport_contact_phone",label:"Emergency contact phone"},{key:"currency",label:"Currency"}].map(field=><label key={field.key} className="space-y-1.5 text-sm"><span className="font-medium">{field.label}</span><input type={["fuel_alert_litres","maintenance_alert_days","default_monthly_fee","max_vehicle_age_years"].includes(field.key)?"number":"text"} min="0" value={String(draft[field.key]??settings[field.key]??(field.key==="currency"?"BDT":""))} onChange={e=>setDraft(p=>({...p,[field.key]:e.target.value}))} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></label>)}
      </div><button disabled={saving} className="mt-5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving?"Saving...":"Save settings"}</button></form>}
    </>}
    <FormSurface open={modalOpen} onOpenChange={setModalOpen} size="wide"><form onSubmit={save} className="space-y-5 rounded-xl border bg-card p-5"><div className="flex items-start justify-between border-b pb-3"><div><h3 className="font-semibold">{editingId?"Edit":"Add"} {formTitle}</h3><p className="mt-1 text-xs text-muted-foreground">Changes are saved to the active school's transport records.</p></div><button type="button" onClick={()=>setModalOpen(false)} className="rounded-md p-2 hover:bg-muted" aria-label="Close"><X className="size-4"/></button></div><div className="grid gap-4 sm:grid-cols-2">{formFields.map(field=><FieldInput key={field.key} field={field} value={draft[field.key]} onChange={v=>setField(field.key,v)}/>)}</div><div className="flex justify-end gap-2 border-t pt-4"><button type="button" onClick={()=>setModalOpen(false)} className="rounded-md border px-4 py-2 text-sm">Cancel</button><button disabled={saving} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">{saving?"Saving...":"Save record"}</button></div></form></FormSurface>
  </div>;
}
