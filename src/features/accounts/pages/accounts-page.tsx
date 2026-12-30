import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, ArrowDownToLine, BookOpen, CheckCircle2, Landmark, Plus, RefreshCw, ShieldCheck, Wallet } from "lucide-react";
import {
  addBankStatementLine, closeFiscalYear, createBankAccount, createFiscalYear, createVoucher,
  initializeAccounting, listAccounts, listBankAccounts, listBankStatementLines, listFiscalYears,
  listJournalEntries, listJournalLines, postVoucher, reconcileBankLine, saveAccount, setAccountActive,
  type AccountType, type BankAccount, type BankStatementLine, type FiscalYear, type JournalEntry,
  type JournalLine, type LedgerAccount, listAccountStudents, listAccountInvoices, listFeeConcessions,
  requestFeeConcession, reviewFeeConcession, createGroupInvoices,
  type AccountStudent, type AccountInvoice, type FeeConcession,
} from "@/features/accounts/api/accounts-api";

const today = () => new Date().toLocaleDateString("en-CA");
const money = (n: number) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 2 }).format(n);
const field = "h-9 w-full rounded-md border bg-background px-3 text-sm outline-none focus:border-primary";
const button = "inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50";
const secondary = "inline-flex h-9 items-center justify-center gap-2 rounded-md border px-3 text-sm hover:bg-muted disabled:opacity-50";
const accountTypes: AccountType[] = ["asset","liability","equity","income","expense"];

export default function AccountsPage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const [accounts,setAccounts]=useState<LedgerAccount[]>([]);
  const [years,setYears]=useState<FiscalYear[]>([]);
  const [entries,setEntries]=useState<JournalEntry[]>([]);
  const [lines,setLines]=useState<JournalLine[]>([]);
  const [bankAccounts,setBankAccounts]=useState<BankAccount[]>([]);
  const [statementLines,setStatementLines]=useState<BankStatementLine[]>([]);
  const [students,setStudents]=useState<AccountStudent[]>([]);
  const [invoices,setInvoices]=useState<AccountInvoice[]>([]);
  const [concessions,setConcessions]=useState<FeeConcession[]>([]);
  const [selectedStudentIds,setSelectedStudentIds]=useState<string[]>([]);
  const [studentOffset,setStudentOffset]=useState(0);
  const [hasMoreStudents,setHasMoreStudents]=useState(false);
  const [loadingMoreStudents,setLoadingMoreStudents]=useState(false);
  const [groupDraft,setGroupDraft]=useState({description:"",amount:"",discount:"0",dueDate:today()});
  const [concessionDraft,setConcessionDraft]=useState({invoiceId:"",amount:"",reason:""});
  const [approvedAmounts,setApprovedAmounts]=useState<Record<string,string>>({});
  const [reviewNotes,setReviewNotes]=useState<Record<string,string>>({});
  const [loading,setLoading]=useState(true); const [saving,setSaving]=useState(false);
  const [error,setError]=useState(""); const [notice,setNotice]=useState(""); const [search,setSearch]=useState("");
  const [accountDraft,setAccountDraft]=useState({code:"",name:"",accountType:"expense" as AccountType,normalBalance:"debit" as "debit"|"credit",description:""});
  const [voucher,setVoucher]=useState({date:today(),type:"journal" as JournalEntry["voucher_type"],reference:"",description:"",lines:[{accountId:"",description:"",debit:"",credit:""},{accountId:"",description:"",debit:"",credit:""}]});
  const [bankDraft,setBankDraft]=useState({accountId:"",name:"",bankName:"",accountNumber:"",branchName:"",openingBalance:"0"});
  const [statementDraft,setStatementDraft]=useState({bankAccountId:"",date:today(),description:"",reference:"",amount:""});
  const [yearDraft,setYearDraft]=useState({name:String(new Date().getFullYear()),startsOn:String(new Date().getFullYear())+"-01-01",endsOn:String(new Date().getFullYear())+"-12-31"});
  const [reconcilePick,setReconcilePick]=useState<Record<string,string>>({});

  const load=useCallback(async()=>{
    if(!schoolId)return; setLoading(true);setError("");
    try{
      const wantsAccounts=["overview","chart-of-accounts","vouchers","bank-cash","reconciliation","reports"].includes(pageSlug);
      let a=wantsAccounts?await listAccounts(schoolId):[];
      if(wantsAccounts&&a.length===0){await initializeAccounting(schoolId);a=await listAccounts(schoolId);}
      const wantsEntries=["overview","vouchers","reports","reconciliation"].includes(pageSlug);
      const wantsLines=["overview","reports","reconciliation"].includes(pageSlug);
      const wantsBanks=["overview","bank-cash","reconciliation"].includes(pageSlug);
      const wantsStatements=["bank-cash","reconciliation"].includes(pageSlug);
      const wantsStudents=["group-invoices","fee-concessions"].includes(pageSlug);
      const wantsConcessions=pageSlug==="fee-concessions";
      const wantsYears=["overview","settings"].includes(pageSlug);
      const [y,e,b,s,studentRows,invoiceRows,concessionRows]=await Promise.all([
        wantsYears?listFiscalYears(schoolId):Promise.resolve([] as FiscalYear[]),
        wantsEntries?listJournalEntries(schoolId):Promise.resolve([] as JournalEntry[]),
        wantsBanks?listBankAccounts(schoolId):Promise.resolve([] as BankAccount[]),
        wantsStatements?listBankStatementLines(schoolId):Promise.resolve([] as BankStatementLine[]),
        wantsStudents?listAccountStudents(schoolId,0,500):Promise.resolve([] as AccountStudent[]),
        wantsConcessions?listAccountInvoices(schoolId):Promise.resolve([] as AccountInvoice[]),
        wantsConcessions?listFeeConcessions(schoolId):Promise.resolve([] as FeeConcession[]),
      ]);
      const l=wantsLines?await listJournalLines(schoolId,e.map(entry=>entry.id)):[];
      setAccounts(a);setYears(y);setEntries(e);setLines(l);setBankAccounts(b);setStatementLines(s);setStudents(studentRows);setStudentOffset(studentRows.length);setHasMoreStudents(studentRows.length===500);setInvoices(invoiceRows);setConcessions(concessionRows);
      setVoucher(v=>({...v,lines:v.lines.map((line,index)=>({...line,accountId:line.accountId||(index===0?a.find(x=>x.code==="1000")?.id:a.find(x=>x.code==="4000")?.id)||""}))}));
      setBankDraft(v=>({...v,accountId:v.accountId||a.find(x=>x.code==="1010")?.id||""}));
      setStatementDraft(v=>({...v,bankAccountId:v.bankAccountId||b[0]?.id||""}));
    }catch(e){setError(e instanceof Error?e.message:"Unable to load accounting workspace.");}
    finally{setLoading(false);}
  },[schoolId,pageSlug]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load synchronizes this workspace with Supabase.
  useEffect(()=>{void load();},[load]);

  const posted=useMemo(()=>entries.filter(e=>e.status==="posted"),[entries]);
  const postedIds=useMemo(()=>new Set(posted.map(e=>e.id)),[posted]);
  const postedLines=useMemo(()=>lines.filter(l=>postedIds.has(l.journal_entry_id)),[lines,postedIds]);
  const balances=useMemo(()=>accounts.map(a=>{
    const related=postedLines.filter(l=>l.account_id===a.id);
    const debit=related.reduce((s,l)=>s+Number(l.debit),0); const credit=related.reduce((s,l)=>s+Number(l.credit),0);
    return {...a,debit,credit,balance:a.normal_balance==="debit"?debit-credit:credit-debit};
  }),[accounts,postedLines]);
  const trialDebit=balances.reduce((s,a)=>s+a.debit,0); const trialCredit=balances.reduce((s,a)=>s+a.credit,0);
  const income=balances.filter(a=>a.account_type==="income").reduce((s,a)=>s+a.balance,0);
  const expense=balances.filter(a=>a.account_type==="expense").reduce((s,a)=>s+a.balance,0);
  const visibleAccounts=accounts.filter(a=>[a.code,a.name,a.account_type].join(" ").toLowerCase().includes(search.toLowerCase()));
  const headings:Record<string,string>={overview:"Accounts overview","chart-of-accounts":"Chart of Accounts",vouchers:"Journal vouchers","bank-cash":"Bank & cash",reconciliation:"Bank reconciliation",reports:"Financial reports",settings:"Accounting settings","fee-concessions":"Fee concessions","group-invoices":"Group invoices"};
  const heading=headings[pageSlug]??"Accounts"; const activeYear=years.find(y=>y.status==="open");
  const voucherDebitTotal=voucher.lines.reduce((sum,line)=>sum+Number(line.debit||0),0);
  const voucherCreditTotal=voucher.lines.reduce((sum,line)=>sum+Number(line.credit||0),0);
  const voucherBalanced=voucher.lines.length>=2&&voucherDebitTotal>0&&Math.round(voucherDebitTotal*100)===Math.round(voucherCreditTotal*100)&&voucher.lines.every(line=>line.accountId&&((Number(line.debit||0)>0)!==(Number(line.credit||0)>0)));

  async function loadMoreStudents(){
    if(!hasMoreStudents||loadingMoreStudents)return;
    setLoadingMoreStudents(true);
    try{
      const next=await listAccountStudents(schoolId,studentOffset,500);
      setStudents(current=>[...current,...next]);
      setStudentOffset(current=>current+next.length);
      setHasMoreStudents(next.length===500);
    }catch(e){setError(e instanceof Error?e.message:"Unable to load more students.");}
    finally{setLoadingMoreStudents(false);}
  }
  async function run(action:()=>Promise<unknown>,message:string):Promise<boolean>{
    setSaving(true);setError("");setNotice("");
    try{await action();setNotice(message);await load();return true;}
    catch(e){setError(e instanceof Error?e.message:"The accounting action could not be completed.");return false;}
    finally{setSaving(false);}
  }
  async function submitAccount(e:FormEvent<HTMLFormElement>){e.preventDefault();const saved=await run(()=>saveAccount({schoolId,...accountDraft}),"Account created.");if(saved)setAccountDraft({code:"",name:"",accountType:"expense",normalBalance:"debit",description:""});}
  async function submitVoucher(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const saved=await run(()=>createVoucher({schoolId,date:voucher.date,type:voucher.type,reference:voucher.reference,description:voucher.description,lines:voucher.lines.map(line=>({accountId:line.accountId,description:line.description,debit:Number(line.debit||0),credit:Number(line.credit||0)}))}),"Balanced draft voucher created. Review and post it when ready.");
    if(saved)setVoucher(v=>({...v,reference:"",description:"",lines:v.lines.map(line=>({...line,debit:"",credit:"",description:""}))}));
  }
  function updateVoucherLine(index:number,patch:Partial<{accountId:string;description:string;debit:string;credit:string}>){
    setVoucher(v=>({...v,lines:v.lines.map((line,i)=>i===index?{...line,...patch}:line)}));
  }
  function addVoucherLine(){setVoucher(v=>({...v,lines:[...v.lines,{accountId:"",description:"",debit:"",credit:""}]}));}
  function removeVoucherLine(index:number){setVoucher(v=>({...v,lines:v.lines.length<=2?v.lines:v.lines.filter((_,i)=>i!==index)}));}
  async function submitBank(e:FormEvent<HTMLFormElement>){e.preventDefault();const saved=await run(()=>createBankAccount({schoolId,...bankDraft,openingBalance:Number(bankDraft.openingBalance)}),"Bank account added.");if(saved)setBankDraft(v=>({...v,name:"",bankName:"",accountNumber:"",branchName:"",openingBalance:"0"}));}
  async function submitStatement(e:FormEvent<HTMLFormElement>){e.preventDefault();const saved=await run(()=>addBankStatementLine({schoolId,...statementDraft,amount:Number(statementDraft.amount)}),"Statement line added.");if(saved)setStatementDraft(v=>({...v,description:"",reference:"",amount:""}));}
  async function submitYear(e:FormEvent<HTMLFormElement>){e.preventDefault();await run(()=>createFiscalYear({schoolId,...yearDraft}),"Fiscal year created.");}
  function exportCsv(){
    const rows=balances.map(a=>[a.code,a.name,a.account_type,a.debit,a.credit,a.balance]);
    const csv=["Code,Account,Type,Debit,Credit,Balance",...rows.map(r=>r.map(v=>JSON.stringify(String(v))).join(","))].join("\n");
    const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download="edunex-trial-balance.csv";link.click();URL.revokeObjectURL(url);
  }

  return <div className="space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs text-muted-foreground">Accounts / Finance</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">{heading}</h1><p className="mt-1 text-sm text-muted-foreground">Double-entry accounting, vouchers and financial controls for this school.</p></div><button className={secondary} type="button" onClick={()=>void load()} disabled={loading||saving}><RefreshCw className="size-4"/>Refresh</button></header>
    {error&&<div role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="size-4 shrink-0"/>{error}</div>}
    {notice&&<div role="status" className="flex gap-2 rounded-md border bg-muted p-3 text-sm"><CheckCircle2 className="size-4"/>{notice}</div>}
    {loading?<div className="rounded-lg border bg-card p-12 text-center text-sm text-muted-foreground">Loading accounting records…</div>:<>
      {pageSlug==="overview"&&<>
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-lg border bg-card p-4"><div className="flex justify-between text-sm text-muted-foreground"><span>Ledger accounts</span><BookOpen className="size-4"/></div><p className="mt-3 text-2xl font-semibold tabular-nums">{accounts.length}</p></article>
          <article className="rounded-lg border bg-card p-4"><div className="flex justify-between text-sm text-muted-foreground"><span>Posted vouchers</span><ShieldCheck className="size-4"/></div><p className="mt-3 text-2xl font-semibold tabular-nums">{posted.length}</p></article>
          <article className="rounded-lg border bg-card p-4"><div className="flex justify-between text-sm text-muted-foreground"><span>Income</span><Wallet className="size-4"/></div><p className="mt-3 text-2xl font-semibold tabular-nums">{money(income)}</p></article>
          <article className="rounded-lg border bg-card p-4"><div className="flex justify-between text-sm text-muted-foreground"><span>Expenses</span><Landmark className="size-4"/></div><p className="mt-3 text-2xl font-semibold tabular-nums">{money(expense)}</p></article>
        </section>
        <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]"><div className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Recent vouchers</h2><div className="mt-3 divide-y">{entries.slice(0,6).map(e=><div key={e.id} className="flex flex-wrap justify-between gap-3 py-3 text-sm"><div><p className="font-medium">{e.entry_number} · {e.description}</p><p className="text-xs text-muted-foreground">{e.entry_date} · {e.voucher_type}</p></div><div className="text-right"><p className="font-semibold tabular-nums">{money(Number(e.total_debit))}</p><p className="text-xs capitalize text-muted-foreground">{e.status}</p></div></div>)}{entries.length===0&&<p className="py-6 text-sm text-muted-foreground">No vouchers yet. Start by creating a journal voucher.</p>}</div></div>
        <div className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Accounting controls</h2><dl className="mt-3 space-y-3 text-sm"><div className="flex justify-between gap-2"><dt className="text-muted-foreground">Active fiscal year</dt><dd className="font-medium">{activeYear?.name??"Not configured"}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted-foreground">Trial balance</dt><dd className="font-medium">{money(trialDebit)} / {money(trialCredit)}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted-foreground">Unposted vouchers</dt><dd className="font-medium">{entries.filter(e=>e.status==="draft").length}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted-foreground">Bank accounts</dt><dd className="font-medium">{bankAccounts.length}</dd></div></dl><p className="mt-4 rounded-md bg-muted/60 p-3 text-xs text-muted-foreground">New student invoices, completed fee payments and expenses are mirrored to the accounting journal automatically.</p></div></section>
      </>}
      {pageSlug==="chart-of-accounts"&&<div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
        <section className="min-w-0 overflow-hidden rounded-lg border bg-card"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h2 className="font-semibold">Account register</h2><p className="text-xs text-muted-foreground">Standard school chart with editable custom accounts.</p></div><input className={field+" max-w-56"} placeholder="Search accounts…" value={search} onChange={e=>setSearch(e.target.value)}/></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="p-3">Code</th><th className="p-3">Account name</th><th className="p-3">Type</th><th className="p-3">Balance side</th><th className="p-3">Status</th><th className="p-3"/></tr></thead><tbody className="divide-y">{visibleAccounts.map(a=><tr key={a.id}><td className="p-3 font-mono">{a.code}</td><td className="p-3 font-medium">{a.name}{a.is_system&&<span className="ml-2 text-[10px] text-muted-foreground">SYSTEM</span>}</td><td className="p-3 capitalize">{a.account_type}</td><td className="p-3 capitalize">{a.normal_balance}</td><td className="p-3 capitalize">{a.is_active?"Active":"Inactive"}</td><td className="p-3 text-right">{!a.is_system&&<button className="rounded border px-2 py-1 text-xs" onClick={()=>void run(()=>setAccountActive(schoolId,a.id,!a.is_active),a.is_active?"Account deactivated.":"Account activated.")}>{a.is_active?"Deactivate":"Activate"}</button>}</td></tr>)}{visibleAccounts.length===0&&<tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No accounts found.</td></tr>}</tbody></table></div></section>
        <section className="min-w-0 rounded-lg border bg-card p-4"><h2 className="font-semibold">Add custom account</h2><form className="mt-4 space-y-3" onSubmit={submitAccount}><label className="block space-y-1 text-xs text-muted-foreground">Account code<input required className={field} value={accountDraft.code} onChange={e=>setAccountDraft(v=>({...v,code:e.target.value}))} placeholder="e.g. 5400"/></label><label className="block space-y-1 text-xs text-muted-foreground">Account name<input required className={field} value={accountDraft.name} onChange={e=>setAccountDraft(v=>({...v,name:e.target.value}))}/></label><label className="block space-y-1 text-xs text-muted-foreground">Account type<select className={field} value={accountDraft.accountType} onChange={e=>setAccountDraft(v=>({...v,accountType:e.target.value as AccountType,normalBalance:["asset","expense"].includes(e.target.value)?"debit":"credit"}))}>{accountTypes.map(t=><option key={t} value={t}>{t}</option>)}</select></label><label className="block space-y-1 text-xs text-muted-foreground">Normal balance<select className={field} value={accountDraft.normalBalance} onChange={e=>setAccountDraft(v=>({...v,normalBalance:e.target.value as "debit"|"credit"}))}><option value="debit">Debit</option><option value="credit">Credit</option></select></label><label className="block space-y-1 text-xs text-muted-foreground">Description<input className={field} value={accountDraft.description} onChange={e=>setAccountDraft(v=>({...v,description:e.target.value}))}/></label><button className={button} disabled={saving}><Plus className="size-4"/>Create account</button></form></section>
      </div>}
      {pageSlug==="vouchers"&&<>
        <section className="rounded-lg border bg-card p-4">
          <h2 className="font-semibold">Create journal voucher</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add two or more debit/credit lines. The voucher can only be posted when total debit equals total credit.</p>
          <form onSubmit={submitVoucher} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="space-y-1 text-xs text-muted-foreground">Voucher date<input required type="date" className={field} value={voucher.date} onChange={e=>setVoucher(v=>({...v,date:e.target.value}))}/></label>
              <label className="space-y-1 text-xs text-muted-foreground">Voucher type<select className={field} value={voucher.type} onChange={e=>setVoucher(v=>({...v,type:e.target.value as JournalEntry["voucher_type"]}))}>{["journal","receipt","payment","contra"].map(x=><option key={x} value={x}>{x}</option>)}</select></label>
              <label className="space-y-1 text-xs text-muted-foreground">Reference<input className={field} value={voucher.reference} onChange={e=>setVoucher(v=>({...v,reference:e.target.value}))}/></label>
              <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2 xl:col-span-4">Description<input required className={field} value={voucher.description} onChange={e=>setVoucher(v=>({...v,description:e.target.value}))}/></label>
            </div>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[850px] text-sm">
                <thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="p-2.5">Account</th><th className="p-2.5">Line description</th><th className="p-2.5 text-right">Debit (BDT)</th><th className="p-2.5 text-right">Credit (BDT)</th><th className="p-2.5"/></tr></thead>
                <tbody className="divide-y">{voucher.lines.map((line,index)=><tr key={index}>
                  <td className="p-2"><select required className={field+" min-w-52"} value={line.accountId} onChange={e=>updateVoucherLine(index,{accountId:e.target.value})}><option value="">Select account</option>{accounts.filter(a=>a.is_active).map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></td>
                  <td className="p-2"><input className={field+" min-w-44"} value={line.description} onChange={e=>updateVoucherLine(index,{description:e.target.value})} placeholder="Optional line note"/></td>
                  <td className="p-2"><input aria-label={"Debit line "+(index+1)} type="number" min="0" step="0.01" className={field+" min-w-32 text-right"} value={line.debit} onChange={e=>updateVoucherLine(index,{debit:e.target.value,credit:e.target.value?"0":line.credit})}/></td>
                  <td className="p-2"><input aria-label={"Credit line "+(index+1)} type="number" min="0" step="0.01" className={field+" min-w-32 text-right"} value={line.credit} onChange={e=>updateVoucherLine(index,{credit:e.target.value,debit:e.target.value?"0":line.debit})}/></td>
                  <td className="p-2"><button type="button" className={secondary} disabled={voucher.lines.length<=2} onClick={()=>removeVoucherLine(index)}>Remove</button></td>
                </tr>)}</tbody>
                <tfoot className="bg-muted/40 font-semibold"><tr><td colSpan={2} className="p-3 text-right">Totals</td><td className="p-3 text-right tabular-nums">{money(voucherDebitTotal)}</td><td className="p-3 text-right tabular-nums">{money(voucherCreditTotal)}</td><td/></tr></tfoot>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" className={secondary} onClick={addVoucherLine}><Plus className="size-4"/>Add journal line</button>
              <div className="flex items-center gap-3"><span className={"text-xs font-medium "+(voucherBalanced?"text-emerald-700":"text-muted-foreground")}>{voucherBalanced?"Balanced":"Difference: "+money(voucherDebitTotal-voucherCreditTotal)}</span><button className={button} disabled={saving||!voucherBalanced}><Plus className="size-4"/>Save draft voucher</button></div>
            </div>
          </form>
        </section>
        <section className="overflow-hidden rounded-lg border bg-card"><div className="border-b p-4"><h2 className="font-semibold">Voucher register</h2></div><div className="divide-y">{entries.map(e=><article key={e.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-medium">{e.entry_number} · {e.description}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{e.entry_date} · {e.voucher_type} · {e.reference||"No reference"} · {e.status}</p></div><div className="flex items-center gap-3"><p className="font-semibold tabular-nums">{money(Number(e.total_debit))}</p>{e.status==="draft"&&<button className={button} disabled={saving} onClick={()=>void run(()=>postVoucher(schoolId,e.id),"Voucher posted and locked.")}>Post voucher</button>}</div></article>)}{entries.length===0&&<p className="p-8 text-center text-sm text-muted-foreground">No vouchers have been created yet.</p>}</div></section>
      </>}
      {pageSlug==="bank-cash"&&<>
        <div className="grid gap-4 xl:grid-cols-2"><section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Add bank / cash account</h2><form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={submitBank}>
          <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Linked ledger account<select className={field} required value={bankDraft.accountId} onChange={e=>setBankDraft(v=>({...v,accountId:e.target.value}))}><option value="">Select bank ledger account</option>{accounts.filter(a=>a.account_type==="asset").map(a=><option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></label>
          <label className="space-y-1 text-xs text-muted-foreground">Display name<input required className={field} value={bankDraft.name} onChange={e=>setBankDraft(v=>({...v,name:e.target.value}))} placeholder="School operating account"/></label>
          <label className="space-y-1 text-xs text-muted-foreground">Bank name<input className={field} value={bankDraft.bankName} onChange={e=>setBankDraft(v=>({...v,bankName:e.target.value}))}/></label>
          <label className="space-y-1 text-xs text-muted-foreground">Account number<input className={field} value={bankDraft.accountNumber} onChange={e=>setBankDraft(v=>({...v,accountNumber:e.target.value}))}/></label>
          <label className="space-y-1 text-xs text-muted-foreground">Branch<input className={field} value={bankDraft.branchName} onChange={e=>setBankDraft(v=>({...v,branchName:e.target.value}))}/></label>
          <label className="space-y-1 text-xs text-muted-foreground">Opening balance<input type="number" step="0.01" className={field} value={bankDraft.openingBalance} onChange={e=>setBankDraft(v=>({...v,openingBalance:e.target.value}))}/></label><div className="flex items-end"><button className={button} disabled={saving}>Add account</button></div>
        </form></section><section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Bank accounts</h2><div className="mt-3 divide-y">{bankAccounts.map(b=><div key={b.id} className="py-3"><p className="font-medium">{b.name}</p><p className="text-xs text-muted-foreground">{b.bank_name||"Cash / bank"} · {b.account_number_masked||"Account number not stored"} · {accounts.find(a=>a.id===b.account_id)?.name||"Ledger account"}</p></div>)}{bankAccounts.length===0&&<p className="py-5 text-sm text-muted-foreground">No bank accounts configured.</p>}</div></section></div>
        <section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Add bank statement line</h2><p className="mt-1 text-sm text-muted-foreground">Enter a statement transaction to match it against a posted journal line.</p><form onSubmit={submitStatement} className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-5"><select required className={field} value={statementDraft.bankAccountId} onChange={e=>setStatementDraft(v=>({...v,bankAccountId:e.target.value}))}><option value="">Bank account</option>{bankAccounts.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select><input required type="date" className={field} value={statementDraft.date} onChange={e=>setStatementDraft(v=>({...v,date:e.target.value}))}/><input required className={field} placeholder="Description" value={statementDraft.description} onChange={e=>setStatementDraft(v=>({...v,description:e.target.value}))}/><input className={field} placeholder="Reference" value={statementDraft.reference} onChange={e=>setStatementDraft(v=>({...v,reference:e.target.value}))}/><input required type="number" step="0.01" className={field} placeholder="Amount (+/-)" value={statementDraft.amount} onChange={e=>setStatementDraft(v=>({...v,amount:e.target.value}))}/><div className="sm:col-span-2 xl:col-span-5"><button className={button} disabled={saving}>Add statement line</button></div></form></section>
      </>}
      {pageSlug==="reconciliation"&&<section className="rounded-lg border bg-card"><div className="border-b p-4"><h2 className="font-semibold">Bank reconciliation</h2><p className="mt-1 text-sm text-muted-foreground">Match statement amounts to posted journal lines. Unmatched items remain open.</p></div><div className="divide-y">{statementLines.map(s=>{const bank=bankAccounts.find(b=>b.id===s.bank_account_id);const bankLedgerId=bankAccounts.find(b=>b.id===s.bank_account_id)?.account_id;const candidates=postedLines.filter(l=>l.account_id===bankLedgerId&&Number(l.debit)-Number(l.credit)===Number(s.amount));return <div key={s.id} className="grid gap-3 p-4 md:grid-cols-[1fr_1fr_auto] md:items-center"><div><p className="font-medium">{s.description}</p><p className="text-xs text-muted-foreground">{bank?.name||"Bank"} · {s.transaction_date} · {s.reference||"No reference"}</p><p className="mt-1 text-sm font-semibold tabular-nums">{money(Number(s.amount))}</p></div>{s.matched_at?<p className="text-sm text-emerald-700">Reconciled</p>:<select className={field} value={reconcilePick[s.id]||""} onChange={e=>setReconcilePick(v=>({...v,[s.id]:e.target.value}))}><option value="">Choose matching journal line</option>{candidates.map(l=><option key={l.id} value={l.id}>{entries.find(e=>e.id===l.journal_entry_id)?.entry_number||"Voucher"} · {accounts.find(a=>a.id===l.account_id)?.name||"Account"} · {money(Math.abs(Number(l.debit)-Number(l.credit)))}</option>)}</select>}{!s.matched_at&&<button className={button} disabled={saving||!reconcilePick[s.id]} onClick={()=>void run(()=>reconcileBankLine(schoolId,s.id,reconcilePick[s.id]),"Statement line reconciled.")}>Match</button>}</div>})}{statementLines.length===0&&<p className="p-8 text-center text-sm text-muted-foreground">No statement lines yet. Add statement transactions under Bank & Cash.</p>}</div></section>}
      {pageSlug==="reports"&&<>
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">Trial balance</h2><p className="text-sm text-muted-foreground">Posted journal entries only · all amounts in BDT.</p></div><button className={secondary} onClick={exportCsv}><ArrowDownToLine className="size-4"/>Export CSV</button></div>
        <section className="overflow-x-auto rounded-lg border bg-card"><table className="w-full min-w-[650px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="p-3">Code</th><th className="p-3">Account</th><th className="p-3">Type</th><th className="p-3 text-right">Debit</th><th className="p-3 text-right">Credit</th><th className="p-3 text-right">Balance</th></tr></thead><tbody className="divide-y">{balances.map(a=><tr key={a.id}><td className="p-3 font-mono">{a.code}</td><td className="p-3 font-medium">{a.name}</td><td className="p-3 capitalize">{a.account_type}</td><td className="p-3 text-right tabular-nums">{money(a.debit)}</td><td className="p-3 text-right tabular-nums">{money(a.credit)}</td><td className="p-3 text-right font-medium tabular-nums">{money(a.balance)}</td></tr>)}</tbody><tfoot className="bg-muted/50 font-semibold"><tr><td colSpan={3} className="p-3">Total</td><td className="p-3 text-right">{money(trialDebit)}</td><td className="p-3 text-right">{money(trialCredit)}</td><td className="p-3 text-right">{money(trialDebit-trialCredit)}</td></tr></tfoot></table></section>
        <div className="grid gap-3 sm:grid-cols-2"><article className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">Income</p><p className="mt-2 text-2xl font-semibold">{money(income)}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">Expenditure</p><p className="mt-2 text-2xl font-semibold">{money(expense)}</p></article></div>
      </>}
      {pageSlug==="settings"&&<div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Fiscal year setup</h2><p className="mt-1 text-sm text-muted-foreground">Create the school's financial reporting period.</p><form className="mt-4 space-y-3" onSubmit={submitYear}><label className="block space-y-1 text-xs text-muted-foreground">Fiscal year name<input required className={field} value={yearDraft.name} onChange={e=>setYearDraft(v=>({...v,name:e.target.value}))}/></label><div className="grid grid-cols-2 gap-3"><label className="space-y-1 text-xs text-muted-foreground">Start date<input required type="date" className={field} value={yearDraft.startsOn} onChange={e=>setYearDraft(v=>({...v,startsOn:e.target.value}))}/></label><label className="space-y-1 text-xs text-muted-foreground">End date<input required type="date" className={field} value={yearDraft.endsOn} onChange={e=>setYearDraft(v=>({...v,endsOn:e.target.value}))}/></label></div><button className={button} disabled={saving}>Create fiscal year</button></form></section>
        <section className="rounded-lg border bg-card p-4"><h2 className="font-semibold">Fiscal years</h2><div className="mt-3 divide-y">{years.map(y=><div key={y.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="font-medium">{y.name}</p><p className="text-xs text-muted-foreground">{y.starts_on} – {y.ends_on} · {y.status}</p></div>{y.status==="open"&&<button className={secondary} onClick={()=>void run(()=>closeFiscalYear(schoolId,y.id),"Fiscal year closed.")}>Close year</button>}</div>)}</div></section>
        <section className="rounded-lg border bg-card p-4 xl:col-span-2"><h2 className="font-semibold">Accounting foundation</h2><p className="mt-1 text-sm text-muted-foreground">A standard 16-account school chart is provisioned automatically. Posted journal entries and lines are immutable; create a correcting voucher instead of editing posted records.</p></section>
      </div>}
      {pageSlug==="group-invoices"&&<>
        <section className="rounded-lg border bg-card p-4">
          <div><h2 className="font-semibold">Issue invoices to a group</h2><p className="mt-1 text-sm text-muted-foreground">Create one invoice per selected student. The whole batch is committed together and each invoice is journal-posted automatically.</p></div>
          <form className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" onSubmit={async e=>{e.preventDefault();const saved=await run(()=>createGroupInvoices({schoolId,studentIds:selectedStudentIds,...groupDraft,amount:Number(groupDraft.amount),discount:Number(groupDraft.discount)}),"Group invoices created and posted to the ledger.");if(saved)setSelectedStudentIds([]);}}>
            <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Invoice description<input required className={field} value={groupDraft.description} onChange={e=>setGroupDraft(v=>({...v,description:e.target.value}))} placeholder="Monthly tuition fee"/></label>
            <label className="space-y-1 text-xs text-muted-foreground">Amount per student<input required type="number" min="0.01" step="0.01" className={field} value={groupDraft.amount} onChange={e=>setGroupDraft(v=>({...v,amount:e.target.value}))}/></label>
            <label className="space-y-1 text-xs text-muted-foreground">Discount per student<input type="number" min="0" step="0.01" className={field} value={groupDraft.discount} onChange={e=>setGroupDraft(v=>({...v,discount:e.target.value}))}/></label>
            <label className="space-y-1 text-xs text-muted-foreground">Due date<input type="date" className={field} value={groupDraft.dueDate} onChange={e=>setGroupDraft(v=>({...v,dueDate:e.target.value}))}/></label>
            <div className="flex items-end"><button className={button} disabled={saving||selectedStudentIds.length===0}><Plus className="size-4"/>Create {selectedStudentIds.length} invoice(s)</button></div>
          </form>
        </section>
        <section className="overflow-hidden rounded-lg border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h2 className="font-semibold">Select students</h2><p className="text-xs text-muted-foreground">{selectedStudentIds.length} selected · maximum 500 per batch</p></div><div className="flex gap-2"><button type="button" className={secondary} onClick={()=>setSelectedStudentIds(students.map(s=>s.id).slice(0,500))}>Select first 500</button><button type="button" className={secondary} onClick={()=>setSelectedStudentIds([])}>Clear</button></div></div>
          <div className="max-h-[520px] overflow-auto divide-y">{students.map(s=><label key={s.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-muted/40"><input type="checkbox" checked={selectedStudentIds.includes(s.id)} onChange={e=>setSelectedStudentIds(current=>e.target.checked?(current.length<500?[...current,s.id]:current):current.filter(id=>id!==s.id))}/><span className="min-w-0 flex-1"><span className="block font-medium">{[s.first_name,s.last_name].filter(Boolean).join(" ")}</span><span className="text-xs text-muted-foreground">{s.student_code} · {s.status}</span></span></label>)}{students.length===0&&<p className="p-8 text-center text-sm text-muted-foreground">No student records are available.</p>}</div>
          {hasMoreStudents&&<div className="flex justify-center border-t p-3"><button type="button" className={secondary} disabled={loadingMoreStudents} onClick={()=>void loadMoreStudents()}>{loadingMoreStudents?"Loading...":"Load more students"}</button></div>}
        </section>
      </>}
      {pageSlug==="fee-concessions"&&<>
        <section className="rounded-lg border bg-card p-4"><div><h2 className="font-semibold">Request a fee concession</h2><p className="mt-1 text-sm text-muted-foreground">Concessions require approval. Approval reduces the invoice balance and posts an adjusting journal voucher.</p></div>
          <form className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" onSubmit={async e=>{e.preventDefault();const inv=invoices.find(x=>x.id===concessionDraft.invoiceId);if(!inv)return;const saved=await run(()=>requestFeeConcession({schoolId,invoiceId:inv.id,studentId:inv.student_id,amount:Number(concessionDraft.amount),reason:concessionDraft.reason}),"Fee concession submitted for review.");if(saved)setConcessionDraft({invoiceId:"",amount:"",reason:""});}}>
            <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2">Invoice<select required className={field} value={concessionDraft.invoiceId} onChange={e=>{const inv=invoices.find(x=>x.id===e.target.value);setConcessionDraft(v=>({...v,invoiceId:e.target.value,amount:inv?String(Math.max(0,Number(inv.total_amount))):v.amount}));}}><option value="">Select unpaid invoice</option>{invoices.filter(i=>i.status!=="paid").map(i=><option key={i.id} value={i.id}>{i.invoice_number} · {students.find(s=>s.id===i.student_id)?.first_name||"Student"} · Due {money(Number(i.total_amount))}</option>)}</select></label>
            <label className="space-y-1 text-xs text-muted-foreground">Requested amount<input required type="number" min="0.01" step="0.01" className={field} value={concessionDraft.amount} onChange={e=>setConcessionDraft(v=>({...v,amount:e.target.value}))}/></label>
            <label className="space-y-1 text-xs text-muted-foreground sm:col-span-2 xl:col-span-4">Reason<textarea required minLength={5} className={field+" min-h-20 py-2"} value={concessionDraft.reason} onChange={e=>setConcessionDraft(v=>({...v,reason:e.target.value}))} placeholder="Explain the reason for this concession."/></label>
            <div><button className={button} disabled={saving}><Plus className="size-4"/>Submit request</button></div>
          </form>
        </section>
        <section className="overflow-hidden rounded-lg border bg-card"><div className="border-b p-4"><h2 className="font-semibold">Concession approval register</h2></div><div className="divide-y">{concessions.map(r=><article key={r.id} className="space-y-3 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-medium">{invoices.find(i=>i.id===r.invoice_id)?.invoice_number||"Invoice"} · {students.find(s=>s.id===r.student_id)?.first_name||"Student"}</p><p className="mt-1 text-xs text-muted-foreground">{r.reason}</p><p className="mt-1 text-xs text-muted-foreground">Requested {money(Number(r.requested_amount))}{r.approved_amount!==null?" · Approved "+money(Number(r.approved_amount)):""}</p></div><span className="rounded-full border px-2.5 py-1 text-xs capitalize">{r.status}</span></div>{r.status==="pending"&&<div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]"><input aria-label="Approved concession amount" type="number" min="0.01" max={r.requested_amount} step="0.01" className={field} value={approvedAmounts[r.id]??String(r.requested_amount)} onChange={e=>setApprovedAmounts(v=>({...v,[r.id]:e.target.value}))}/><input aria-label="Review note" className={field} placeholder="Review note" value={reviewNotes[r.id]||""} onChange={e=>setReviewNotes(v=>({...v,[r.id]:e.target.value}))}/><button className={button} disabled={saving} onClick={()=>void run(()=>reviewFeeConcession({schoolId,concessionId:r.id,decision:"approved",approvedAmount:Number(approvedAmounts[r.id]??r.requested_amount),note:reviewNotes[r.id]||""}),"Concession approved and invoice ledger adjusted.")}>Approve</button><button className={secondary} disabled={saving||!(reviewNotes[r.id]||"").trim()} onClick={()=>void run(()=>reviewFeeConcession({schoolId,concessionId:r.id,decision:"rejected",approvedAmount:0,note:reviewNotes[r.id]||""}),"Concession rejected.")}>Reject</button></div>}{r.review_note&&<p className="text-xs text-muted-foreground">Review note: {r.review_note}</p>}</article>)}{concessions.length===0&&<p className="p-8 text-center text-sm text-muted-foreground">No concession requests yet.</p>}</div></section>
      </>}
    </>}
  </div>;
}