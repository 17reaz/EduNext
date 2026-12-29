import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Clock3, Copy, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { Link } from "react-router-dom";
import {
  approveBillingTransaction, createBillingPlan, isPlatformAdmin, listAllBillingPlans,
  listBillingSchools, listPlatformTransactions, rejectBillingTransaction, setBillingPlanActive,
  type BillingPlan, type BillingSchool, type BillingTransaction,
} from "@/features/billing/api/billing-api";

const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50";
const money = (amount: number) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(amount);
const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-BD", { day: "numeric", month: "short", year: "numeric" });

export default function PlatformBillingPage() {
  const { user } = useAuth();
  const [authorized, setAuthorized] = useState(false);
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [schools, setSchools] = useState<BillingSchool[]>([]);
  const [transactions, setTransactions] = useState<BillingTransaction[]>([]);
  const [schoolsPage, setSchoolsPage] = useState(0);
  const [schoolsHasMore, setSchoolsHasMore] = useState(false);
  const [schoolsTotal, setSchoolsTotal] = useState(0);
  const [transactionsPage, setTransactionsPage] = useState(0);
  const [transactionsHasMore, setTransactionsHasMore] = useState(false);
  const [pendingTotal, setPendingTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [planName, setPlanName] = useState("");
  const [planDescription, setPlanDescription] = useState("");
  const [planPrice, setPlanPrice] = useState("0");
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [studentLimit, setStudentLimit] = useState("0");
  const [staffLimit, setStaffLimit] = useState("0");
  const [storageLimit, setStorageLimit] = useState("0");
  const [modules, setModules] = useState("*");

  const schoolMap = useMemo(() => new Map(schools.map((school) => [school.id, school.name])), [schools]);
  const pendingTransactions = transactions;

  const load = useCallback(async () => {
    try {
      const isAdmin = await isPlatformAdmin();
      setAuthorized(isAdmin);
      if (!isAdmin) return;
      const [planRows, schoolPageResult, transactionPageResult] = await Promise.all([
        listAllBillingPlans(), listBillingSchools(schoolsPage), listPlatformTransactions(transactionsPage, 25, "pending"),
      ]);
      setPlans(planRows);
      setSchools(schoolPageResult.rows);
      setSchoolsHasMore(schoolPageResult.hasMore);
      setSchoolsTotal(schoolPageResult.totalCount);
      setTransactions(transactionPageResult.rows);
      setTransactionsHasMore(transactionPageResult.hasMore);
      setPendingTotal(transactionPageResult.totalCount);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load platform billing.");
    } finally {
      setLoading(false);
    }
  }, [schoolsPage, transactionsPage]);

  // This effect synchronizes the admin console with remote billing data.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  async function runAction(action: () => Promise<void>, message: string) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
      await load();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "The action could not be completed.");
    } finally {
      setSaving(false);
    }
  }

  async function submitPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAction(async () => {
      await createBillingPlan({
        name: planName, description: planDescription, price: Number(planPrice), billingCycle,
        studentLimit: Number(studentLimit), staffLimit: Number(staffLimit), storageLimitMb: Number(storageLimit),
        modules: modules.split(",").map((item) => item.trim()).filter(Boolean),
      });
      setPlanName(""); setPlanDescription(""); setPlanPrice("0");
      setStudentLimit("0"); setStaffLimit("0"); setStorageLimit("0"); setModules("*");
    }, "Subscription plan created.");
  }

  async function copyBootstrapSql() {
    const sql = `insert into platform.platform_admins(user_id) values ('${user?.id ?? "YOUR_AUTH_USER_UUID"}') on conflict (user_id) do nothing;`;
    await navigator.clipboard.writeText(sql);
    setNotice("Bootstrap SQL copied. Run it in the Supabase SQL Editor after confirming your Auth user UUID.");
  }

  return (
    <main className="mx-auto max-w-7xl space-y-5 p-5 sm:p-7">
      <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-muted-foreground">EduNex platform</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">SaaS Billing Console</h1><p className="mt-1 text-sm text-muted-foreground">Manage plans, school subscriptions and payment approvals.</p></div><button type="button" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted" onClick={() => { setLoading(true); void load(); }} disabled={loading || saving}><RefreshCw className="size-4" />Refresh</button><Link to="/admin/sms" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-muted">SMS Recharge Approvals</Link></header>
      {error && <p role="alert" className="flex gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"><AlertCircle className="size-4 shrink-0" />{error}</p>}
      {notice && <p role="status" className="flex gap-2 rounded-md border border-emerald-600/30 bg-emerald-600/5 p-3 text-sm text-emerald-700"><CheckCircle2 className="size-4 shrink-0" />{notice}</p>}
      {loading ? <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">Checking platform access...</div>
        : !authorized ? <section className="max-w-2xl space-y-4 rounded-lg border bg-card p-5"><div className="flex items-center gap-2"><ShieldCheck className="size-5" /><h2 className="font-semibold">Platform administrator setup required</h2></div><p className="text-sm text-muted-foreground">This console is restricted to explicitly registered EduNex platform administrators. School Owner roles do not automatically grant platform-wide access.</p><div className="rounded-md bg-muted p-3"><p className="text-xs text-muted-foreground">Signed-in Auth user UUID</p><code className="mt-1 block break-all text-sm">{user?.id ?? "Not available"}</code></div><button type="button" className={buttonClass} onClick={() => void copyBootstrapSql()}><Copy className="size-4" />Copy administrator bootstrap SQL</button><p className="text-xs text-muted-foreground">Run the copied statement in Supabase SQL Editor only after confirming this is the trusted EduNex platform owner account. Then refresh this page.</p></section>
        : <>
          <section className="grid gap-3 sm:grid-cols-3"><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Schools</p><p className="mt-2 text-2xl font-semibold">{schoolsTotal}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Subscription plans</p><p className="mt-2 text-2xl font-semibold">{plans.length}</p></article><article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Pending payment reviews</p><p className="mt-2 text-2xl font-semibold">{pendingTotal}</p></article></section>
          <section className="grid gap-4 xl:grid-cols-[1fr_1.2fr]">
            <div className="rounded-lg border bg-card p-5"><div className="flex items-center gap-2"><Plus className="size-5" /><h2 className="font-semibold">Create subscription plan</h2></div><p className="mt-1 text-sm text-muted-foreground">Set price, resource limits and enabled modules. A limit of zero means unlimited.</p>
              <form className="mt-4 space-y-3" onSubmit={submitPlan}>
                <label className="block space-y-1 text-xs font-medium text-muted-foreground">Plan name<input className={fieldClass} required value={planName} onChange={(event) => setPlanName(event.target.value)} placeholder="Basic / Standard / Premium" /></label>
                <label className="block space-y-1 text-xs font-medium text-muted-foreground">Description<input className={fieldClass} value={planDescription} onChange={(event) => setPlanDescription(event.target.value)} placeholder="What is included in this plan?" /></label>
                <div className="grid grid-cols-2 gap-3"><label className="space-y-1 text-xs font-medium text-muted-foreground">Price (BDT)<input className={fieldClass} type="number" min="0" step="0.01" required value={planPrice} onChange={(event) => setPlanPrice(event.target.value)} /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Billing cycle<select className={fieldClass} value={billingCycle} onChange={(event) => setBillingCycle(event.target.value)}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option></select></label></div>
                <div className="grid grid-cols-3 gap-2"><label className="space-y-1 text-xs font-medium text-muted-foreground">Students<input className={fieldClass} type="number" min="0" value={studentLimit} onChange={(event) => setStudentLimit(event.target.value)} /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Staff<input className={fieldClass} type="number" min="0" value={staffLimit} onChange={(event) => setStaffLimit(event.target.value)} /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Storage MB<input className={fieldClass} type="number" min="0" value={storageLimit} onChange={(event) => setStorageLimit(event.target.value)} /></label></div>
                <label className="block space-y-1 text-xs font-medium text-muted-foreground">Enabled modules (comma-separated)<input className={fieldClass} value={modules} onChange={(event) => setModules(event.target.value)} placeholder="students,academic,accounts or *" /></label>
                <button className={buttonClass} disabled={saving || !planName.trim() || Number(planPrice) < 0 || Number(studentLimit) < 0 || Number(staffLimit) < 0 || Number(storageLimit) < 0}>{saving ? "Saving..." : "Create plan"}</button>
              </form>
            </div>
            <div className="rounded-lg border bg-card p-5"><h2 className="font-semibold">Available plans</h2><p className="mt-1 text-sm text-muted-foreground">Plans shown to schools in the subscription workspace.</p><div className="mt-4 space-y-2">{plans.map((plan) => <article key={plan.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"><div><p className="font-medium">{plan.name} <span className="ml-1 text-xs font-normal text-muted-foreground">{plan.is_active ? "Active" : "Inactive"}</span></p><p className="text-sm text-muted-foreground">{money(Number(plan.price))} / {plan.billing_cycle} · Students {plan.features?.limits?.students || "Unlimited"} · Staff {plan.features?.limits?.staff || "Unlimited"}</p></div><button type="button" className="rounded-md border px-3 py-1.5 text-xs hover:bg-muted" disabled={saving || plan.name === "Free Trial"} onClick={() => void runAction(() => setBillingPlanActive(plan.id, !plan.is_active), plan.is_active ? "Plan deactivated." : "Plan activated.")}>{plan.name === "Free Trial" ? "Default trial" : plan.is_active ? "Deactivate" : "Activate"}</button></article>)}{plans.length === 0 && <p className="rounded-md border border-dashed p-5 text-sm text-muted-foreground">No plans created.</p>}</div></div>
          </section>
          <section className="rounded-lg border bg-card p-5"><div className="flex items-center gap-2"><Clock3 className="size-5" /><h2 className="font-semibold">Payment review queue</h2></div><p className="mt-1 text-sm text-muted-foreground">Approve verified payments to activate or renew a school's subscription. Approval creates a dated subscription record.</p><div className="mt-4 overflow-x-auto rounded-md border"><table className="w-full min-w-[760px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">School</th><th className="px-3 py-3">Submitted</th><th className="px-3 py-3">Duration</th><th className="px-3 py-3">Method / reference</th><th className="px-3 py-3 text-right">Amount</th><th className="px-3 py-3">Action</th></tr></thead><tbody className="divide-y">{pendingTransactions.map((transaction) => <tr key={transaction.id}><td className="px-3 py-3 font-medium">{schoolMap.get(transaction.school_id) ?? transaction.school_id.slice(0,8)}</td><td className="px-3 py-3">{dateLabel(transaction.created_at)}</td><td className="px-3 py-3">{transaction.billing_months ?? "—"} months</td><td className="px-3 py-3"><p className="capitalize">{(transaction.payment_method ?? "—").replace("_", " ")}</p><p className="text-xs text-muted-foreground">{transaction.payment_reference ?? "No reference"}</p></td><td className="px-3 py-3 text-right tabular-nums">{money(Number(transaction.amount))}</td><td className="px-3 py-3"><div className="flex gap-2"><button type="button" className="rounded-md bg-primary px-2.5 py-1.5 text-xs text-primary-foreground disabled:opacity-50" disabled={saving} onClick={() => void runAction(() => approveBillingTransaction(transaction.id).then(() => undefined), "Payment approved and subscription activated.")}>Approve</button><button type="button" className="rounded-md border px-2.5 py-1.5 text-xs disabled:opacity-50" disabled={saving} onClick={() => void runAction(() => rejectBillingTransaction(transaction.id, "Payment could not be verified.").then(() => undefined), "Payment request rejected.")}>Reject</button></div></td></tr>)}{pendingTransactions.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">No pending payment requests on this page.</td></tr>}</tbody></table></div>
            <div className="mt-3 flex items-center justify-between"><span className="text-xs text-muted-foreground">Page {transactionsPage + 1} · {pendingTotal} pending requests</span><div className="flex gap-2"><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={transactionsPage === 0 || saving} onClick={() => setTransactionsPage((current) => Math.max(0, current - 1))}>Previous</button><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={!transactionsHasMore || saving} onClick={() => setTransactionsPage((current) => current + 1)}>Next</button></div></div></section>
          <section className="rounded-lg border bg-card p-5"><h2 className="font-semibold">School directory</h2><div className="mt-4 overflow-x-auto rounded-md border"><table className="w-full min-w-[600px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">School</th><th className="px-3 py-3">Slug</th><th className="px-3 py-3">Email</th><th className="px-3 py-3">Platform status</th><th className="px-3 py-3">Joined</th></tr></thead><tbody className="divide-y">{schools.map((school) => <tr key={school.id}><td className="px-3 py-3 font-medium">{school.name}</td><td className="px-3 py-3">{school.slug}</td><td className="px-3 py-3">{school.email ?? "—"}</td><td className="px-3 py-3 capitalize">{school.status}</td><td className="px-3 py-3">{dateLabel(school.created_at)}</td></tr>)}</tbody></table></div>
            <div className="mt-3 flex items-center justify-between"><span className="text-xs text-muted-foreground">Page {schoolsPage + 1} · {schoolsTotal} schools</span><div className="flex gap-2"><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={schoolsPage === 0 || saving} onClick={() => setSchoolsPage((current) => Math.max(0, current - 1))}>Previous</button><button type="button" className="rounded-md border px-3 py-1.5 text-xs disabled:opacity-50" disabled={!schoolsHasMore || saving} onClick={() => setSchoolsPage((current) => current + 1)}>Next</button></div></div></section>
        </>}
    </main>
  );
}
