import { supabase } from "@/lib/supabase/client";

// Custom schemas are not yet represented in generated Supabase database types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const platform = () => (supabase as any).schema("platform");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const core = () => (supabase as any).schema("core");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const people = () => (supabase as any).schema("people");

export interface BillingPlan {
  id: string;
  name: string;
  price: number;
  billing_cycle: string;
  description: string | null;
  features: {
    limits?: { students?: number; staff?: number; storage_mb?: number };
    modules?: string[];
    trial_days?: number;
  } | null;
  is_active: boolean;
}
export interface SchoolEntitlements {
  subscription_id: string;
  status: "trial" | "active" | "grace" | "expired" | "past_due" | "cancelled" | string;
  started_at: string;
  expires_at: string | null;
  grace_period_ends_at: string | null;
  plan: BillingPlan;
}
export interface BillingTransaction {
  id: string;
  school_id: string;
  subscription_id: string | null;
  plan_id: string | null;
  billing_months: number | null;
  amount: number;
  status: string;
  payment_method: string | null;
  payment_reference: string | null;
  payment_note: string | null;
  created_at: string;
  paid_at: string | null;
}
export interface BillingSchool {
  id: string;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  status: string;
  created_at: string;
}
export interface SchoolUsage {
  students: number;
  staff: number;
  storage_mb: number;
  storage_bytes: number;
}

export async function getSchoolEntitlements(schoolId: string): Promise<SchoolEntitlements | null> {
  const { data, error } = await platform().rpc("get_school_entitlements", { p_school_id: schoolId });
  if (error) throw error;
  return (data ?? null) as SchoolEntitlements | null;
}
export async function listActiveBillingPlans(): Promise<BillingPlan[]> {
  const { data, error } = await platform().from("subscription_plans")
    .select("id,name,price,billing_cycle,description,features,is_active")
    .eq("is_active", true).gt("price", 0).order("price");
  if (error) throw error;
  return (data ?? []) as BillingPlan[];
}
export async function listSchoolBillingTransactions(schoolId: string, page = 0, pageSize = 25): Promise<{ rows: BillingTransaction[]; hasMore: boolean }> {
  const from = Math.max(0, page) * pageSize;
  const { data, error } = await platform().from("billing_transactions")
    .select("id,school_id,subscription_id,plan_id,billing_months,amount,status,payment_method,payment_reference,payment_note,created_at,paid_at")
    .eq("school_id", schoolId).order("created_at", { ascending: false }).order("id", { ascending: false })
    .range(from, from + pageSize);
  if (error) throw error;
  const rows = (data ?? []) as BillingTransaction[];
  return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize };
}
export async function requestSubscriptionRenewal(input: {
  schoolId: string; planId: string; months: number; paymentMethod: string; reference: string; note: string;
}): Promise<{ transaction_id: string; amount: number }> {
  const { data, error } = await platform().rpc("request_renewal", {
    p_school_id: input.schoolId, p_plan_id: input.planId, p_billing_months: input.months,
    p_payment_method: input.paymentMethod, p_payment_reference: input.reference || null,
    p_payment_note: input.note || null,
  });
  if (error) throw error;
  return data as { transaction_id: string; amount: number };
}
export async function getSchoolUsage(schoolId: string): Promise<SchoolUsage> {
  const [students, staff, storage] = await Promise.all([
    people().from("students").select("id", { count: "exact", head: true }).eq("school_id", schoolId),
    people().from("staff").select("id", { count: "exact", head: true }).eq("school_id", schoolId),
    platform().rpc("get_school_storage_usage", { p_school_id: schoolId }),
  ]);
  if (students.error) throw students.error;
  if (staff.error) throw staff.error;
  if (storage.error) throw storage.error;
  const storageUsage = (storage.data ?? {}) as { used_mb?: number; used_bytes?: number };
  return {
    students: students.count ?? 0,
    staff: staff.count ?? 0,
    storage_mb: Number(storageUsage.used_mb ?? 0),
    storage_bytes: Number(storageUsage.used_bytes ?? 0),
  };
}

export async function isPlatformAdmin(): Promise<boolean> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase as any).rpc("is_edunext_platform_admin");
  if (error) throw error;
  return data === true;
}
export async function listBillingSchools(page = 0, pageSize = 25): Promise<{ rows: BillingSchool[]; hasMore: boolean; totalCount: number }> {
  const from = Math.max(0, page) * pageSize;
  const { data, error, count } = await core().from("schools")
    .select("id,name,slug,email,phone,status,created_at", { count: "exact" })
    .order("created_at", { ascending: false }).order("id", { ascending: false })
    .range(from, from + pageSize);
  if (error) throw error;
  const rows = (data ?? []) as BillingSchool[];
  return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize, totalCount: count ?? 0 };
}
export async function listPlatformSubscriptions(page = 0, pageSize = 25): Promise<{ rows: Record<string, unknown>[]; hasMore: boolean; totalCount: number }> {
  const from = Math.max(0, page) * pageSize;
  const { data, error, count } = await platform().from("subscriptions")
    .select("id,school_id,plan_id,status,started_at,expires_at,grace_period_ends_at", { count: "exact" })
    .order("started_at", { ascending: false }).order("id", { ascending: false })
    .range(from, from + pageSize);
  if (error) throw error;
  const rows = (data ?? []) as Record<string, unknown>[];
  return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize, totalCount: count ?? 0 };
}
export async function listPlatformTransactions(page = 0, pageSize = 25, status?: string): Promise<{ rows: BillingTransaction[]; hasMore: boolean; totalCount: number }> {
  const from = Math.max(0, page) * pageSize;
  let query = platform().from("billing_transactions")
    .select("id,school_id,subscription_id,plan_id,billing_months,amount,status,payment_method,payment_reference,payment_note,created_at,paid_at", { count: "exact" });
  if (status) query = query.eq("status", status);
  const { data, error, count } = await query
    .order("created_at", { ascending: false }).order("id", { ascending: false })
    .range(from, from + pageSize);
  if (error) throw error;
  const rows = (data ?? []) as BillingTransaction[];
  return { rows: rows.slice(0, pageSize), hasMore: rows.length > pageSize, totalCount: count ?? 0 };
}
export async function listAllBillingPlans(): Promise<BillingPlan[]> {
  const { data, error } = await platform().from("subscription_plans")
    .select("id,name,price,billing_cycle,description,features,is_active").order("price");
  if (error) throw error;
  return (data ?? []) as BillingPlan[];
}
export async function createBillingPlan(input: {
  name: string; description: string; price: number; billingCycle: string;
  studentLimit: number; staffLimit: number; storageLimitMb: number; modules: string[];
}) {
  const allowedModules = new Set(["*","teaching-self-care","admission","students","discipline","academic","exam","alumni","accounts","inventory","hr","library","transport","material-distribution","admin-service","resources","communications","acl-system","help-support"]);
  const limits = [input.studentLimit, input.staffLimit, input.storageLimitMb];
  if (!input.name.trim() || !Number.isFinite(input.price) || input.price < 0 || !limits.every((value) => Number.isInteger(value) && value >= 0)) {
    throw new Error("Plan name, price and resource limits must be valid non-negative values.");
  }
  if (!["monthly","quarterly","yearly"].includes(input.billingCycle)) throw new Error("Unsupported billing cycle.");
  if (!input.modules.length || input.modules.some((module) => !allowedModules.has(module))) {
    throw new Error("Select only modules supported by EduNex.");
  }
  const { error } = await platform().rpc("create_subscription_plan", {
    p_name: input.name.trim(),
    p_description: input.description.trim() || null,
    p_price: input.price,
    p_billing_cycle: input.billingCycle,
    p_features: { limits: { students: input.studentLimit, staff: input.staffLimit, storage_mb: input.storageLimitMb }, modules: input.modules },
  });
  if (error) throw error;
}
export async function setBillingPlanActive(planId: string, isActive: boolean) {
  const { error } = await platform().from("subscription_plans").update({ is_active: isActive, updated_at: new Date().toISOString() }).eq("id", planId);
  if (error) throw error;
}
export async function approveBillingTransaction(transactionId: string) {
  const { data, error } = await platform().rpc("approve_billing_transaction", { p_transaction_id: transactionId });
  if (error) throw error;
  return data as string;
}
export async function rejectBillingTransaction(transactionId: string, reason: string) {
  const { error } = await platform().rpc("reject_billing_transaction", { p_transaction_id: transactionId, p_reason: reason });
  if (error) throw error;
}
