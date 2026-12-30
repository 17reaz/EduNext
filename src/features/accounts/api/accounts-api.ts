import { supabase } from "@/lib/supabase/client";

// Finance is a PostgREST-exposed custom schema; generated database types are maintained separately.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = () => (supabase as any).schema("finance");

export type AccountType = "asset" | "liability" | "equity" | "income" | "expense";
export interface LedgerAccount {
  id: string; code: string; name: string; account_type: AccountType;
  normal_balance: "debit" | "credit"; parent_id: string | null;
  is_system: boolean; is_active: boolean; description: string | null;
}
export interface FiscalYear {
  id: string; name: string; starts_on: string; ends_on: string; status: "open" | "closed";
}
export interface JournalEntry {
  id: string; entry_number: string; entry_date: string; voucher_type: "journal" | "receipt" | "payment" | "contra";
  reference: string | null; description: string; status: "draft" | "posted" | "reversed";
  total_debit: number; total_credit: number; fiscal_year_id: string;
}
export interface JournalLine {
  id: string; journal_entry_id: string; account_id: string;
  line_description: string | null; debit: number; credit: number;
}
export interface BankAccount {
  id: string; account_id: string; name: string; bank_name: string | null;
  account_number_masked: string | null; branch_name: string | null;
  opening_balance: number; is_active: boolean;
}
export interface BankStatementLine {
  id: string; bank_account_id: string; transaction_date: string; description: string;
  reference: string | null; amount: number; matched_journal_line_id: string | null; matched_at: string | null;
}

export async function initializeAccounting(schoolId: string) {
  const { data, error } = await db().rpc("ensure_accounting_setup", { p_school_id: schoolId });
  if (error) throw error;
  return data as { fiscal_year_id: string; account_count: number };
}
export async function listAccounts(schoolId: string): Promise<LedgerAccount[]> {
  const { data, error } = await db().from("chart_of_accounts").select("id,code,name,account_type,normal_balance,parent_id,is_system,is_active,description").eq("school_id", schoolId).order("code");
  if (error) throw error;
  return (data ?? []) as LedgerAccount[];
}
export async function saveAccount(input: { schoolId: string; id?: string; code: string; name: string; accountType: AccountType; normalBalance: "debit" | "credit"; description: string }) {
  const payload = { code: input.code.trim(), name: input.name.trim(), account_type: input.accountType, normal_balance: input.normalBalance, description: input.description.trim() || null };
  const query = input.id
    ? db().from("chart_of_accounts").update(payload).eq("school_id", input.schoolId).eq("id", input.id)
    : db().from("chart_of_accounts").insert({ ...payload, school_id: input.schoolId });
  const { error } = await query;
  if (error) throw error;
}
export async function setAccountActive(schoolId: string, accountId: string, isActive: boolean) {
  const { error } = await db().from("chart_of_accounts").update({ is_active: isActive, updated_at: new Date().toISOString() }).eq("school_id", schoolId).eq("id", accountId).eq("is_system", false);
  if (error) throw error;
}
export async function listFiscalYears(schoolId: string): Promise<FiscalYear[]> {
  const { data, error } = await db().from("fiscal_years").select("id,name,starts_on,ends_on,status").eq("school_id", schoolId).order("starts_on", { ascending: false });
  if (error) throw error;
  return (data ?? []) as FiscalYear[];
}
export async function createFiscalYear(input: { schoolId: string; name: string; startsOn: string; endsOn: string }) {
  if (!input.name.trim() || input.endsOn < input.startsOn) throw new Error("Enter a valid fiscal year name and date range.");
  const { error } = await db().from("fiscal_years").insert({ school_id: input.schoolId, name: input.name.trim(), starts_on: input.startsOn, ends_on: input.endsOn, status: "open" });
  if (error) throw error;
}
export async function closeFiscalYear(schoolId: string, fiscalYearId: string) {
  const { error } = await db().rpc("close_fiscal_year", { p_school_id: schoolId, p_fiscal_year_id: fiscalYearId });
  if (error) throw error;
}
export async function listJournalEntries(schoolId: string): Promise<JournalEntry[]> {
  const pageSize = 500;
  const rows: JournalEntry[] = [];
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await db().from("journal_entries")
      .select("id,entry_number,entry_date,voucher_type,reference,description,status,total_debit,total_credit,fiscal_year_id")
      .eq("school_id", schoolId)
      .order("entry_date", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    const page = (data ?? []) as JournalEntry[];
    rows.push(...page);
    if (page.length < pageSize) break;
  }
  return rows;
}
export async function listJournalLines(schoolId: string, journalEntryIds: string[]): Promise<JournalLine[]> {
  if (journalEntryIds.length === 0) return [];
  const pageSize = 1000;
  const rows: JournalLine[] = [];
  // Keep each IN filter small enough for PostgREST URLs and scope lines to the entries loaded above.
  for (let start = 0; start < journalEntryIds.length; start += 100) {
    const entryIds = journalEntryIds.slice(start, start + 100);
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await db().from("journal_lines")
        .select("id,journal_entry_id,account_id,line_description,debit,credit")
        .eq("school_id", schoolId)
        .in("journal_entry_id", entryIds)
        .order("id")
        .range(offset, offset + pageSize - 1);
      if (error) throw error;
      const page = (data ?? []) as JournalLine[];
      rows.push(...page);
      if (page.length < pageSize) break;
    }
  }
  return rows;
}
export async function createVoucher(input: {
  schoolId: string; date: string; type: JournalEntry["voucher_type"]; reference: string; description: string;
  lines: { accountId: string; description: string; debit: number; credit: number }[];
}) {
  if (!input.description.trim() || input.lines.length < 2) throw new Error("Enter a description and at least two journal lines.");
  let debitTotal = 0;
  let creditTotal = 0;
  for (const line of input.lines) {
    if (!line.accountId || !Number.isFinite(line.debit) || !Number.isFinite(line.credit) || line.debit < 0 || line.credit < 0 || ((line.debit > 0) === (line.credit > 0))) {
      throw new Error("Each journal line must select an account and contain either a positive debit or a positive credit.");
    }
    debitTotal += line.debit;
    creditTotal += line.credit;
  }
  if (debitTotal <= 0 || Math.round(debitTotal * 100) !== Math.round(creditTotal * 100)) throw new Error("Total debit and credit must be equal and greater than zero.");
  const { data, error } = await db().rpc("create_journal_entry", {
    p_school_id: input.schoolId, p_entry_date: input.date, p_voucher_type: input.type,
    p_reference: input.reference.trim() || null, p_description: input.description.trim(),
    p_lines: input.lines.map(line => ({
      account_id: line.accountId, description: line.description.trim() || input.description.trim(),
      debit: line.debit, credit: line.credit,
    })),
  });
  if (error) throw error;
  return data as string;
}
export async function postVoucher(schoolId: string, entryId: string) {
  const { error } = await db().rpc("post_journal_entry", { p_school_id: schoolId, p_entry_id: entryId });
  if (error) throw error;
}
export async function listBankAccounts(schoolId: string): Promise<BankAccount[]> {
  const { data, error } = await db().from("bank_accounts").select("id,account_id,name,bank_name,account_number_masked,branch_name,opening_balance,is_active").eq("school_id", schoolId).order("name");
  if (error) throw error;
  return (data ?? []) as BankAccount[];
}
export async function createBankAccount(input: { schoolId: string; accountId: string; name: string; bankName: string; accountNumber: string; branchName: string; openingBalance: number }) {
  if (!input.accountId || !input.name.trim() || !Number.isFinite(input.openingBalance)) throw new Error("Choose a ledger account and enter valid bank account details.");
  const { error } = await db().rpc("create_bank_account", {
    p_school_id: input.schoolId, p_account_id: input.accountId, p_name: input.name.trim(),
    p_bank_name: input.bankName.trim() || null, p_account_number: input.accountNumber.trim() || null,
    p_branch_name: input.branchName.trim() || null, p_opening_balance: input.openingBalance,
  });
  if (error) throw error;
}
export async function listBankStatementLines(schoolId: string): Promise<BankStatementLine[]> {
  const { data, error } = await db().from("bank_statement_lines").select("id,bank_account_id,transaction_date,description,reference,amount,matched_journal_line_id,matched_at").eq("school_id", schoolId).order("transaction_date", { ascending: false }).limit(500);
  if (error) throw error;
  return (data ?? []) as BankStatementLine[];
}
export async function addBankStatementLine(input: { schoolId: string; bankAccountId: string; date: string; description: string; reference: string; amount: number }) {
  if (!input.bankAccountId || !input.description.trim() || !Number.isFinite(input.amount) || input.amount === 0) throw new Error("Enter a bank account, description and non-zero amount.");
  const { error } = await db().from("bank_statement_lines").insert({ school_id: input.schoolId, bank_account_id: input.bankAccountId, transaction_date: input.date, description: input.description.trim(), reference: input.reference.trim() || null, amount: input.amount });
  if (error) throw error;
}
export async function reconcileBankLine(schoolId: string, statementLineId: string, journalLineId: string) {
  const { error } = await db().rpc("reconcile_statement_line", { p_school_id: schoolId, p_statement_line_id: statementLineId, p_journal_line_id: journalLineId });
  if (error) throw error;
}

export interface AccountStudent { id: string; student_code: string; first_name: string; last_name: string | null; status: string; }
export interface AccountInvoice { id: string; invoice_number: string; student_id: string; total_amount: number; discount: number; status: string; }
export interface FeeConcession { id: string; invoice_id: string; student_id: string; requested_amount: number; approved_amount: number | null; reason: string; status: string; review_note: string | null; created_at: string; }
export async function listAccountStudents(schoolId: string, offset = 0, limit = 500): Promise<AccountStudent[]> {
  const { data, error } = await db().rpc("list_billing_students", {
    p_school_id: schoolId, p_limit: limit, p_offset: offset,
  });
  if (error) throw error;
  return (data ?? []) as AccountStudent[];
}
export async function listAccountInvoices(schoolId: string): Promise<AccountInvoice[]> {
  const { data, error } = await db().from("fee_invoices")
    .select("id,invoice_number,student_id,total_amount,discount,status").eq("school_id",schoolId).order("invoice_date",{ascending:false}).limit(1000);
  if(error) throw error;
  return (data ?? []) as AccountInvoice[];
}
export async function listFeeConcessions(schoolId: string): Promise<FeeConcession[]> {
  const { data, error } = await db().from("fee_concessions")
    .select("id,invoice_id,student_id,requested_amount,approved_amount,reason,status,review_note,created_at").eq("school_id",schoolId).order("created_at",{ascending:false}).limit(500);
  if(error) throw error;
  return (data ?? []) as FeeConcession[];
}
export async function requestFeeConcession(input:{schoolId:string;invoiceId:string;studentId:string;amount:number;reason:string}) {
  if(!input.invoiceId||!input.studentId||!Number.isFinite(input.amount)||input.amount<=0||input.reason.trim().length<5) throw new Error("Choose an invoice, enter a positive concession amount and explain the reason.");
  const {error}=await db().from("fee_concessions").insert({school_id:input.schoolId,invoice_id:input.invoiceId,student_id:input.studentId,requested_amount:input.amount,reason:input.reason.trim()});
  if(error) throw error;
}
export async function reviewFeeConcession(input:{schoolId:string;concessionId:string;decision:"approved"|"rejected";approvedAmount:number;note:string}) {
  const {error}=await db().rpc("review_fee_concession",{p_school_id:input.schoolId,p_concession_id:input.concessionId,p_decision:input.decision,p_approved_amount:input.decision==="approved"?input.approvedAmount:null,p_review_note:input.note.trim()||null});
  if(error) throw error;
}
export async function createGroupInvoices(input:{schoolId:string;studentIds:string[];description:string;amount:number;discount:number;dueDate:string}) {
  if(input.studentIds.length===0||input.studentIds.length>500||!input.description.trim()||!Number.isFinite(input.amount)||input.amount<=0||!Number.isFinite(input.discount)||input.discount<0||input.discount>=input.amount) throw new Error("Select students and enter a valid description, amount and discount.");
  const {data,error}=await db().rpc("create_group_fee_invoices",{p_school_id:input.schoolId,p_student_ids:input.studentIds,p_description:input.description.trim(),p_amount:input.amount,p_discount:input.discount,p_due_date:input.dueDate||null});
  if(error) throw error;
  return Number(data??0);
}
