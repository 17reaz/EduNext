import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Clock3, CreditCard, MessageSquare, RefreshCw, Send } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useSchoolPermissions } from "@/hooks/use-school-permissions";
import { supabase } from "@/lib/supabase/client";

type Row = { id: string; created_at: string; status: string; requested_credits?: number; amount_bdt?: number; payment_method?: string; recipient?: string; message?: string; sms_units?: number; provider_response?: string | null };
type QueryResult<T> = { data: T | null; error: { message: string } | null };
const field = "h-10 w-full rounded-md border bg-background px-3 text-sm";
const date = (s: string) => new Date(s).toLocaleString("en-BD", { dateStyle: "medium", timeStyle: "short" });
const money = (n: number) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT" }).format(n);
type DbError = { message: string };
type QueryResult<T> = { data: T | null; error: DbError | null };
type SelectQuery<T> = {
  eq: (column: string, value: string) => SelectQuery<T>;
  order: (column: string, options: { ascending: boolean }) => SelectQuery<T>;
  limit: (count: number) => Promise<QueryResult<T[]>>;
  range: (from: number, to: number) => Promise<QueryResult<T[]>>;
  maybeSingle: () => Promise<QueryResult<T>>;
};
type DbTable = {
  select: <T = unknown>(columns: string) => SelectQuery<T>;
  insert: (values: Record<string, unknown>) => Promise<{ error: DbError | null }>;
};
type DbClient = { from: (table: string) => DbTable };
const db = supabase as unknown as DbClient;

export default function SmsPage({ schoolId }: { schoolId: string }) {
  const { user } = useAuth();
  const access = useSchoolPermissions(schoolId);
  const canSend = access.can("communications.sms.send" as never);
  const canReports = access.can("communications.delivery_logs.view" as never);
  const canRecharge = access.can("communications.manage.manage" as never);
  const [tab,setTab]=useState<"send"|"reports"|"recharge">("send");
  const [phone,setPhone]=useState(""); const [message,setMessage]=useState("");
  const [credits,setCredits]=useState(0); const [logs,setLogs]=useState<Row[]>([]); const [requests,setRequests]=useState<Row[]>([]);
  const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false);
  const [historyPage,setHistoryPage]=useState(0); const [historyHasMore,setHistoryHasMore]=useState(false);
  const [method,setMethod]=useState("bkash"); const [units,setUnits]=useState("100"); const [amount,setAmount]=useState("");
  const [trx,setTrx]=useState(""); const [payer,setPayer]=useState(""); const [note,setNote]=useState("");
  const [feedback,setFeedback]=useState<{error:boolean;text:string}|null>(null);
  const load=useCallback(async(page=historyPage)=>{
    if(!schoolId || access.loading)return; setLoading(true);
    try {
      const emptyWallet: QueryResult<{credit_balance:number}> = {data:null,error:null};
      const emptyRows: QueryResult<Row[]> = {data:[],error:null};
      const [w,l,r]=await Promise.all([
        canSend || canRecharge ? db.from("sms_wallets").select<{credit_balance:number}>("credit_balance").eq("school_id",schoolId).maybeSingle() : Promise.resolve(emptyWallet),
        canReports ? db.from("sms_delivery_logs").select<Row>("id,created_at,status,recipient,message,sms_units,provider_response").eq("school_id",schoolId).order("created_at",{ascending:false}).range(page*25,page*25+25) : Promise.resolve(emptyRows),
        canRecharge ? db.from("sms_recharge_requests").select<Row>("id,created_at,status,requested_credits,amount_bdt,payment_method").eq("school_id",schoolId).order("created_at",{ascending:false}).range(page*25,page*25+25) : Promise.resolve(emptyRows)
      ]);
      if(w.error)throw w.error;if(l.error)throw l.error;if(r.error)throw r.error;
      const logRows=l.data??[],requestRows=r.data??[];
      setCredits(Number(w.data?.credit_balance??0));setLogs(logRows.slice(0,25));setRequests(requestRows.slice(0,25));
      setHistoryHasMore(logRows.length>25||requestRows.length>25);
    } catch(e){setFeedback({error:true,text:e instanceof Error?e.message:"Unable to load SMS wallet."});}
    finally{setLoading(false);}
  },[schoolId,historyPage,access.loading,canSend,canReports,canRecharge]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes remote wallet data.
  useEffect(()=>{void load();},[load]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- select the first tab the current role can access.
  useEffect(()=>{if(access.loading)return;if((tab==="send"&&!canSend)||(tab==="reports"&&!canReports)||(tab==="recharge"&&!canRecharge))setTab(canSend?"send":canReports?"reports":"recharge");},[access.loading,tab,canSend,canReports,canRecharge]);
  async function send(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setFeedback(null);if(!canSend){setFeedback({error:true,text:"You do not have permission to send SMS."});return;}const to=phone.replace(/[ -]/g,"");
    if(!/^01[3-9][0-9]{8}$/.test(to)){setFeedback({error:true,text:"Enter a valid Bangladesh mobile number."});return;}
    setBusy(true);
    try{const {data,error}=await supabase.functions.invoke("send-sms",{body:{school_id:schoolId,to,msg:message.trim()}});
      if(error)throw error;if(!data?.success)throw new Error(data?.error??"SMS could not be sent.");
      setFeedback({error:false,text:data.message??"Accepted by SMS gateway. Delivery is not confirmed yet."});setMessage("");await load();
    }catch(e){setFeedback({error:true,text:e instanceof Error?e.message:"Unable to send SMS."});await load();}
    finally{setBusy(false);}
  }
  async function recharge(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!canRecharge){setFeedback({error:true,text:"You do not have permission to request a wallet recharge."});return;}setBusy(true);setFeedback(null);
    try{if(!user)throw new Error("Please sign in again.");
      const {error}=await db.from("sms_recharge_requests").insert({school_id:schoolId,requested_credits:Number(units),amount_bdt:Number(amount),payment_method:method,transaction_id:trx.trim(),payer_number:payer.trim()||null,note:note.trim()||null,created_by:user.id});
      if(error)throw error;setFeedback({error:false,text:"Recharge request submitted. Credits will be added after EduNex Super Admin verifies the payment."});
      setTrx("");setPayer("");setNote("");setAmount("");setTab(canReports?"reports":"recharge");await load();
    }catch(e){setFeedback({error:true,text:e instanceof Error?e.message:"Unable to submit recharge request."});}
    finally{setBusy(false);}
  }
  if(access.loading)return <p className="p-8 text-sm text-muted-foreground">Checking SMS permissions...</p>;
  if(!canSend&&!canReports&&!canRecharge)return <div className="rounded-lg border p-8 text-center"><ShieldCheck className="mx-auto size-8"/><h2 className="mt-3 font-semibold">Access restricted</h2><p className="mt-1 text-sm text-muted-foreground">Your school roles do not grant access to the SMS center.</p></div>;
  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><MessageSquare className="size-5"/></span><div><h1 className="text-xl font-semibold">SMS Center</h1><p className="text-sm text-muted-foreground">Send SMS, monitor gateway reports and recharge credits.</p></div></div><button className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm" onClick={()=>void load()} disabled={loading}><RefreshCw className="size-4"/>Refresh</button></header>
    <section className="grid gap-3 sm:grid-cols-3">{(canSend||canRecharge)&&<article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Available credits</p><p className="mt-2 text-2xl font-semibold tabular-nums">{credits.toLocaleString()}</p></article>}{canReports&&<article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">SMS records on page</p><p className="mt-2 text-2xl font-semibold">{logs.length}</p></article>}{canRecharge&&<article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Recharge requests</p><p className="mt-2 text-2xl font-semibold">{requests.length}</p></article>}</section>
    <nav className="flex flex-wrap gap-2 border-b pb-2">{([{id:"send",label:"Send SMS",icon:Send,visible:canSend},{id:"reports",label:"Delivery report",icon:Clock3,visible:canReports},{id:"recharge",label:"Recharge",icon:CreditCard,visible:canRecharge}] as const).filter(x=>x.visible).map(x=><button key={x.id} onClick={()=>setTab(x.id)} className={tab===x.id?"inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground":"inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted"}><x.icon className="size-4"/>{x.label}</button>)}</nav>
    {feedback&&<p role={feedback.error?"alert":"status"} className={feedback.error?"flex gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive":"flex gap-2 rounded-md border border-emerald-600/30 bg-emerald-600/5 p-3 text-sm text-emerald-700"}>{feedback.error?<AlertCircle className="size-4"/>:<CheckCircle2 className="size-4"/>}{feedback.text}</p>}
    {loading?<div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">Loading SMS wallet...</div>:tab==="send"&&canSend?<section className="rounded-lg border bg-card p-5"><form onSubmit={send} className="space-y-4"><label className="block space-y-1 text-sm">Mobile number<input className={field} value={phone} onChange={e=>setPhone(e.target.value)} placeholder="017XXXXXXXX" required/></label><label className="block space-y-1 text-sm">Message<textarea className="w-full rounded-md border bg-background p-3 text-sm" rows={6} maxLength={1000} value={message} onChange={e=>setMessage(e.target.value)} required placeholder="Type your SMS..."/></label><p className="text-xs text-muted-foreground">Long and Unicode messages may use multiple credits. Credits are deducted when the gateway accepts the request.</p><button disabled={busy||credits<1} className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"><Send className="size-4"/>{busy?"Sending...":"Send SMS"}</button></form></section>
    :tab==="reports"&&canReports?<section className="space-y-5 rounded-lg border bg-card p-5"><div><h2 className="font-semibold">SMS send report</h2><p className="text-sm text-muted-foreground">Gateway acceptance does not confirm handset delivery. Delivered status requires provider delivery-report integration.</p></div><div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[650px] text-sm"><thead className="bg-muted/50 text-left text-xs"><tr><th className="p-3">Date</th><th className="p-3">Recipient</th><th className="p-3">Message</th><th className="p-3">Credits</th><th className="p-3">Status</th></tr></thead><tbody className="divide-y">{logs.map(x=><tr key={x.id}><td className="p-3 whitespace-nowrap">{date(x.created_at)}</td><td className="p-3">{x.recipient}</td><td className="max-w-64 p-3"><p className="truncate">{x.message}</p><p className="text-xs text-muted-foreground">{x.provider_response}</p></td><td className="p-3">{x.sms_units}</td><td className="p-3">{x.status==="accepted"?"Accepted by gateway":x.status==="review"?"Pending admin review":x.status==="processing"?"Processing":x.status==="failed"?"Failed":x.status}</td></tr>)}{!logs.length&&<tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No SMS send records.</td></tr>}</tbody></table></div>{canRecharge&&<div><h3 className="font-semibold">Recharge history</h3><div className="mt-2 overflow-x-auto rounded-md border"><table className="w-full text-sm"><thead className="bg-muted/50 text-left text-xs"><tr><th className="p-3">Date</th><th className="p-3">Credits</th><th className="p-3">Amount</th><th className="p-3">Method</th><th className="p-3">Status</th></tr></thead><tbody className="divide-y">{requests.map(x=><tr key={x.id}><td className="p-3">{date(x.created_at)}</td><td className="p-3">{x.requested_credits}</td><td className="p-3">{money(Number(x.amount_bdt))}</td><td className="p-3 capitalize">{x.payment_method}</td><td className="p-3 capitalize">{x.status}</td></tr>)}{!requests.length&&<tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No recharge requests yet.</td></tr>}</tbody></table></div><div className="mt-3 flex items-center justify-end gap-2"><span className="text-xs text-muted-foreground">Page {historyPage+1}</span><button type="button" disabled={historyPage===0||loading} onClick={()=>setHistoryPage(page=>page-1)} className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50">Previous</button><button type="button" disabled={!historyHasMore||loading} onClick={()=>setHistoryPage(page=>page+1)} className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50">Next</button></div></div>}</section>
    :canRecharge?<section className="grid gap-4 lg:grid-cols-2"><div className="rounded-lg border bg-card p-5"><h2 className="font-semibold">Manual recharge</h2><p className="mt-1 text-sm text-muted-foreground">Pay to an official EduNex bKash, Nagad or bank account, then submit the transaction ID.</p><p className="mt-3 rounded-md bg-muted p-3 text-xs text-muted-foreground">Confirm the official receiving account with EduNex administration before making payment. Never pay an unverified account.</p><form onSubmit={recharge} className="mt-4 space-y-3"><label className="block space-y-1 text-xs">Payment method<select className={field} value={method} onChange={e=>setMethod(e.target.value)}><option value="bkash">bKash</option><option value="nagad">Nagad</option><option value="bank">Bank transfer</option></select></label><div className="grid grid-cols-2 gap-3"><label className="block space-y-1 text-xs">SMS credits<input className={field} type="number" min="1" max="100000" value={units} onChange={e=>setUnits(e.target.value)} required/></label><label className="block space-y-1 text-xs">Amount (BDT)<input className={field} type="number" min="1" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)} required/></label></div><label className="block space-y-1 text-xs">Transaction ID<input className={field} value={trx} onChange={e=>setTrx(e.target.value)} required minLength={4} maxLength={100}/></label><label className="block space-y-1 text-xs">Payer number / bank account (optional)<input className={field} value={payer} onChange={e=>setPayer(e.target.value)}/></label><label className="block space-y-1 text-xs">Note (optional)<textarea className="w-full rounded-md border bg-background p-3 text-sm" rows={2} value={note} onChange={e=>setNote(e.target.value)}/></label><button disabled={busy||Number(units)<1||Number(amount)<=0} className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">{busy?"Submitting...":"Submit recharge request"}</button></form></div><div className="rounded-lg border bg-card p-5"><h2 className="font-semibold">Approval process</h2><ol className="mt-3 list-decimal space-y-3 pl-5 text-sm text-muted-foreground"><li>Make payment using EduNex's verified account details.</li><li>Submit the exact transaction ID, amount and requested credits.</li><li>EduNex Super Admin verifies the payment and approves or rejects the request.</li><li>Credits are added only after approval.</li></ol></div></section>:<div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">Select an available SMS function.</div>}
  </div>;
}