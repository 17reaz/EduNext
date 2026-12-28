import { supabase } from "@/lib/supabase/client";

export type AttendanceStatus = "present" | "absent" | "late" | "leave";
export interface OperationsStudent {
  id: string;
  student_code: string;
  first_name: string;
  last_name: string | null;
}
export interface OperationsEnrollment {
  id: string;
  student_id: string;
  session_id: string;
  class_id: string;
  section_id: string;
  roll_number: string | null;
  enrollment_status: string | null;
}
export interface AttendanceRecord {
  id: string;
  student_id: string;
  session_id: string;
  attendance_date: string;
  status: AttendanceStatus;
}
export interface FeeCategory { id: string; name: string; }
export interface FeeStructure { id: string; fee_category_id: string; class_id: string; amount: number; }
export interface FeeInvoice {
  id: string;
  student_id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string | null;
  subtotal: number;
  discount: number;
  total_amount: number;
  status: string;
}
export interface FeeAllocation { invoice_id: string; amount: number; }
export interface FeePayment {
  id: string;
  student_id: string;
  amount: number;
  payment_date: string;
  payment_method: string | null;
  transaction_reference: string | null;
  status: string | null;
}
export interface SchoolExpense { id: string; description: string; amount: number; expense_date: string; }

// Domain schemas are not yet represented in generated Supabase Database types.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const schemaTable = (schema: string, name: string) => (supabase as any).schema(schema).from(name);
const attendanceTable = (name: string) => schemaTable("operations", name);
const financeTable = (name: string) => schemaTable("finance", name);
const peopleTable = (name: string) => schemaTable("people", name);

export async function listOperationsStudents(schoolId: string): Promise<OperationsStudent[]> {
  const { data, error } = await peopleTable("students").select("id,student_code,first_name,last_name").eq("school_id", schoolId).order("first_name");
  if (error) throw error;
  return (data ?? []) as OperationsStudent[];
}
export async function listOperationsEnrollments(schoolId: string): Promise<OperationsEnrollment[]> {
  const { data, error } = await peopleTable("student_enrollments").select("id,student_id,session_id,class_id,section_id,roll_number,enrollment_status").eq("school_id", schoolId).eq("enrollment_status", "active");
  if (error) throw error;
  return (data ?? []) as OperationsEnrollment[];
}
export async function listAttendance(schoolId: string, sessionId: string, date: string): Promise<AttendanceRecord[]> {
  const { data, error } = await attendanceTable("attendance_records").select("id,student_id,session_id,attendance_date,status").eq("school_id", schoolId).eq("session_id", sessionId).eq("attendance_date", date);
  if (error) throw error;
  return (data ?? []) as AttendanceRecord[];
}
export async function saveAttendance(input: { schoolId: string; sessionId: string; date: string; records: { studentId: string; status: AttendanceStatus }[] }) {
  if (input.records.length === 0) return;
  // @ts-expect-error custom schema RPC is not in generated Supabase types yet.
  const { error } = await (supabase as any).schema("operations").rpc("save_attendance_batch", {
    p_school_id: input.schoolId,
    p_session_id: input.sessionId,
    p_attendance_date: input.date,
    p_records: input.records.map((record) => ({ student_id: record.studentId, status: record.status })),
  });
  if (error) throw error;
}

export async function listFeeCategories(schoolId: string): Promise<FeeCategory[]> {
  const { data, error } = await financeTable("fee_categories").select("id,name").eq("school_id", schoolId).order("name");
  if (error) throw error;
  return (data ?? []) as FeeCategory[];
}
export async function createFeeCategory(schoolId: string, name: string) {
  const { error } = await financeTable("fee_categories").insert({ school_id: schoolId, name: name.trim() });
  if (error) throw error;
}
export async function listFeeStructures(schoolId: string): Promise<FeeStructure[]> {
  const { data, error } = await financeTable("fee_structures").select("id,fee_category_id,class_id,amount").eq("school_id", schoolId);
  if (error) throw error;
  return (data ?? []) as FeeStructure[];
}
export async function createFeeStructure(input: { schoolId: string; categoryId: string; classId: string; amount: number }) {
  if (!Number.isFinite(input.amount) || input.amount < 0) throw new Error("Fee amount must be a finite non-negative number.");
  const { error } = await financeTable("fee_structures").insert({ school_id: input.schoolId, fee_category_id: input.categoryId, class_id: input.classId, amount: input.amount });
  if (error) throw error;
}
export async function listFeeInvoices(schoolId: string): Promise<FeeInvoice[]> {
  const { data, error } = await financeTable("fee_invoices").select("id,student_id,invoice_number,invoice_date,due_date,subtotal,discount,total_amount,status").eq("school_id", schoolId).order("invoice_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as FeeInvoice[];
}
export async function createFeeInvoice(input: { schoolId: string; studentId: string; description: string; amount: number; discount: number; dueDate: string }) {
  if (!Number.isFinite(input.amount) || !Number.isFinite(input.discount) || input.amount < 0 || input.discount < 0 || input.discount > input.amount) {
    throw new Error("Discount must be non-negative and cannot exceed the invoice subtotal.");
  }
  const invoiceNumber = "EN-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
  // @ts-expect-error custom schema RPC is not in generated Supabase types yet.
  const { error } = await (supabase as any).schema("finance").rpc("create_fee_invoice_with_item", {
    p_school_id: input.schoolId,
    p_student_id: input.studentId,
    p_invoice_number: invoiceNumber,
    p_description: input.description.trim(),
    p_subtotal: input.amount,
    p_discount: input.discount,
    p_due_date: input.dueDate || null,
  });
  if (error) throw error;
}
export async function listFeePayments(schoolId: string): Promise<FeePayment[]> {
  const { data, error } = await financeTable("payments").select("id,student_id,amount,payment_date,payment_method,transaction_reference,status").eq("school_id", schoolId).order("payment_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as FeePayment[];
}
export async function recordFeePayment(input: { schoolId: string; studentId: string; invoiceId: string; amount: number; method: string; reference: string }) {
  // @ts-expect-error custom schema RPC is not in generated Supabase types yet.
  const { error } = await (supabase as any).schema("finance").rpc("record_fee_payment_atomic", {
    p_school_id: input.schoolId,
    p_student_id: input.studentId,
    p_invoice_id: input.invoiceId,
    p_amount: input.amount,
    p_method: input.method,
    p_reference: input.reference.trim() || null,
  });
  if (error) throw error;
}
export async function listPaymentAllocations(schoolId: string): Promise<FeeAllocation[]> {
  const { data, error } = await financeTable("payment_allocations").select("invoice_id,amount").eq("school_id", schoolId);
  if (error) throw error;
  return (data ?? []) as FeeAllocation[];
}
export async function listSchoolExpenses(schoolId: string): Promise<SchoolExpense[]> {
  const { data, error } = await financeTable("expenses").select("id,description,amount,expense_date").eq("school_id", schoolId).order("expense_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as SchoolExpense[];
}
export async function createSchoolExpense(input: { schoolId: string; description: string; amount: number; date: string }) {
  if (!Number.isFinite(input.amount) || input.amount < 0) throw new Error("Expense amount must be a finite non-negative number.");
  const { error } = await financeTable("expenses").insert({ school_id: input.schoolId, description: input.description.trim(), amount: input.amount, expense_date: input.date });
  if (error) throw error;
}
