import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDownToLine, Check, Pencil, Plus, RefreshCw, Search, Trash2, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useConfirmDialog } from "@/components/ui/confirm-dialog-provider";

/* eslint-disable @typescript-eslint/no-explicit-any -- inventory rows are joined across custom Supabase schemas. */
type Row = Record<string, any>;
type LineDraft = { item_id: string; quantity: string; unit_cost: string };

const db = () => (supabase as any).schema("inventory");
const today = () => new Date().toISOString().slice(0, 10);
const money = (value: unknown) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 2 }).format(Number(value ?? 0));
const quantity = (value: unknown) => new Intl.NumberFormat("en-BD", { maximumFractionDigits: 3 }).format(Number(value ?? 0));
const dateLabel = (value: string) => value ? new Date(value + "T00:00:00").toLocaleDateString() : "—";

function InputField({ label, value, onChange, type = "text", required = false, min, step, placeholder }: {
  label: string; value: string | number; onChange: (value: string) => void; type?: string; required?: boolean; min?: number; step?: number; placeholder?: string;
}) {
  return <label className="block min-w-0 space-y-1.5 text-sm"><span className="font-medium">{label}{required && <span className="text-destructive"> *</span>}</span><input type={type} required={required} min={min} step={step} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring/30" /></label>;
}
function SelectField({ label, value, onChange, options, required = false }: {
  label: string; value: string; onChange: (value: string) => void; options: { value: string; label: string }[]; required?: boolean;
}) {
  return <label className="block min-w-0 space-y-1.5 text-sm"><span className="font-medium">{label}{required && <span className="text-destructive"> *</span>}</span><select required={required} value={value} onChange={e => onChange(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select...</option>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
}
function TextAreaField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block space-y-1.5 text-sm sm:col-span-2"><span className="font-medium">{label}</span><textarea rows={2} value={value} onChange={e => onChange(e.target.value)} className="w-full rounded-md border bg-background px-3 py-2 text-sm" /></label>;
}
function Panel({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <section className="rounded-xl border bg-card"><div className="flex items-center justify-between gap-3 border-b px-4 py-3"><h3 className="text-sm font-semibold">{title}</h3>{action}</div><div className="p-4">{children}</div></section>;
}
function Empty({ children = "No records found." }: { children?: string }) {
  return <div className="py-10 text-center text-sm text-muted-foreground">{children}</div>;
}

export default function InventoryPage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const confirmDialog = useConfirmDialog();
  const [items,setItems]=useState<Row[]>([]);
  const [movements,setMovements]=useState<Row[]>([]);
  const [suppliers,setSuppliers]=useState<Row[]>([]);
  const [purchases,setPurchases]=useState<Row[]>([]);
  const [purchaseLines,setPurchaseLines]=useState<Row[]>([]);
  const [assets,setAssets]=useState<Row[]>([]);
  const [depreciations,setDepreciations]=useState<Row[]>([]);
  const [settings,setSettings]=useState<Row>({});
  const [draft,setDraft]=useState<Row>({});
  const [lines,setLines]=useState<LineDraft[]>([{item_id:"",quantity:"1",unit_cost:"0"}]);
  const [editingId,setEditingId]=useState<string|null>(null);
  const [search,setSearch]=useState("");
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const load=useCallback(async()=>{
    if(!schoolId)return;
    setLoading(true);setError("");
    try{
      const [i,m,s,p,pl,a,d,st]=await Promise.all([
        db().from("items").select("*").eq("school_id",schoolId).order("name"),
        db().from("stock_movements").select("*").eq("school_id",schoolId).order("movement_date",{ascending:false}).limit(500),
        db().from("suppliers").select("*").eq("school_id",schoolId).order("name"),
        db().from("purchases").select("*").eq("school_id",schoolId).order("purchase_date",{ascending:false}),
        db().from("purchase_lines").select("*").eq("school_id",schoolId),
        db().from("fixed_assets").select("*").eq("school_id",schoolId).order("purchase_date",{ascending:false}),
        db().from("depreciation_entries").select("*").eq("school_id",schoolId).order("period_end",{ascending:false}),
        supabase.schema("operations").from("module_workspace_settings").select("settings").eq("school_id",schoolId).eq("module_key","inventory").eq("page_key","settings").maybeSingle()
      ]);
      for(const r of [i,m,s,p,pl,a,d,st])if(r.error)throw r.error;
      setItems(i.data??[]);setMovements(m.data??[]);setSuppliers(s.data??[]);setPurchases(p.data??[]);
      setPurchaseLines(pl.data??[]);setAssets(a.data??[]);setDepreciations(d.data??[]);
      setSettings((st.data?.settings as Row)??{});
    }catch(e){setError(e instanceof Error?e.message:"Unable to load inventory data.");}
    finally{setLoading(false);}
  },[schoolId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch current school inventory asynchronously.
  useEffect(()=>{void load();},[load]);

  const stockByItem=useMemo(()=>{
    const totals:Record<string,number>={};
    for(const m of movements){
      const delta=m.movement_type==="in"?Number(m.quantity):m.movement_type==="out"?-Number(m.quantity):Number(m.quantity);
      totals[m.item_id]=(totals[m.item_id]??0)+delta;
    }
    return totals;
  },[movements]);
  const lowStock=items.filter(x=>x.is_active && (stockByItem[x.id]??0)<=Number(x.reorder_level??0));
  const totalValue=items.reduce((sum,x)=>sum+(stockByItem[x.id]??0)*Number(x.average_cost??0),0);
  const filteredItems=items.filter(x=>[x.name,x.sku,x.barcode,x.category].some(v=>String(v??"").toLowerCase().includes(search.toLowerCase())));
  const title:Record<string,string>={"items-stock":"Items & Stock","suppliers":"Suppliers","purchases":"Purchases","stock-operations":"Stock Operations","fixed-assets":"Fixed Assets","depreciation":"Depreciation","reports":"Inventory Reports","settings":"Inventory Settings"};
  const heading=title[pageSlug]??"Inventory";
  const clear=()=>{setDraft({});setEditingId(null);setError("");setNotice("");};
  const set=(key:string,value:unknown)=>setDraft((v:Row)=>({...v,[key]:value}));
  const submit=async(event:FormEvent<HTMLFormElement>,table:string,defaults:Row={})=>{
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const payload:Row={...defaults,...draft,school_id:schoolId};
      for(const key of ["id","created_at","updated_at","created_by","average_cost","accumulated_depreciation"])delete payload[key];
      if("is_active" in payload)payload.is_active=payload.is_active===false||payload.is_active==="false"?false:true;
      const result=editingId
        ? await db().from(table).update(payload).eq("school_id",schoolId).eq("id",editingId)
        : await db().from(table).insert(payload);
      if(result.error)throw result.error;
      clear();setNotice("Saved successfully.");await load();
    }catch(e){setError(e instanceof Error?e.message:"Unable to save record.");}
    finally{setSaving(false);}
  };
  const remove=async(table:string,id:string)=>{
    if(!(await confirmDialog({title:"Delete record?",message:"This inventory record will be permanently deleted.",confirmLabel:"Delete",destructive:true})))return;
    setError("");setNotice("");
    const {error:e}=await db().from(table).delete().eq("school_id",schoolId).eq("id",id);
    if(e)setError(e.message);else{setNotice("Record deleted.");await load();}
  };
  const exportCsv=(rows:Row[],name:string)=>{
    if(!rows.length)return;
    const cols=Object.keys(rows[0]).filter(k=>!["school_id","created_by","updated_by"].includes(k));
    const csv=[cols.join(","),...rows.map(r=>cols.map(k=>JSON.stringify(String(r[k]??""))).join(","))].join("\n");
    const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download=name+".csv";a.click();URL.revokeObjectURL(url);
  };
  const startEdit=(row:Row)=>{setDraft({...row});setEditingId(row.id);setNotice("");setError("");};

  async function createPurchase(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const valid=lines.filter(l=>l.item_id&&Number(l.quantity)>0&&Number(l.unit_cost)>=0);
      if(valid.length===0)throw new Error("Add at least one valid purchase line.");
      if(new Set(valid.map(l=>l.item_id)).size!==valid.length)throw new Error("An item can appear only once in a purchase.");
      const {error:e}=await db().rpc("create_purchase",{p_school_id:schoolId,p_purchase_no:draft.purchase_no,p_supplier_id:draft.supplier_id,p_purchase_date:draft.purchase_date||today(),p_expected_date:draft.expected_date||null,p_notes:draft.notes||null,p_lines:valid.map(l=>({item_id:l.item_id,quantity:Number(l.quantity),unit_cost:Number(l.unit_cost)}))});
      if(e)throw e;
      setDraft({});setLines([{item_id:"",quantity:"1",unit_cost:"0"}]);setNotice("Purchase created as draft.");await load();
    }catch(e){setError(e instanceof Error?e.message:"Unable to create purchase.");}
    finally{setSaving(false);}
  }
  async function updatePurchaseStatus(id:string,status:"ordered"|"cancelled"){
    if(status==="cancelled"&&!(await confirmDialog({title:"Cancel purchase order?",message:"The purchase order will be marked as cancelled.",confirmLabel:"Cancel order",destructive:true})))return;
    const {error:e}=await db().from("purchases").update({status}).eq("school_id",schoolId).eq("id",id);
    if(e)setError(e.message);else{setNotice(status==="ordered"?"Purchase marked as ordered.":"Purchase cancelled.");await load();}
  }
  async function receivePurchase(id:string){
    if(!(await confirmDialog({title:"Receive purchase?",message:"All purchase lines will be added to stock and stock movements will be posted.",confirmLabel:"Receive purchase"})))return;
    const {error:e}=await db().rpc("receive_purchase",{p_school_id:schoolId,p_purchase_id:id});
    if(e)setError(e.message);else{setNotice("Purchase received and stock updated.");await load();}
  }
  async function createMovement(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const type=(draft.movement_type??"in") as string;
      const qty=Number(draft.quantity);
      if(!Number.isFinite(qty)||qty===0)throw new Error("Enter a valid non-zero quantity.");
      if(type!=="adjustment"&&qty<0)throw new Error("Quantity must be positive for stock in/out.");
      const {error:e}=await db().from("stock_movements").insert({school_id:schoolId,item_id:draft.item_id,movement_type:type,quantity:qty,movement_date:draft.movement_date||today(),reference:draft.reference||null,notes:draft.notes||null});
      if(e)throw e;
      clear();setNotice("Stock movement posted.");await load();
    }catch(e){setError(e instanceof Error?e.message:"Unable to post stock movement.");}
    finally{setSaving(false);}
  }
  async function calculateDepreciation(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const asset=assets.find(x=>x.id===draft.asset_id);
      if(!asset||asset.status!=="active")throw new Error("Select an active fixed asset.");
      const start=String(draft.period_start||"");const end=String(draft.period_end||"");
      if(!start||!end||end<start)throw new Error("Choose a valid depreciation period.");
      const months=Math.max(1,(new Date(end+"T00:00:00").getFullYear()-new Date(start+"T00:00:00").getFullYear())*12+new Date(end+"T00:00:00").getMonth()-new Date(start+"T00:00:00").getMonth()+1);
      const opening=Number(asset.purchase_cost)-Number(asset.accumulated_depreciation);
      const remaining=Math.max(0,Number(asset.purchase_cost)-Number(asset.salvage_value)-Number(asset.accumulated_depreciation));
      const straight=(Number(asset.purchase_cost)-Number(asset.salvage_value))/Number(asset.useful_life_months)*months;
      const monthlyRate=1-Math.pow(Number(asset.salvage_value||0.01)/Number(asset.purchase_cost),1/Number(asset.useful_life_months));
      const reducing=opening*(1-Math.pow(1-monthlyRate,months));
      const amount=Math.min(remaining,Math.max(0,Number((asset.depreciation_method==="reducing_balance"?reducing:straight).toFixed(2))));
      if(amount<=0)throw new Error("No depreciable amount remains for this asset.");
      const {error:e}=await db().from("depreciation_entries").insert({school_id:schoolId,asset_id:asset.id,period_start:start,period_end:end,method:asset.depreciation_method==="reducing_balance"?"reducing_balance":"straight_line",opening_value:Number(opening.toFixed(2)),depreciation_amount:amount,closing_value:Number((opening-amount).toFixed(2))});
      if(e)throw e;
      clear();setNotice("Depreciation calculated. Review and post it when ready.");await load();
    }catch(e){setError(e instanceof Error?e.message:"Unable to calculate depreciation.");}
    finally{setSaving(false);}
  }
  async function postDepreciation(id:string){
    if(!(await confirmDialog({title:"Post depreciation?",message:"This depreciation entry will update the fixed-asset register.",confirmLabel:"Post depreciation"})))return;
    const {error:e}=await db().rpc("post_depreciation",{p_school_id:schoolId,p_entry_id:id});
    if(e)setError(e.message);else{setNotice("Depreciation posted to the asset register.");await load();}
  }
  async function saveSettings(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setError("");setNotice("");
    const {error:e}=await supabase.schema("operations").from("module_workspace_settings").upsert({school_id:schoolId,module_key:"inventory",page_key:"settings",settings:{...settings,...draft},updated_at:new Date().toISOString()},{onConflict:"school_id,module_key,page_key"});
    if(e)setError(e.message);else{setSettings({...settings,...draft});setDraft({});setNotice("Inventory settings saved.");}
    setSaving(false);
  }
  const itemOptions=items.filter(x=>x.is_active).map(x=>({value:x.id,label:x.name+(x.sku?" · "+x.sku:"")}));
  const supplierOptions=suppliers.filter(x=>x.is_active).map(x=>({value:x.id,label:x.name}));
  const statusPill=(status:string)=><span className="rounded-full border px-2 py-1 text-[11px] font-medium capitalize text-muted-foreground">{status.replaceAll("_"," ")}</span>;
  const toolbar=<div className="flex flex-wrap items-center justify-between gap-2"><div className="relative min-w-[210px] flex-1 sm:max-w-sm"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><input aria-label="Search inventory records" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search..." className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm"/></div><button type="button" onClick={()=>void load()} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"><RefreshCw className="size-4"/>Refresh</button></div>;

  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs capitalize text-muted-foreground">Inventory / {heading}</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">{heading}</h1><p className="mt-1 text-sm text-muted-foreground">School-scoped stock, procurement and fixed-asset control.</p></div>{["items-stock","stock-operations","suppliers","purchases","fixed-assets","depreciation"].includes(pageSlug) && <button type="button" onClick={()=>exportCsv(pageSlug==="items-stock"?items:pageSlug==="stock-operations"?movements:pageSlug==="suppliers"?suppliers:pageSlug==="purchases"?purchases:pageSlug==="fixed-assets"?assets:depreciations,"inventory-"+pageSlug)} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"><ArrowDownToLine className="size-4"/>Export CSV</button>}</header>
    {error&&<div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">{error}</div>}
    {notice&&<div role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</div>}
    {loading?<div className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">Loading inventory...</div>:null}

    {pageSlug==="items-stock"&&<>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[["Active items",items.filter(x=>x.is_active).length],["Units on hand",quantity(Object.values(stockByItem).reduce((a,b)=>a+b,0))],["Low stock",lowStock.length],["Stock value",money(totalValue)]].map(([label,value])=><div key={String(label)} className="rounded-xl border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-3 text-2xl font-semibold tabular-nums">{value}</p></div>)}
      </div>
      <Panel title="Item catalogue" action={<button type="button" onClick={()=>{clear();setDraft({unit:settings.default_unit||"piece",reorder_level:settings.low_stock_threshold??0,is_active:true});}} className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground"><Plus className="size-3.5"/>Add item</button>}>
        {toolbar}
        <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2">Item</th><th className="p-2">SKU / Barcode</th><th className="p-2">Category</th><th className="p-2 text-right">On hand</th><th className="p-2 text-right">Reorder at</th><th className="p-2">Status</th><th className="p-2"/></tr></thead><tbody>{filteredItems.map(x=><tr key={x.id} className="border-b last:border-0"><td className="p-2"><p className="font-medium">{x.name}</p><p className="text-xs text-muted-foreground">{x.unit}</p></td><td className="p-2 text-muted-foreground">{x.sku||"—"}{x.barcode&&<p className="text-xs">{x.barcode}</p>}</td><td className="p-2">{x.category||"—"}</td><td className="p-2 text-right font-medium tabular-nums">{quantity(stockByItem[x.id]??0)}</td><td className="p-2 text-right tabular-nums">{quantity(x.reorder_level)}</td><td className="p-2">{(stockByItem[x.id]??0)<=Number(x.reorder_level)?statusPill("low stock"):statusPill(x.is_active?"active":"inactive")}</td><td className="p-2"><div className="flex justify-end gap-1"><button type="button" onClick={()=>startEdit(x)} className="rounded border p-1.5" aria-label="Edit item"><Pencil className="size-3.5"/></button><button type="button" onClick={()=>void remove("items",x.id)} className="rounded border p-1.5 text-destructive" aria-label="Delete item"><Trash2 className="size-3.5"/></button></div></td></tr>)}</tbody></table>{filteredItems.length===0&&<Empty>No items yet. Add the school's first inventory item.</Empty>}</div>
      </Panel>
      {(editingId||Object.keys(draft).length>0)&&<Panel title={editingId?"Edit item":"New inventory item"} action={<button onClick={clear} className="rounded border p-1.5" aria-label="Close form"><X className="size-4"/></button>}><form onSubmit={e=>void submit(e,"items",{unit:"piece",reorder_level:0,is_active:true})} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><InputField label="Item name" value={draft.name??""} onChange={v=>set("name",v)} required/><InputField label="SKU" value={draft.sku??""} onChange={v=>set("sku",v)} placeholder="Unique within this school"/><InputField label="Barcode" value={draft.barcode??""} onChange={v=>set("barcode",v)}/><InputField label="Category" value={draft.category??""} onChange={v=>set("category",v)}/><InputField label="Unit" value={draft.unit??"piece"} onChange={v=>set("unit",v)} required/><InputField label="Reorder level" type="number" min={0} step={0.001} value={draft.reorder_level??0} onChange={v=>set("reorder_level",Number(v))}/><SelectField label="Status" value={draft.is_active===false||draft.is_active==="false"?"false":"true"} onChange={v=>set("is_active",v==="true")} options={[{value:"true",label:"Active"},{value:"false",label:"Inactive"}]}/><TextAreaField label="Description" value={draft.description??""} onChange={v=>set("description",v)}/><div className="flex items-end gap-2 sm:col-span-2 xl:col-span-3"><button disabled={saving} className="h-9 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">{saving?"Saving...":editingId?"Save changes":"Create item"}</button></div></form></Panel>}
    </>}

    {pageSlug==="stock-operations"&&<>
      <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Total movements</p><p className="mt-2 text-2xl font-semibold">{movements.length}</p></div><div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Stock in</p><p className="mt-2 text-2xl font-semibold">{quantity(movements.filter(x=>x.movement_type==="in").reduce((a,x)=>a+Number(x.quantity),0))}</p></div><div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Stock out</p><p className="mt-2 text-2xl font-semibold">{quantity(movements.filter(x=>x.movement_type==="out").reduce((a,x)=>a+Number(x.quantity),0))}</p></div></div>
      <Panel title="Post stock movement"><form onSubmit={e=>void createMovement(e)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Item" value={draft.item_id??""} onChange={v=>set("item_id",v)} options={itemOptions} required/><SelectField label="Movement type" value={draft.movement_type??"in"} onChange={v=>set("movement_type",v)} options={[{value:"in",label:"Stock in"},{value:"out",label:"Stock out"},{value:"adjustment",label:"Adjustment (+/-)"}]} required/><InputField label="Quantity" type="number" step={0.001} value={draft.quantity??""} onChange={v=>set("quantity",v)} required/><InputField label="Date" type="date" value={draft.movement_date??today()} onChange={v=>set("movement_date",v)}/><InputField label="Reference" value={draft.reference??""} onChange={v=>set("reference",v)}/><TextAreaField label="Notes" value={draft.notes??""} onChange={v=>set("notes",v)}/><div className="flex items-end"><button disabled={saving} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">{saving?"Posting...":"Post movement"}</button></div></form><p className="mt-3 text-xs text-muted-foreground">Stock-out and negative adjustments are checked against the live balance by the database. Posted movements cannot be edited or deleted; use a correcting movement.</p></Panel>
      <Panel title="Movement ledger">{toolbar}<div className="mt-3 divide-y">{movements.filter(x=>{const item=items.find(i=>i.id===x.item_id);return !search||[item?.name,x.reference,x.movement_type].some(v=>String(v??"").toLowerCase().includes(search.toLowerCase()));}).map(x=><div key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div><p className="font-medium">{items.find(i=>i.id===x.item_id)?.name??"Item"}</p><p className="text-xs text-muted-foreground">{dateLabel(x.movement_date)} · {x.reference||"No reference"}</p></div><div className="text-right">{statusPill(x.movement_type)}<p className="mt-1 font-semibold tabular-nums">{x.movement_type==="out"?"−":x.movement_type==="in"?"+":""}{quantity(x.quantity)}</p></div></div>)}{movements.length===0&&<Empty/>}</div></Panel>
    </>}

    {pageSlug==="suppliers"&&<><Panel title="Supplier directory" action={<button type="button" onClick={()=>{clear();setDraft({is_active:true});}} className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs text-primary-foreground"><Plus className="size-3.5"/>Add supplier</button>}>{toolbar}<div className="mt-3 divide-y">{suppliers.filter(x=>!search||[x.name,x.supplier_code,x.phone,x.email].some(v=>String(v??"").toLowerCase().includes(search.toLowerCase()))).map(x=><div key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{x.name}</p><p className="text-xs text-muted-foreground">{x.supplier_code} · {x.contact_person||"No contact"} · {x.phone||x.email||"No contact details"}</p></div><div className="flex items-center gap-2">{statusPill(x.is_active?"active":"inactive")}<button onClick={()=>startEdit(x)} className="rounded border p-1.5"><Pencil className="size-3.5"/></button><button onClick={()=>void remove("suppliers",x.id)} className="rounded border p-1.5 text-destructive"><Trash2 className="size-3.5"/></button></div></div>)}{suppliers.length===0&&<Empty>No suppliers yet.</Empty>}</div></Panel>{(editingId||Object.keys(draft).length>0)&&<Panel title={editingId?"Edit supplier":"New supplier"}><form onSubmit={e=>void submit(e,"suppliers",{is_active:true})} className="grid gap-3 sm:grid-cols-2"><InputField label="Supplier code" value={draft.supplier_code??""} onChange={v=>set("supplier_code",v)} required/><InputField label="Supplier name" value={draft.name??""} onChange={v=>set("name",v)} required/><InputField label="Contact person" value={draft.contact_person??""} onChange={v=>set("contact_person",v)}/><InputField label="Phone" value={draft.phone??""} onChange={v=>set("phone",v)}/><InputField label="Email" type="email" value={draft.email??""} onChange={v=>set("email",v)}/><InputField label="Tax reference" value={draft.tax_reference??""} onChange={v=>set("tax_reference",v)}/><InputField label="Address" value={draft.address??""} onChange={v=>set("address",v)}/><SelectField label="Status" value={draft.is_active===false||draft.is_active==="false"?"false":"true"} onChange={v=>set("is_active",v==="true")} options={[{value:"true",label:"Active"},{value:"false",label:"Inactive"}]}/><TextAreaField label="Notes" value={draft.notes??""} onChange={v=>set("notes",v)}/><button disabled={saving} className="h-9 w-fit rounded-md bg-primary px-4 text-sm text-primary-foreground">{saving?"Saving...":"Save supplier"}</button></form></Panel>}</>}

    {pageSlug==="purchases"&&<><Panel title="Create purchase order"><form onSubmit={e=>void createPurchase(e)} className="space-y-4"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><InputField label="Purchase number" value={draft.purchase_no??""} onChange={v=>set("purchase_no",v)} required/><SelectField label="Supplier" value={draft.supplier_id??""} onChange={v=>set("supplier_id",v)} options={supplierOptions} required/><InputField label="Purchase date" type="date" value={draft.purchase_date??today()} onChange={v=>set("purchase_date",v)}/><InputField label="Expected date" type="date" value={draft.expected_date??""} onChange={v=>set("expected_date",v)}/></div><div className="space-y-2"><div className="flex items-center justify-between"><p className="text-sm font-medium">Purchase lines</p><button type="button" onClick={()=>setLines(v=>[...v,{item_id:"",quantity:"1",unit_cost:"0"}])} className="inline-flex items-center gap-1 text-xs font-medium text-primary"><Plus className="size-3.5"/>Add line</button></div>{lines.map((l,index)=><div key={index} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[2fr_1fr_1fr_auto]"><SelectField label="Item" value={l.item_id} onChange={v=>setLines(old=>old.map((x,i)=>i===index?{...x,item_id:v}:x))} options={itemOptions} required/><InputField label="Quantity" type="number" min={0.001} step={0.001} value={l.quantity} onChange={v=>setLines(old=>old.map((x,i)=>i===index?{...x,quantity:v}:x))}/><InputField label="Unit cost (BDT)" type="number" min={0} step={0.01} value={l.unit_cost} onChange={v=>setLines(old=>old.map((x,i)=>i===index?{...x,unit_cost:v}:x))}/><button type="button" disabled={lines.length===1} onClick={()=>setLines(old=>old.filter((_,i)=>i!==index))} className="self-end rounded border p-2 text-destructive disabled:opacity-30"><X className="size-4"/></button></div>)}</div><TextAreaField label="Notes" value={draft.notes??""} onChange={v=>set("notes",v)}/><div className="flex items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Estimated total <strong className="ml-1 text-foreground">{money(lines.reduce((s,l)=>s+Number(l.quantity||0)*Number(l.unit_cost||0),0))}</strong></p><button disabled={saving||!suppliers.length||!items.length} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">{saving?"Creating...":"Create purchase"}</button></div></form></Panel><Panel title="Purchase register"><div className="divide-y">{purchases.filter(x=>!search||[x.purchase_no,x.status].some(v=>String(v??"").toLowerCase().includes(search.toLowerCase()))).map(x=>{const supplier=suppliers.find(s=>s.id===x.supplier_id);const ls=purchaseLines.filter(l=>l.purchase_id===x.id);return <div key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{x.purchase_no} · {supplier?.name??"Supplier"}</p><p className="text-xs text-muted-foreground">{dateLabel(x.purchase_date)} · {ls.length} item lines · {money(x.subtotal)}</p></div><div className="flex items-center gap-2">{statusPill(x.status)}{x.status==="draft"&&<button type="button" onClick={()=>void updatePurchaseStatus(x.id,"ordered")} className="h-8 rounded-md border px-3 text-xs">Mark ordered</button>}{["draft","ordered"].includes(x.status)&&<><button type="button" onClick={()=>void receivePurchase(x.id)} className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs text-primary-foreground"><Check className="size-3.5"/>Receive</button><button type="button" onClick={()=>void updatePurchaseStatus(x.id,"cancelled")} className="h-8 rounded-md border px-3 text-xs text-destructive">Cancel</button></>}</div></div>})}{purchases.length===0&&<Empty>No purchase orders yet.</Empty>}</div></Panel></>}

    {pageSlug==="fixed-assets"&&<><Panel title="Fixed asset register" action={<button onClick={()=>{clear();setDraft({purchase_date:today(),depreciation_method:"straight_line",useful_life_months:60,salvage_value:0,status:"active"});}} className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs text-primary-foreground"><Plus className="size-3.5"/>Add asset</button>}><div className="divide-y">{assets.filter(x=>!search||[x.name,x.asset_code,x.category].some(v=>String(v??"").toLowerCase().includes(search.toLowerCase()))).map(x=><div key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{x.asset_code} · {x.name}</p><p className="text-xs text-muted-foreground">{x.category||"Uncategorised"} · Purchased {dateLabel(x.purchase_date)} · Cost {money(x.purchase_cost)}</p><p className="text-xs text-muted-foreground">Book value {money(Number(x.purchase_cost)-Number(x.accumulated_depreciation))} · Accumulated depreciation {money(x.accumulated_depreciation)}</p></div><div className="flex items-center gap-2">{statusPill(x.status)}<button onClick={()=>startEdit(x)} className="rounded border p-1.5"><Pencil className="size-3.5"/></button><button onClick={()=>void remove("fixed_assets",x.id)} className="rounded border p-1.5 text-destructive"><Trash2 className="size-3.5"/></button></div></div>)}{assets.length===0&&<Empty>No fixed assets registered.</Empty>}</div></Panel>{(editingId||Object.keys(draft).length>0)&&<Panel title={editingId?"Edit fixed asset":"Register fixed asset"}><form onSubmit={e=>void submit(e,"fixed_assets",{status:"active",accumulated_depreciation:0})} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><InputField label="Asset code" value={draft.asset_code??""} onChange={v=>set("asset_code",v)} required/><InputField label="Asset name" value={draft.name??""} onChange={v=>set("name",v)} required/><InputField label="Category" value={draft.category??""} onChange={v=>set("category",v)}/><InputField label="Serial number" value={draft.serial_number??""} onChange={v=>set("serial_number",v)}/><InputField label="Purchase date" type="date" value={draft.purchase_date??today()} onChange={v=>set("purchase_date",v)} required/><InputField label="Purchase cost (BDT)" type="number" min={0.01} step={0.01} value={draft.purchase_cost??""} onChange={v=>set("purchase_cost",v)} required/><InputField label="Salvage value" type="number" min={0} step={0.01} value={draft.salvage_value??0} onChange={v=>set("salvage_value",v)}/><InputField label="Useful life (months)" type="number" min={1} step={1} value={draft.useful_life_months??60} onChange={v=>set("useful_life_months",v)} required/><SelectField label="Depreciation method" value={draft.depreciation_method??"straight_line"} onChange={v=>set("depreciation_method",v)} options={[{value:"straight_line",label:"Straight line"},{value:"reducing_balance",label:"Reducing balance"},{value:"none",label:"No depreciation"}]}/><SelectField label="Asset status" value={draft.status??"active"} onChange={v=>set("status",v)} options={[{value:"active",label:"Active"},{value:"disposed",label:"Disposed"},{value:"written_off",label:"Written off"}]}/><InputField label="Location" value={draft.location??""} onChange={v=>set("location",v)}/><TextAreaField label="Notes" value={draft.notes??""} onChange={v=>set("notes",v)}/><button disabled={saving} className="h-9 w-fit rounded-md bg-primary px-4 text-sm text-primary-foreground">{saving?"Saving...":"Save asset"}</button></form></Panel>}</>}

    {pageSlug==="depreciation"&&<><Panel title="Calculate depreciation"><form onSubmit={e=>void calculateDepreciation(e)} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Fixed asset" value={draft.asset_id??""} onChange={v=>set("asset_id",v)} options={assets.filter(a=>a.status==="active"&&a.depreciation_method!=="none").map(a=>({value:a.id,label:a.asset_code+" · "+a.name}))} required/><InputField label="Period start" type="date" value={draft.period_start??today().slice(0,7)+"-01"} onChange={v=>set("period_start",v)} required/><InputField label="Period end" type="date" value={draft.period_end??today()} onChange={v=>set("period_end",v)} required/><div className="flex items-end"><button disabled={saving} className="h-10 rounded-md bg-primary px-4 text-sm text-primary-foreground">{saving?"Calculating...":"Calculate"}</button></div></form></Panel><Panel title="Depreciation register"><div className="divide-y">{depreciations.map(x=>{const asset=assets.find(a=>a.id===x.asset_id);return <div key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{asset?.asset_code??"Asset"} · {asset?.name??"Asset"}</p><p className="text-xs text-muted-foreground">{dateLabel(x.period_start)} – {dateLabel(x.period_end)} · {x.method.replaceAll("_"," ")}</p><p className="text-xs text-muted-foreground">{money(x.opening_value)} − {money(x.depreciation_amount)} = {money(x.closing_value)}</p></div><div className="flex items-center gap-2">{statusPill(x.status)}{x.status==="calculated"&&<button type="button" onClick={()=>void postDepreciation(x.id)} className="h-8 rounded-md bg-primary px-3 text-xs text-primary-foreground">Post</button>}</div></div>})}{depreciations.length===0&&<Empty>No depreciation entries calculated.</Empty>}</div></Panel></>}

    {pageSlug==="reports"&&<><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["Items",items.length],["Suppliers",suppliers.filter(x=>x.is_active).length],["Open purchases",purchases.filter(x=>["draft","ordered"].includes(x.status)).length],["Low stock",lowStock.length]].map(([label,value])=><div key={String(label)} className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></div>)}</div><Panel title="Low-stock report"><div className="divide-y">{lowStock.map(x=><div key={x.id} className="flex items-center justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{x.name}</p><p className="text-xs text-muted-foreground">{x.sku||"No SKU"} · Reorder level {quantity(x.reorder_level)}</p></div><span className="font-semibold text-destructive">{quantity(stockByItem[x.id]??0)} {x.unit}</span></div>)}{lowStock.length===0&&<Empty>All active items are above their reorder levels.</Empty>}</div></Panel><Panel title="Stock valuation snapshot"><p className="text-2xl font-semibold">{money(totalValue)}</p><p className="mt-1 text-xs text-muted-foreground">Calculated from current on-hand quantities × item average cost where available. Configure cost valuation before relying on this figure for financial statements.</p></Panel></>}

    {pageSlug==="settings"&&<Panel title="School inventory defaults"><form onSubmit={e=>void saveSettings(e)} className="grid max-w-3xl gap-3 sm:grid-cols-2"><InputField label="Default unit" value={draft.default_unit??settings.default_unit??"piece"} onChange={v=>set("default_unit",v)}/><InputField label="Default low-stock threshold" type="number" min={0} step={0.001} value={draft.low_stock_threshold??settings.low_stock_threshold??0} onChange={v=>set("low_stock_threshold",Number(v))}/><p className="text-xs text-muted-foreground sm:col-span-2">Negative stock is blocked at database level. Weighted-average cost is updated on purchase receipt; manual stock-in does not capture unit cost, so use purchase receiving for costed additions. Depreciation posting does not create an Accounts journal voucher.</p><button disabled={saving} className="h-10 w-fit rounded-md bg-primary px-4 text-sm text-primary-foreground">{saving?"Saving...":"Save settings"}</button></form></Panel>}
  </div>;
}
