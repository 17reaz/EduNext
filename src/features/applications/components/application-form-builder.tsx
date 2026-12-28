import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from "lucide-react";

type FieldType = "text" | "email" | "tel" | "number" | "date" | "textarea" | "select";
type CustomField = { key: string; label: string; type: FieldType; required: boolean; enabled: boolean; options?: string[] };
type Props = { value: Record<string, unknown>; onChange: (value: Record<string, unknown>) => void };
const applicationTypes = [{ key: "student", label: "Student" }, { key: "teacher", label: "Teacher" }, { key: "staff", label: "Staff" }, { key: "alumni", label: "Alumni" }] as const;
const fieldTypes: FieldType[] = ["text", "email", "tel", "number", "date", "textarea", "select"];
const baseKeys: Record<string, string[]> = {
  student: ["full_name","email","phone","date_of_birth","gender","father_name","mother_name","guardian_name","guardian_phone","applied_class_id","previous_school","present_address","message"],
  teacher: ["full_name","email","phone","date_of_birth","gender","position","qualification","experience","present_address","message"],
  staff: ["full_name","email","phone","date_of_birth","gender","position","qualification","experience","present_address","message"],
  alumni: ["full_name","email","phone","passing_year","batch_name","last_class","last_roll","city","present_address","position","public_profile","message"],
};
const slugify = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "custom_field";

export default function ApplicationFormBuilder({ value, onChange }: Props) {
  const [activeType, setActiveType] = useState<string>("student");
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const fields = useMemo(() => Array.isArray(value[activeType]) ? value[activeType] as CustomField[] : [], [value, activeType]);
  const update = (next: CustomField[]) => onChange({ ...value, [activeType]: next });
  const addField = () => {
    const label = "New field";
    let key = slugify(label);
    let index = 2;
    while (baseKeys[activeType].includes(key) || fields.some((field) => field.key === key)) key = `custom_field_${index++}`;
    update([...fields, { key, label, type: "text", required: false, enabled: true }]);
  };
  const patch = (index: number, changes: Partial<CustomField>) => update(fields.map((field, i) => i === index ? { ...field, ...changes } : field));
  const move = (from: number, to: number) => {
    if (to < 0 || to >= fields.length || from === to) return;
    const next = [...fields]; const [item] = next.splice(from, 1); next.splice(to, 0, item); update(next);
  };
  return <section className="space-y-4 rounded-lg border p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Visual form builder</h3><p className="text-xs text-muted-foreground">Choose an application type, add fields and drag to reorder.</p></div><div className="flex rounded-md border p-1">{applicationTypes.map((item) => <button type="button" key={item.key} onClick={() => setActiveType(item.key)} className={`rounded px-3 py-1.5 text-xs font-medium ${activeType===item.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>{item.label}</button>)}</div></div>
    <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
      <div className="space-y-2">
        <div className="rounded-md bg-muted/60 px-3 py-2 text-xs font-medium">Built-in fields are fixed. Add optional custom fields below.</div>
        {fields.length===0 ? <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No custom fields yet.</div> : fields.map((field,index)=><div key={field.key} draggable onDragStart={()=>setDragIndex(index)} onDragOver={(event)=>event.preventDefault()} onDrop={()=>{if(dragIndex!==null)move(dragIndex,index);setDragIndex(null);}} onDragEnd={()=>setDragIndex(null)} className={`rounded-md border bg-card p-3 ${dragIndex===index ? "opacity-50" : ""}`}>
          <div className="flex items-center gap-2"><GripVertical className="size-4 shrink-0 cursor-grab text-muted-foreground" /><input aria-label="Field label" value={field.label} onChange={(e)=>{const candidate=slugify(e.target.value);const key=baseKeys[activeType].includes(candidate)||fields.some((item,i)=>i!==index&&item.key===candidate)?candidate+"_"+(index+1):candidate;patch(index,{label:e.target.value,key});}} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm" /><button type="button" onClick={()=>move(index,index-1)} disabled={index===0} className="rounded p-1.5 hover:bg-muted disabled:opacity-30" aria-label="Move field up"><ArrowUp className="size-4"/></button><button type="button" onClick={()=>move(index,index+1)} disabled={index===fields.length-1} className="rounded p-1.5 hover:bg-muted disabled:opacity-30" aria-label="Move field down"><ArrowDown className="size-4"/></button><button type="button" onClick={()=>update(fields.filter((_,i)=>i!==index))} className="rounded p-1.5 text-destructive hover:bg-destructive/10" aria-label="Remove field"><Trash2 className="size-4"/></button></div>
          <div className="mt-3 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-xs text-muted-foreground">Type<select value={field.type} onChange={(e)=>patch(index,{type:e.target.value as FieldType})} className="h-8 rounded border bg-background px-2 text-xs">{fieldTypes.map((type)=><option key={type} value={type}>{type}</option>)}</select></label><label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={field.required} onChange={(e)=>patch(index,{required:e.target.checked})}/>Required</label><label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={field.enabled} onChange={(e)=>patch(index,{enabled:e.target.checked})}/>Visible</label></div>
          {field.type==="select" && <input value={(field.options??[]).join(", ")} onChange={(e)=>patch(index,{options:e.target.value.split(",").map(x=>x.trim()).filter(Boolean)})} placeholder="Options separated by commas" className="mt-2 h-9 w-full rounded-md border bg-background px-2 text-xs"/>}
        </div>)}
        <button type="button" onClick={addField} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Plus className="size-4"/>Add custom field</button>
      </div>
      <aside className="rounded-lg border bg-muted/20 p-3"><div className="mb-3"><p className="text-sm font-semibold">Live preview</p><p className="text-xs text-muted-foreground">Custom fields shown on the public form.</p></div><div className="space-y-3">{fields.filter(field=>field.enabled).map(field=><label key={field.key} className="block space-y-1 text-xs font-medium">{field.label || field.key}{field.required && " *"}{field.type==="textarea" ? <textarea disabled rows={2} className="w-full rounded border bg-background p-2"/> : field.type==="select" ? <select disabled className="h-9 w-full rounded border bg-background px-2"><option>Select an option</option>{(field.options??[]).map(option=><option key={option}>{option}</option>)}</select> : <input disabled type={field.type} placeholder={field.label} className="h-9 w-full rounded border bg-background px-2"/>}</label>)}{fields.every(field=>!field.enabled) && <p className="text-xs text-muted-foreground">No visible custom fields.</p>}</div></aside>
    </div>
  </section>;
}
