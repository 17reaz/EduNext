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
  for (const record of input.records) {
    const { data: existing, error: lookupError } = await attendanceTable("attendance_records").select("id").eq("school_id", input.schoolId).eq("session_id", input.sessionId).eq("attendance_date", input.date).eq("student_id", record.studentId).maybeSingle();
    if (lookupError) throw lookupError;
    if (existing?.id) {
      const { error } = await attendanceTable("attendance_records").update({ status: record.status }).eq("school_id", input.schoolId).eq("id", existing.id);
      if (error) throw error;
    } else {
      const { error } = await attendanceTable("attendance_records").insert({ school_id: input.schoolId, session_id: input.sessionId, attendance_date: input.date, student_id: record.studentId, status: record.status });
      if (error) throw error;
    }
  }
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
  const invoiceNumber = "EN-" + new Date().toISOString().slice(0, 10).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 7).toUpperCase();
  const total = Math.max(0, input.amount - input.discount);
  const { data, error } = await financeTable("fee_invoices").insert({
    school_id: input.schoolId, student_id: input.studentId, invoice_number: invoiceNumber,
    subtotal: input.amount, discount: input.discount, total_amount: total,
    due_date: input.dueDate || null, status: total === 0 ? "paid" : "unpaid",
  }).select("id").single();
  if (error) throw error;
  const { error: itemError } = await financeTable("invoice_items").insert({
    school_id: input.schoolId, invoice_id: data.id, description: input.description.trim(), amount: input.amount,
  });
  if (itemError) {
    await financeTable("fee_invoices").delete().eq("school_id", input.schoolId).eq("id", data.id);
    throw itemError;
  }
}
export async function listFeePayments(schoolId: string): Promise<FeePayment[]> {
  const { data, error } = await financeTable("payments").select("id,student_id,amount,payment_date,payment_method,transaction_reference,status").eq("school_id", schoolId).order("payment_date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as FeePayment[];
}
export async function recordFeePayment(input: { schoolId: string; studentId: string; invoiceId: string; amount: number; method: string; reference: string }) {
  const { data: invoice, error: invoiceError } = await financeTable("fee_invoices").select("id,total_amount,status").eq("school_id", input.schoolId).eq("id", input.invoiceId).eq("student_id", input.studentId).single();
  if (invoiceError) throw invoiceError;
  const { data: allocations, error: allocationLookupError } = await financeTable("payment_allocations").select("amount").eq("school_id", input.schoolId).eq("invoice_id", input.invoiceId);
  if (allocationLookupError) throw allocationLookupError;
  const alreadyPaid = (allocations ?? []).reduce((sum: number, item: { amount: number }) => sum + Number(item.amount), 0);
  const balance = Number(invoice.total_amount) - alreadyPaid;
  if (input.amount <= 0 || input.amount > balance) throw new Error("Payment must be greater than zero and cannot exceed the invoice balance.");
  const { data: payment, error: paymentError } = await financeTable("payments").insert({
    school_id: input.schoolId, student_id: input.studentId, amount: input.amount,
    payment_method: input.method, transaction_reference: input.reference.trim() || null, status: "completed",
  }).select("id").single();
  if (paymentError) throw paymentError;
  const { error: allocationError } = await financeTable("payment_allocations").insert({
    school_id: input.schoolId, payment_id: payment.id, invoice_id: input.invoiceId, amount: input.amount,
  });
  if (allocationError) {
    await financeTable("payments").delete().eq("school_id", input.schoolId).eq("id", payment.id);
    throw allocationError;
  }
  const nextBalance = balance - input.amount;
  const { error: statusError } = await financeTable("fee_invoices").update({ status: nextBalance <= 0 ? "paid" : "partial" }).eq("school_id", input.schoolId).eq("id", input.invoiceId);
  if (statusError) {
    await financeTable("payment_allocations").delete().eq("school_id", input.schoolId).eq("payment_id", payment.id);
    await financeTable("payments").delete().eq("school_id", input.schoolId).eq("id", payment.id);
    throw statusError;
  }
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
