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
  const { data, error } = await db().from("journal_entries").select("id,entry_number,entry_date,voucher_type,reference,description,status,total_debit,total_credit,fiscal_year_id").eq("school_id", schoolId).order("entry_date", { ascending: false }).limit(500);
  if (error) throw error;
  return (data ?? []) as JournalEntry[];
}
export async function listJournalLines(schoolId: string): Promise<JournalLine[]> {
  const { data, error } = await db().from("journal_lines").select("id,journal_entry_id,account_id,line_description,debit,credit").eq("school_id", schoolId).limit(5000);
  if (error) throw error;
  return (data ?? []) as JournalLine[];
}
export async function createVoucher(input: { schoolId: string; date: string; type: JournalEntry["voucher_type"]; reference: string; description: string; debitAccountId: string; creditAccountId: string; amount: number }) {
  if (!Number.isFinite(input.amount) || input.amount <= 0 || !input.debitAccountId || !input.creditAccountId || input.debitAccountId === input.creditAccountId) throw new Error("Choose two different accounts and enter a positive amount.");
  const { data, error } = await db().rpc("create_journal_entry", {
    p_school_id: input.schoolId, p_entry_date: input.date, p_voucher_type: input.type,
    p_reference: input.reference.trim() || null, p_description: input.description.trim(),
    p_lines: [
      { account_id: input.debitAccountId, description: input.description.trim(), debit: input.amount, credit: 0 },
      { account_id: input.creditAccountId, description: input.description.trim(), debit: 0, credit: input.amount },
    ],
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
  const masked = input.accountNumber.trim() ? "••••" + input.accountNumber.trim().slice(-4) : null;
  const { error } = await db().from("bank_accounts").insert({ school_id: input.schoolId, account_id: input.accountId, name: input.name.trim(), bank_name: input.bankName.trim() || null, account_number_masked: masked, branch_name: input.branchName.trim() || null, opening_balance: input.openingBalance });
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
