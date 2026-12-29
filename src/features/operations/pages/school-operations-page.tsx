import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, BookOpen, CalendarCheck, CheckCircle2, CircleDollarSign, Receipt, RefreshCw, Wallet, Search } from "lucide-react";
import {
  createFeeCategory, createFeeInvoice, createFeeStructure, createSchoolExpense,
  listAttendance, listFeeCategories, listFeeInvoices, listFeePayments, listFeeStructures,
  listOperationsEnrollments, listOperationsStudents, listSchoolExpenses, listPaymentAllocations, recordFeePayment,
  saveAttendance, type AttendanceStatus, type FeeCategory, type FeeInvoice, type FeePayment,
  type FeeStructure, type OperationsEnrollment, type OperationsStudent, type SchoolExpense, type FeeAllocation,
} from "@/features/operations/api/school-operations-api";
import { listAcademicClasses, listAcademicSections, listAcademicSessions, type AcademicClass, type AcademicSection, type AcademicSession } from "@/features/academic/api/academic-api";

type OperationsTab = "accounts" | "attendance" | "fees" | "invoices" | "payments" | "expenses";
const today = () => new Date().toLocaleDateString("en-CA");
const money = (value: number) => new Intl.NumberFormat("en-BD", { style: "currency", currency: "BDT", maximumFractionDigits: 0 }).format(value);
const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const buttonClass = "inline-flex items-center justify-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";
const secondaryButtonClass = "inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50";
const statusLabels: Record<AttendanceStatus, string> = { present: "Present", absent: "Absent", late: "Late", leave: "Leave" };

export default function SchoolOperationsPage({ schoolId, initialTab = "attendance" }: { schoolId: string; initialTab?: OperationsTab }) {
  const [tab, setTab] = useState<OperationsTab>(initialTab);
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [sections, setSections] = useState<AcademicSection[]>([]);
  const [students, setStudents] = useState<OperationsStudent[]>([]);
  const [enrollments, setEnrollments] = useState<OperationsEnrollment[]>([]);
  const [categories, setCategories] = useState<FeeCategory[]>([]);
  const [structures, setStructures] = useState<FeeStructure[]>([]);
  const [invoices, setInvoices] = useState<FeeInvoice[]>([]);
  const [payments, setPayments] = useState<FeePayment[]>([]);
  const [allocations, setAllocations] = useState<FeeAllocation[]>([]);
  const [expenses, setExpenses] = useState<SchoolExpense[]>([]);
  const [attendance, setAttendance] = useState<Record<string, AttendanceStatus>>({});
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceRefreshKey, setAttendanceRefreshKey] = useState(0);
  const [studentSearch, setStudentSearch] = useState("");
  const [date, setDate] = useState(today());
  const [sessionId, setSessionId] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [feeCategoryId, setFeeCategoryId] = useState("");
  const [feeClassId, setFeeClassId] = useState("");
  const [feeAmount, setFeeAmount] = useState("");
  const [invoiceStudentId, setInvoiceStudentId] = useState("");
  const [invoiceDescription, setInvoiceDescription] = useState("");
  const [invoiceAmount, setInvoiceAmount] = useState("");
  const [invoiceDiscount, setInvoiceDiscount] = useState("0");
  const [invoiceDueDate, setInvoiceDueDate] = useState(today());
  const [paymentInvoiceId, setPaymentInvoiceId] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentReference, setPaymentReference] = useState("");
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDate, setExpenseDate] = useState(today());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const classSections = useMemo(() => sections.filter((item) => item.class_id === classId), [sections, classId]);
  const studentMap = useMemo(() => new Map(students.map((student) => [student.id, student])), [students]);
  const classMap = useMemo(() => new Map(classes.map((item) => [item.id, item.name])), [classes]);
  const categoryMap = useMemo(() => new Map(categories.map((item) => [item.id, item.name])), [categories]);
  const enrollmentRows = useMemo(() => enrollments.filter((item) => item.session_id === sessionId && item.class_id === classId && (!sectionId || item.section_id === sectionId)), [enrollments, sessionId, classId, sectionId]);
  const visibleEnrollmentRows = useMemo(() => {
    const term = studentSearch.trim().toLowerCase();
    if (!term) return enrollmentRows;
    return enrollmentRows.filter((item) => {
      const student = studentMap.get(item.student_id);
      return [student?.first_name, student?.last_name, student?.student_code, item.roll_number]
        .some((value) => String(value ?? "").toLowerCase().includes(term));
    });
  }, [enrollmentRows, studentSearch, studentMap]);
  const attendanceCounts = useMemo(() => ({
    present: enrollmentRows.filter((item) => attendance[item.student_id] === "present").length,
    absent: enrollmentRows.filter((item) => attendance[item.student_id] === "absent").length,
    late: enrollmentRows.filter((item) => attendance[item.student_id] === "late").length,
    leave: enrollmentRows.filter((item) => attendance[item.student_id] === "leave").length,
    unmarked: enrollmentRows.filter((item) => !attendance[item.student_id]).length,
  }), [enrollmentRows, attendance]);
  const attendanceOnly = initialTab === "attendance";
  const selectedInvoice = invoices.find((item) => item.id === paymentInvoiceId);
  const invoiceBalance = (invoice: FeeInvoice) => Math.max(0, Number(invoice.total_amount) - allocations.filter((item) => item.invoice_id === invoice.id).reduce((sum, item) => sum + Number(item.amount), 0));
  const paymentBalance = selectedInvoice ? invoiceBalance(selectedInvoice) : 0;
  const collectedTotal = payments.filter((item) => item.status === "completed").reduce((sum, item) => sum + Number(item.amount), 0);
  const expenseTotal = expenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const outstandingTotal = invoices.reduce((sum, item) => sum + invoiceBalance(item), 0);

  const loadAll = useCallback(async () => {
    if (!schoolId) return;
    try {
      const [sessionRows, classRows, sectionRows, studentRows, enrollmentRowsResult] = await Promise.all([
        listAcademicSessions(schoolId), listAcademicClasses(schoolId), listAcademicSections(schoolId),
        listOperationsStudents(schoolId), listOperationsEnrollments(schoolId),
      ]);
      setSessions(sessionRows);
      setClasses(classRows);
      setSections(sectionRows);
      setStudents(studentRows);
      setEnrollments(enrollmentRowsResult);
      const currentSession = sessionRows.find((item) => item.is_active) ?? sessionRows[0];
      setSessionId((current) => sessionRows.some((item) => item.id === current) ? current : currentSession?.id ?? "");
      setClassId((current) => classRows.some((item) => item.id === current) ? current : classRows[0]?.id ?? "");
      if (!attendanceOnly) {
        const [categoryRows, structureRows, invoiceRows, paymentRows, allocationRows, expenseRows] = await Promise.all([
          listFeeCategories(schoolId), listFeeStructures(schoolId), listFeeInvoices(schoolId),
          listFeePayments(schoolId), listPaymentAllocations(schoolId), listSchoolExpenses(schoolId),
        ]);
        setCategories(categoryRows);
        setStructures(structureRows);
        setInvoices(invoiceRows);
        setPayments(paymentRows);
        setAllocations(allocationRows);
        setExpenses(expenseRows);
        setFeeCategoryId((current) => categoryRows.some((item) => item.id === current) ? current : categoryRows[0]?.id ?? "");
        setFeeClassId((current) => classRows.some((item) => item.id === current) ? current : classRows[0]?.id ?? "");
        setInvoiceStudentId((current) => studentRows.some((item) => item.id === current) ? current : studentRows[0]?.id ?? "");
        setPaymentInvoiceId((current) => invoiceRows.some((item) => item.id === current && item.status !== "paid") ? current : invoiceRows.find((item) => item.status !== "paid")?.id ?? "");
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load school operations.");
    } finally {
      setLoading(false);
    }
  }, [schoolId, attendanceOnly]);

  // This effect synchronizes the workspace with remote school-operation data.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void loadAll(); }, [loadAll]);

  useEffect(() => {
    let cancelled = false;
    if (!schoolId || !sessionId || !date) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clear marks when the selected session/date is unavailable.
      setAttendance({});
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stop the prior date loading state.
      setAttendanceLoading(false);
      return () => { cancelled = true; };
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- avoid displaying marks from the previously selected date.
    setAttendance({});
    // eslint-disable-next-line react-hooks/set-state-in-effect -- show the date-specific loading state immediately.
    setAttendanceLoading(true);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- clear a prior date lookup error before fetching the new date.
    setError("");
    async function loadDay() {
      try {
        const records = await listAttendance(schoolId, sessionId, date);
        if (!cancelled) setAttendance(Object.fromEntries(records.map((record) => [record.student_id, record.status])));
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof Error ? loadError.message : "Unable to load attendance.");
      } finally {
        if (!cancelled) setAttendanceLoading(false);
      }
    }
    void loadDay();
    return () => { cancelled = true; };
  }, [schoolId, sessionId, date, attendanceRefreshKey]);

  async function runSave(action: () => Promise<void>, successMessage: string) {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(successMessage);
      if (attendanceOnly) {
        const records = await listAttendance(schoolId, sessionId, date);
        setAttendance(Object.fromEntries(records.map((record) => [record.student_id, record.status])));
      } else {
        await loadAll();
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The operation could not be completed.");
    } finally {
      setSaving(false);
    }
  }

  function setAllAttendance(status: AttendanceStatus) {
    setAttendance((current) => ({ ...current, ...Object.fromEntries(visibleEnrollmentRows.map((item) => [item.student_id, status])) }));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{attendanceOnly ? "Students / Daily register" : "School operations"}</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">{attendanceOnly ? "Take attendance" : "Attendance & Finance"}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{attendanceOnly ? "Record and review daily attendance by academic session, class and section." : "Manage daily attendance, student fees, collections and expenses."}</p>
        </div>
        <button type="button" className={secondaryButtonClass} onClick={() => { setLoading(true); void (async () => { await loadAll(); if (attendanceOnly) setAttendanceRefreshKey((current) => current + 1); })(); }} disabled={loading || saving}><RefreshCw className="size-4" />Refresh</button>
      </div>

      {!attendanceOnly && <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Fee invoices", value: invoices.length.toLocaleString(), icon: Receipt },
          { label: "Collected", value: money(collectedTotal), icon: Wallet },
          { label: "Invoice outstanding", value: money(outstandingTotal), icon: CircleDollarSign },
          { label: "Recorded expenses", value: money(expenseTotal), icon: BookOpen },
        ].map((item) => {
          const Icon = item.icon;
          return <article key={item.label} className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between"><p className="text-xs font-medium text-muted-foreground">{item.label}</p><Icon className="size-4 text-muted-foreground" /></div><p className="mt-3 text-xl font-semibold tabular-nums">{item.value}</p></article>;
        })}
      </section>}

      {!attendanceOnly && <div className="flex gap-1 overflow-x-auto border-b pb-1">
        {([
          ["accounts", "Accounts"], ["attendance", "Attendance"], ["fees", "Fee setup"], ["invoices", "Invoices"], ["payments", "Payments"], ["expenses", "Expenses"],
        ] as [OperationsTab, string][]).map(([value, label]) => <button key={value} type="button" onClick={() => setTab(value)} className={`shrink-0 rounded-md px-3 py-2 text-sm font-medium ${tab === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>{label}</button>)}
      </div>}

      {error && <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"><AlertCircle className="mt-0.5 size-4 shrink-0" />{error}</p>}
      {notice && <p role="status" className="flex items-center gap-2 rounded-md border border-emerald-600/20 bg-emerald-600/5 p-3 text-sm text-emerald-700"><CheckCircle2 className="size-4" />{notice}</p>}
      {loading ? <p className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">Loading school operations...</p> : (
        <>
          {tab === "accounts" && <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"><div><h3 className="font-semibold">Accounts overview</h3><p className="mt-1 text-sm text-muted-foreground">Current fee collection and expense position for this school.</p></div><div className="grid gap-3 sm:grid-cols-3"><div className="rounded-md bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Payments recorded</p><p className="mt-2 text-xl font-semibold tabular-nums">{money(collectedTotal)}</p></div><div className="rounded-md bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Outstanding invoices</p><p className="mt-2 text-xl font-semibold tabular-nums">{money(outstandingTotal)}</p></div><div className="rounded-md bg-muted/50 p-4"><p className="text-xs text-muted-foreground">Expenses recorded</p><p className="mt-2 text-xl font-semibold tabular-nums">{money(expenseTotal)}</p></div></div><div className="overflow-x-auto rounded-md border"><table className="w-full text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Invoice</th><th className="px-3 py-3">Student</th><th className="px-3 py-3 text-right">Invoice total</th><th className="px-3 py-3 text-right">Balance due</th><th className="px-3 py-3">Status</th></tr></thead><tbody className="divide-y">{invoices.map((item) => { const student = studentMap.get(item.student_id); const balance = invoiceBalance(item); return <tr key={item.id}><td className="px-3 py-3 font-medium">{item.invoice_number}</td><td className="px-3 py-3">{student ? student.first_name + " " + (student.last_name ?? "") : "—"}</td><td className="px-3 py-3 text-right tabular-nums">{money(Number(item.total_amount))}</td><td className="px-3 py-3 text-right tabular-nums">{money(balance)}</td><td className="px-3 py-3 capitalize">{balance === 0 ? "Paid" : balance < Number(item.total_amount) ? "Partial" : item.status}</td></tr>; })}{invoices.length === 0 && <tr><td colSpan={5} className="p-5 text-center text-muted-foreground">No invoices available.</td></tr>}</tbody></table></div></section>}

          {tab === "attendance" && <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h3 className="font-semibold">Daily attendance register</h3><p className="mt-1 text-sm text-muted-foreground">Choose a session, class and date, then mark each student's status.</p></div>
              <span className="rounded-full border bg-muted/40 px-3 py-1 text-xs font-medium">{enrollmentRows.length} students</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <label className="space-y-1 text-xs font-medium text-muted-foreground">Academic session<select className={fieldClass} value={sessionId} onChange={(event) => setSessionId(event.target.value)} disabled={!sessions.length}><option value="">Select session</option>{sessions.map((item) => <option key={item.id} value={item.id}>{item.name}{item.is_active ? " · Active" : ""}</option>)}</select></label>
              <label className="space-y-1 text-xs font-medium text-muted-foreground">Class<select className={fieldClass} value={classId} onChange={(event) => { setClassId(event.target.value); setSectionId(""); }} disabled={!classes.length}><option value="">Select class</option>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              <label className="space-y-1 text-xs font-medium text-muted-foreground">Section<select className={fieldClass} value={sectionId} onChange={(event) => setSectionId(event.target.value)}><option value="">All sections</option>{classSections.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
              <label className="space-y-1 text-xs font-medium text-muted-foreground">Attendance date<input className={fieldClass} type="date" value={date} max={today()} onChange={(event) => setDate(event.target.value)} /></label>
            </div>

            <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
              {([
                ["Present", attendanceCounts.present, "text-emerald-700"],
                ["Absent", attendanceCounts.absent, "text-destructive"],
                ["Late", attendanceCounts.late, "text-amber-700"],
                ["On leave", attendanceCounts.leave, "text-sky-700"],
              ] as [string, number, string][]).map(([label, value, color]) => <div key={label} className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 text-xl font-semibold tabular-nums ${color}`}>{value}</p></div>)}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-sm font-medium">{attendanceCounts.unmarked} not marked</p><p className="text-xs text-muted-foreground">Bulk actions apply to the currently visible student list.</p></div>
              <div className="flex flex-wrap gap-2">
                {(["present","absent","late","leave"] as AttendanceStatus[]).map((status) => <button key={status} type="button" className={secondaryButtonClass} onClick={() => setAllAttendance(status)} disabled={attendanceLoading || visibleEnrollmentRows.length === 0}>All {statusLabels[status].toLowerCase()}</button>)}
              </div>
            </div>

            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input className={`${fieldClass} pl-9`} value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} placeholder="Search by student name, ID or roll..." aria-label="Search students" />
            </label>

            {attendanceLoading ? <div className="rounded-md border bg-muted/20 p-8 text-center text-sm text-muted-foreground">Loading attendance for selected date...</div> : enrollmentRows.length === 0 ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">{!sessionId || !classId ? "Select an academic session and class to view students." : "No active enrollments found for this session and class."}</p> : visibleEnrollmentRows.length === 0 ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">No students match your search.</p> : <div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[620px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Student</th><th className="px-3 py-3">Roll</th><th className="px-3 py-3">Attendance status</th></tr></thead><tbody className="divide-y">{visibleEnrollmentRows.map((enrollment) => { const student = studentMap.get(enrollment.student_id); return <tr key={enrollment.id} className="hover:bg-muted/30"><td className="px-3 py-3"><p className="font-medium">{student ? [student.first_name, student.last_name].filter(Boolean).join(" ") : "Student record"}</p><p className="text-xs text-muted-foreground">{student?.student_code ?? "—"}</p></td><td className="px-3 py-3 tabular-nums">{enrollment.roll_number ?? "—"}</td><td className="px-3 py-3"><select aria-label={`Attendance for ${student?.first_name ?? "student"}`} className={`${fieldClass} min-w-36 max-w-48`} value={attendance[enrollment.student_id] ?? ""} disabled={attendanceLoading || saving} onChange={(event) => setAttendance((current) => ({ ...current, [enrollment.student_id]: event.target.value as AttendanceStatus }))}><option value="">Not marked</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></td></tr>; })}</tbody></table></div>}

            <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">Review all statuses before saving. Unmarked students will not be submitted.</p>
              <button type="button" className={buttonClass} disabled={saving || attendanceLoading || !sessionId || !classId || enrollmentRows.length === 0 || attendanceCounts.unmarked > 0} onClick={() => void runSave(() => saveAttendance({ schoolId, sessionId, date, records: enrollmentRows.map((item) => ({ studentId: item.student_id, status: attendance[item.student_id] as AttendanceStatus })) }), "Attendance saved successfully.")}><CalendarCheck className="size-4" />{saving ? "Saving..." : "Save attendance"}</button>
            </div>
          </section>}

          {tab === "fees" && <div className="grid gap-4 xl:grid-cols-2">
            <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"><div><h3 className="font-semibold">Fee categories</h3><p className="mt-1 text-sm text-muted-foreground">Create reusable fee types such as tuition, admission or examination.</p></div><form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); if (categoryName.trim()) void runSave(async () => { await createFeeCategory(schoolId, categoryName); setCategoryName(""); }, "Fee category created."); }}><input className={fieldClass} placeholder="e.g. Monthly tuition" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} /><button className={buttonClass} disabled={saving || !categoryName.trim()}>Add</button></form><div className="divide-y rounded-md border">{categories.map((item) => <div key={item.id} className="px-3 py-2.5 text-sm">{item.name}</div>)}{categories.length === 0 && <p className="p-4 text-sm text-muted-foreground">No fee categories yet.</p>}</div></section>
            <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"><div><h3 className="font-semibold">Class fee structure</h3><p className="mt-1 text-sm text-muted-foreground">Set the amount charged for a fee category in each class.</p></div><form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void runSave(() => createFeeStructure({ schoolId, categoryId: feeCategoryId, classId: feeClassId, amount: Number(feeAmount) }), "Fee structure saved."); setFeeAmount(""); }}><label className="block space-y-1 text-xs font-medium text-muted-foreground">Fee category<select className={fieldClass} value={feeCategoryId} onChange={(event) => setFeeCategoryId(event.target.value)}>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="block space-y-1 text-xs font-medium text-muted-foreground">Class<select className={fieldClass} value={feeClassId} onChange={(event) => setFeeClassId(event.target.value)}>{classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="block space-y-1 text-xs font-medium text-muted-foreground">Amount (BDT)<input className={fieldClass} type="number" min="0" step="0.01" required value={feeAmount} onChange={(event) => setFeeAmount(event.target.value)} placeholder="0.00" /></label><button className={buttonClass} disabled={saving || !feeCategoryId || !feeClassId || !feeAmount || Number(feeAmount) < 0}>Save fee structure</button></form><div className="overflow-x-auto rounded-md border"><table className="w-full text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-2">Class</th><th className="px-3 py-2">Category</th><th className="px-3 py-2 text-right">Amount</th></tr></thead><tbody className="divide-y">{structures.map((item) => <tr key={item.id}><td className="px-3 py-2">{classMap.get(item.class_id) ?? "—"}</td><td className="px-3 py-2">{categoryMap.get(item.fee_category_id) ?? "—"}</td><td className="px-3 py-2 text-right tabular-nums">{money(Number(item.amount))}</td></tr>)}</tbody></table></div></section>
          </div>}

          {tab === "invoices" && <div className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"><div><h3 className="font-semibold">Create student invoice</h3><p className="mt-1 text-sm text-muted-foreground">Issue a fee invoice to one student. Payments can be collected from the Payments tab.</p></div><form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" onSubmit={(event) => { event.preventDefault(); void runSave(() => createFeeInvoice({ schoolId, studentId: invoiceStudentId, description: invoiceDescription, amount: Number(invoiceAmount), discount: Number(invoiceDiscount), dueDate: invoiceDueDate }), "Invoice created successfully."); setInvoiceDescription(""); setInvoiceAmount(""); setInvoiceDiscount("0"); }}><label className="space-y-1 text-xs font-medium text-muted-foreground xl:col-span-2">Student<select className={fieldClass} value={invoiceStudentId} onChange={(event) => setInvoiceStudentId(event.target.value)}>{students.map((item) => <option key={item.id} value={item.id}>{item.first_name} {item.last_name ?? ""} · {item.student_code}</option>)}</select></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Description<input className={fieldClass} required value={invoiceDescription} onChange={(event) => setInvoiceDescription(event.target.value)} placeholder="Monthly tuition" /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Amount (BDT)<input className={fieldClass} type="number" min="0.01" step="0.01" required value={invoiceAmount} onChange={(event) => setInvoiceAmount(event.target.value)} /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Discount (BDT)<input className={fieldClass} type="number" min="0" step="0.01" value={invoiceDiscount} onChange={(event) => setInvoiceDiscount(event.target.value)} /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Due date<input className={fieldClass} type="date" value={invoiceDueDate} onChange={(event) => setInvoiceDueDate(event.target.value)} /></label><div className="flex items-end"><button className={buttonClass} disabled={saving || !invoiceStudentId || !invoiceDescription.trim() || Number(invoiceAmount) <= 0 || Number(invoiceDiscount) < 0 || Number(invoiceDiscount) > Number(invoiceAmount)}>Create invoice</button></div></form><div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[680px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Invoice</th><th className="px-3 py-3">Student</th><th className="px-3 py-3">Due date</th><th className="px-3 py-3 text-right">Total</th><th className="px-3 py-3">Status</th></tr></thead><tbody className="divide-y">{invoices.map((item) => { const student = studentMap.get(item.student_id); return <tr key={item.id}><td className="px-3 py-3 font-medium">{item.invoice_number}</td><td className="px-3 py-3">{student ? `${student.first_name} ${student.last_name ?? ""}` : "—"}</td><td className="px-3 py-3">{item.due_date ?? "—"}</td><td className="px-3 py-3 text-right tabular-nums">{money(Number(item.total_amount))}</td><td className="px-3 py-3"><span className="rounded-full border px-2 py-1 text-xs capitalize">{item.status}</span></td></tr>; })}{invoices.length === 0 && <tr><td colSpan={5} className="p-5 text-center text-muted-foreground">No invoices created yet.</td></tr>}</tbody></table></div></div>}

          {tab === "payments" && <div className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"><div><h3 className="font-semibold">Collect a payment</h3><p className="mt-1 text-sm text-muted-foreground">Record a payment against an outstanding student invoice.</p></div><form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" onSubmit={(event) => { event.preventDefault(); if (!selectedInvoice) return; void runSave(() => recordFeePayment({ schoolId, studentId: selectedInvoice.student_id, invoiceId: selectedInvoice.id, amount: Number(paymentAmount), method: paymentMethod, reference: paymentReference }), "Payment recorded and allocated to invoice."); setPaymentAmount(""); setPaymentReference(""); }}><label className="space-y-1 text-xs font-medium text-muted-foreground xl:col-span-2">Outstanding invoice<select className={fieldClass} value={paymentInvoiceId} onChange={(event) => setPaymentInvoiceId(event.target.value)}>{invoices.filter((item) => invoiceBalance(item) > 0).map((item) => { const student = studentMap.get(item.student_id); return <option key={item.id} value={item.id}>{item.invoice_number} · {student?.first_name ?? "Student"} · {money(Number(item.total_amount))}</option>; })}</select></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Payment amount (BDT)<input className={fieldClass} type="number" min="0.01" max={paymentBalance} step="0.01" required value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Payment method<select className={fieldClass} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="mobile_banking">Mobile banking</option><option value="cheque">Cheque</option><option value="card">Card</option></select></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Transaction reference<input className={fieldClass} value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} placeholder="Optional reference" /></label><div className="flex items-end justify-between gap-3 xl:col-span-4"><p className="text-sm text-muted-foreground">Selected invoice balance: <strong className="text-foreground">{money(paymentBalance)}</strong></p><button className={buttonClass} disabled={saving || !selectedInvoice || Number(paymentAmount) <= 0 || Number(paymentAmount) > paymentBalance}>Record payment</button></div></form><div className="overflow-x-auto rounded-md border"><table className="w-full min-w-[600px] text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Date</th><th className="px-3 py-3">Student</th><th className="px-3 py-3">Method</th><th className="px-3 py-3">Reference</th><th className="px-3 py-3 text-right">Amount</th></tr></thead><tbody className="divide-y">{payments.map((item) => { const student = studentMap.get(item.student_id); return <tr key={item.id}><td className="px-3 py-3">{new Date(item.payment_date).toLocaleDateString()}</td><td className="px-3 py-3">{student ? `${student.first_name} ${student.last_name ?? ""}` : "—"}</td><td className="px-3 py-3 capitalize">{(item.payment_method ?? "—").replace("_", " ")}</td><td className="px-3 py-3">{item.transaction_reference ?? "—"}</td><td className="px-3 py-3 text-right tabular-nums">{money(Number(item.amount))}</td></tr>; })}</tbody></table></div></div>}

          {tab === "expenses" && <div className="space-y-4 rounded-lg border bg-card p-4 sm:p-5"><div><h3 className="font-semibold">School expenses</h3><p className="mt-1 text-sm text-muted-foreground">Record operational expenses and review the expense register.</p></div><form className="grid gap-3 sm:grid-cols-3" onSubmit={(event) => { event.preventDefault(); void runSave(() => createSchoolExpense({ schoolId, description: expenseDescription, amount: Number(expenseAmount), date: expenseDate }), "Expense recorded successfully."); setExpenseDescription(""); setExpenseAmount(""); }}><label className="space-y-1 text-xs font-medium text-muted-foreground sm:col-span-1">Description<input className={fieldClass} required value={expenseDescription} onChange={(event) => setExpenseDescription(event.target.value)} placeholder="Electricity bill" /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Amount (BDT)<input className={fieldClass} type="number" min="0.01" step="0.01" required value={expenseAmount} onChange={(event) => setExpenseAmount(event.target.value)} /></label><label className="space-y-1 text-xs font-medium text-muted-foreground">Expense date<input className={fieldClass} type="date" required value={expenseDate} onChange={(event) => setExpenseDate(event.target.value)} /></label><div className="sm:col-span-3"><button className={buttonClass} disabled={saving || !expenseDescription.trim() || Number(expenseAmount) <= 0}>Save expense</button></div></form><div className="overflow-x-auto rounded-md border"><table className="w-full text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3">Date</th><th className="px-3 py-3">Description</th><th className="px-3 py-3 text-right">Amount</th></tr></thead><tbody className="divide-y">{expenses.map((item) => <tr key={item.id}><td className="px-3 py-3">{item.expense_date}</td><td className="px-3 py-3">{item.description}</td><td className="px-3 py-3 text-right tabular-nums">{money(Number(item.amount))}</td></tr>)}{expenses.length === 0 && <tr><td colSpan={3} className="p-5 text-center text-muted-foreground">No expenses recorded yet.</td></tr>}</tbody></table></div></div>}
        </>
      )}
    </div>
  );
}
