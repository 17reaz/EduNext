import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Clock3, CreditCard, RefreshCw, ShieldCheck } from "lucide-react";
import {
  getSchoolEntitlements, getSchoolUsage, listActiveBillingPlans, listSchoolBillingTransactions,
  requestSubscriptionRenewal, type BillingPlan, type BillingTransaction, type SchoolEntitlements, type SchoolUsage,
} from "@/features/billing/api/billing-api";

const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const money = (amount: number) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(amount);
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleDateString("en-BD", { day: "numeric", month: "short", year: "numeric" }) : "No expiry";
const limitLabel = (value?: number) => !value ? "Unlimited" : value.toLocaleString();

export default function SchoolBillingPage({ schoolId }: { schoolId: string }) {
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [entitlements, setEntitlements] = useState<SchoolEntitlements | null>(null);
  const [usage, setUsage] = useState<SchoolUsage>({ students: 0, staff: 0, storage_mb: 0, storage_bytes: 0 });
  const [transactions, setTransactions] = useState<BillingTransaction[]>([]);
  const [transactionsPage, setTransactionsPage] = useState(0);
  const [transactionsHasMore, setTransactionsHasMore] = useState(false);
  const planIdRef = useRef("");
  const [planId, setPlanId] = useState("");
  const [months, setMonths] = useState("1");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedPlan = plans.find((plan) => plan.id === planId);
  const totalAmount = useMemo(() => {
    const price = Number(selectedPlan?.price ?? 0);
    if (selectedPlan?.billing_cycle === "quarterly") return price * (Number(months) / 3);
    if (selectedPlan?.billing_cycle === "yearly") return price * (Number(months) / 12);
    return price * Number(months);
  }, [selectedPlan, months]);
  const limits = entitlements?.plan?.features?.limits;

  const load = useCallback(async (page = transactionsPage) => {
    if (!schoolId) return;
    try {
      const [planRows, entitlement, usageRows, transactionPageData] = await Promise.all([
        listActiveBillingPlans(), getSchoolEntitlements(schoolId), getSchoolUsage(schoolId),
        listSchoolBillingTransactions(schoolId, page),
      ]);
      setPlans(planRows);
      setEntitlements(entitlement);
      setUsage(usageRows);
      setTransactions(transactionPageData.rows);
      setTransactionsHasMore(transactionPageData.hasMore);
      const preferredPlan = planRows.find((plan) => plan.id === planIdRef.current) ?? planRows[0];
      if (preferredPlan?.id !== planIdRef.current) {
        planIdRef.current = preferredPlan?.id ?? "";
        setPlanId(planIdRef.current);
        setMonths(preferredPlan?.billing_cycle === "yearly" ? "12" : preferredPlan?.billing_cycle === "quarterly" ? "3" : "1");
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load subscription details.");
    } finally {
      setLoading(false);
    }
  }, [schoolId, transactionsPage]);

  // This effect synchronizes the page with remote subscription data.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  async function submitRenewal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPlan) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await requestSubscriptionRenewal({
        schoolId, planId: selectedPlan.id, months: Number(months),
        paymentMethod, reference: reference.trim(), note: note.trim(),
      });
      setNotice(`Renewal request submitted for ${money(Number(result.amount))}. Your subscription will update after payment review.`);
      setReference("");
      setNote("");
      await load(transactionsPage);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to submit renewal request.");
    } finally {
      setSaving(false);
    }
  }

  const status = entitlements?.status ?? "not_assigned";
  const statusClass = status === "active" || status === "trial" ? "border-emerald-600/30 bg-emerald-600/5 text-emerald-700" : status === "grace" ? "border-amber-600/30 bg-amber-600/5 text-amber-700" : "border-destructive/30 bg-destructive/5 text-destructive";

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm text-muted-foreground">EduNex SaaS</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Subscription & Billing</h1><p className="mt-1 text-sm text-muted-foreground">Manage your school plan, usage and renewals.</p></div>
        <button type="button" onClick={() => { setLoading(true); void load(transactionsPage); }} disabled={loading || saving} className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted"><RefreshCw className="size-4" />Refresh</button>
      </header>
      {error && <p role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="size-4 shrink-0" />{error}</p>}
      {notice && <p role="status" className="flex gap-2 rounded-md border border-emerald-600/30 bg-emerald-600/5 p-3 text-sm text-emerald-700"><CheckCircle2 className="size-4 shrink-0" />{notice}</p>}
      {loading ? <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">Loading subscription...</div> : <>
        <section className="rounded-lg border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-sm text-muted-foreground">Current plan</p><h2 className="mt-1 text-xl font-semibold">{entitlements?.plan?.name ?? "No plan assigned"}</h2><p className="mt-1 text-sm text-muted-foreground">{entitlements?.plan?.description ?? "Choose a plan to request a subscription."}</p></div>
            <span className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${statusClass}`}>{status.replace("_", " ")}</span>
          </div>
          <div className="mt-5 grid gap-4 border-t pt-4 sm:grid-cols-3">
            <div><p className="text-xs text-muted-foreground">Started</p><p className="mt-1 font-medium">{dateLabel(entitlements?.started_at ?? null)}</p></div>
            <div><p className="text-xs text-muted-foreground">Expires</p><p className="mt-1 font-medium">{dateLabel(entitlements?.expires_at ?? null)}</p></div>
            <div><p className="text-xs text-muted-foreground">Grace period ends</p><p className="mt-1 font-medium">{dateLabel(entitlements?.grace_period_ends_at ?? null)}</p></div>
          </div>
        </section>
        <section className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-2"><ShieldCheck className="size-5 text-muted-foreground" /><div><h2 className="font-semibold">Plan usage</h2><p className="text-sm text-muted-foreground">Current school records compared with your plan limits.</p></div></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              { label: "Students", used: usage.students, max: limits?.students },
              { label: "Staff", used: usage.staff, max: limits?.staff },
              { label: "Storage", used: usage.storage_mb, max: limits?.storage_mb, unit: "MB" },
            ].map((item) => <div key={item.label} className="rounded-md border p-4"><p className="text-xs text-muted-foreground">{item.label}</p><p className="mt-2 text-lg font-semibold tabular-nums">{item.used === null ? "Usage unavailable" : item.label === "Storage" ? item.used.toLocaleString(undefined, { maximumFractionDigits: 2 }) : item.used.toLocaleString()}<span className="text-sm font-normal text-muted-foreground"> / {limitLabel(item.max)}{item.unit ? ` ${item.unit}` : ""}</span></p>{item.used !== null && item.max ? <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (item.used / item.max) * 100)}%` }} /></div> : null}</div>)}
          </div>
        </section>
        <section className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
          <div className="rounded-lg border bg-card p-5">
            <div><h2 className="font-semibold">Request a plan or renewal</h2><p className="mt-1 text-sm text-muted-foreground">Submit payment details. EduNex will activate the plan after review.</p></div>
            {plans.length === 0 ? <p className="mt-5 rounded-md border border-dashed p-5 text-sm text-muted-foreground">No active plans are available yet. Please contact EduNex support.</p> : <form className="mt-4 space-y-3" onSubmit={submitRenewal}>
              <label className="block space-y-1 text-xs font-medium text-muted-foreground">Subscription plan<select className={fieldClass} value={planId} onChange={(event) => { const nextPlan = plans.find((plan) => plan.id === event.target.value); planIdRef.current = event.target.value; setPlanId(event.target.value); setMonths(nextPlan?.billing_cycle === "yearly" ? "12" : nextPlan?.billing_cycle === "quarterly" ? "3" : "1"); }}>{plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.name} · {money(Number(plan.price))} / {plan.billing_cycle}</option>)}</select></label>
              <label className="block space-y-1 text-xs font-medium text-muted-foreground">Duration<select className={fieldClass} value={months} onChange={(event) => setMonths(event.target.value)}>{(selectedPlan?.billing_cycle === "yearly" ? [12] : selectedPlan?.billing_cycle === "quarterly" ? [3,6,12] : [1,3,6,12]).map((value) => <option key={value} value={value}>{value} month(s)</option>)}</select></label>
              <label className="block space-y-1 text-xs font-medium text-muted-foreground">Payment method<select className={fieldClass} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="bank_transfer">Bank transfer</option><option value="mobile_banking">Mobile banking (bKash/Nagad)</option><option value="cash">Cash</option><option value="card">Card</option><option value="other">Other</option></select></label>
              <label className="block space-y-1 text-xs font-medium text-muted-foreground">Transaction reference<input className={fieldClass} value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Payment reference / trx ID" /></label>
              <label className="block space-y-1 text-xs font-medium text-muted-foreground">Note (optional)<textarea className={fieldClass} rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Any payment details for the billing team" /></label>
              <div className="flex items-center justify-between border-t pt-3"><div><p className="text-xs text-muted-foreground">Estimated request amount</p><p className="text-xl font-semibold tabular-nums">{money(totalAmount)}</p></div><button className={buttonClass} disabled={saving || !planId}><CreditCard className="size-4" />{saving ? "Submitting..." : "Submit request"}</button></div>
            </form>}
          </div>
          <div className="rounded-lg border bg-card p-5">
            <div className="flex items-center gap-2"><Clock3 className="size-5 text-muted-foreground" /><div><h2 className="font-semibold">Billing history</h2><p className="text-sm text-muted-foreground">Renewal requests and payment status.</p></div></div>
            <div className="mt-4 overflow-x-auto rounded-md border"><table className="w-full min-w-[520px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Date</th><th className="px-3 py-3">Duration</th><th className="px-3 py-3 text-right">Amount</th><th className="px-3 py-3">Status</th></tr></thead><tbody className="divide-y">{transactions.map((item) => <tr key={item.id}><td className="px-3 py-3">{dateLabel(item.created_at)}</td><td className="px-3 py-3">{item.billing_months ?? "—"} month(s)</td><td className="px-3 py-3 text-right tabular-nums">{money(Number(item.amount))}</td><td className="px-3 py-3 capitalize">{item.status.replace("_", " ")}</td></tr>)}{transactions.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">No billing transactions yet.</td></tr>}</tbody></table></div><div className="mt-3 flex items-center justify-between"><span className="text-xs text-muted-foreground">Page {transactionsPage + 1}</span><div className="flex gap-2"><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={transactionsPage===0} onClick={()=>{setTransactionsPage(page=>page-1);setLoading(true);}}>Previous</button><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={!transactionsHasMore} onClick={()=>{setTransactionsPage(page=>page+1);setLoading(true);}}>Next</button></div></div>
          </div>
        </section>
      </>}
    </div>
  );
}
