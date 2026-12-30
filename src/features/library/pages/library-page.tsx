import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowDownToLine, BookOpen, CalendarClock, CheckCircle2, CircleAlert, LibraryBig, Plus, RefreshCw, Search, X } from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { useConfirmDialog, usePromptDialog } from "@/components/ui/confirm-dialog-provider";
import { isActiveOverdueLoan, overdueDays } from "@/features/library/library-domain";
import { addLocalCalendarDays, localDateInputValue } from "@/lib/date-only";

type Book = { id: string; isbn: string | null; title: string; author: string | null; publisher: string | null; category: string | null; edition: string | null; publication_year: number | null; language: string | null; shelf_location: string | null; description: string | null; archived_at: string | null };
type Copy = { id: string; book_id: string; accession_no: string; status: string; condition: string; acquired_at: string | null; price: number | null };
type Loan = { id: string; book_copy_id: string; student_id: string; issued_at: string; due_at: string; returned_at: string | null; status: string; renewal_count: number; fine_amount: number };
type Student = { id: string; student_code: string; first_name: string; last_name: string | null; status: string };
type Settings = { loan_period_days: number; max_active_loans: number; renewal_limit: number; fine_per_day: number; grace_days: number };
type BookDraft = { title: string; isbn: string; author: string; publisher: string; category: string; edition: string; publication_year: string; language: string; shelf_location: string; description: string; accession_no: string; copy_count: string };
const emptyBook: BookDraft = { title: "", isbn: "", author: "", publisher: "", category: "", edition: "", publication_year: "", language: "Bangla", shelf_location: "", description: "", accession_no: "", copy_count: "1" };
const defaultSettings: Settings = { loan_period_days: 14, max_active_loans: 3, renewal_limit: 1, fine_per_day: 0, grace_days: 0 };
const inputClass = "h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring";
const labelClass = "block space-y-1.5 text-sm font-medium";
const today = () => localDateInputValue();
const plusDays = (days: number) => addLocalCalendarDays(days);
const csvCell = (value: unknown) => '"' + String(value ?? "").replaceAll('"', '""') + '"';

export default function LibraryPage({ schoolId, pageSlug }: { schoolId: string; pageSlug: string }) {
  const confirmDialog = useConfirmDialog();
  const promptDialog = usePromptDialog();
  const [books, setBooks] = useState<Book[]>([]);
  const [copies, setCopies] = useState<Copy[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [draft, setDraft] = useState<BookDraft>(emptyBook);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState("");
  const [selectedCopy, setSelectedCopy] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true); setError("");
    try {
      const needsCatalogue = pageSlug !== "settings";
      const needsLoans = ["catalogue", "browse-books", "circulation", "patrons", "overdue", "reports"].includes(pageSlug);
      const needsStudents = needsLoans;
      if (needsCatalogue) {
        const [bookResult, copyResult] = await Promise.all([
          supabase.schema("library").from("books").select("id,isbn,title,author,publisher,category,edition,publication_year,language,shelf_location,description,archived_at").eq("school_id", schoolId).is("archived_at", null).order("title").limit(500),
          supabase.schema("library").from("book_copies").select("id,book_id,accession_no,status,condition,acquired_at,price").eq("school_id", schoolId).order("accession_no").limit(1500),
        ]);
        if (bookResult.error) throw bookResult.error;
        if (copyResult.error) throw copyResult.error;
        setBooks((bookResult.data ?? []) as Book[]);
        setCopies((copyResult.data ?? []) as Copy[]);
      } else {
        setBooks([]); setCopies([]);
      }
      if (needsLoans) {
        const { data, error: loanError } = await supabase.schema("library").from("loans").select("id,book_copy_id,student_id,issued_at,due_at,returned_at,status,renewal_count,fine_amount").eq("school_id", schoolId).order("issued_at", { ascending: false }).limit(1000);
        if (loanError) throw loanError;
        setLoans((data ?? []) as Loan[]);
      } else setLoans([]);
      if (pageSlug === "settings") {
        const { data, error: settingsError } = await supabase.schema("library").from("settings").select("loan_period_days,max_active_loans,renewal_limit,fine_per_day,grace_days").eq("school_id", schoolId).maybeSingle();
        if (settingsError) throw settingsError;
        setSettings(data ? data as Settings : defaultSettings);
      }
      if (needsStudents) {
        const { data, error: studentError } = await supabase.schema("library").rpc("get_library_students", { p_school_id: schoolId });
        if (studentError) throw studentError;
        setStudents((data ?? []) as Student[]);
      } else setStudents([]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Library data could not be loaded.");
    } finally { setLoading(false); }
  }, [schoolId, pageSlug]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load starts asynchronous Supabase requests.
  useEffect(() => { void load(); }, [load]);

  const bookById = useMemo(() => new Map<string, Book>(books.map((book): [string, Book] => [book.id, book])), [books]);
  const copyById = useMemo(() => new Map<string, Copy>(copies.map((copy): [string, Copy] => [copy.id, copy])), [copies]);
  const studentById = useMemo(() => new Map<string, Student>(students.map((student): [string, Student] => [student.id, student])), [students]);
  const activeLoans = loans.filter((loan) => loan.status === "issued" && !loan.returned_at);
  const overdueLoans = activeLoans.filter((loan) => isActiveOverdueLoan(loan, today()));
  const availableCopies = copies.filter((copy) => copy.status === "available");
  const filteredBooks = books.filter((book) => {
    const text = [book.title, book.author, book.isbn, book.publisher, book.category, book.shelf_location].join(" ").toLowerCase();
    return text.includes(search.toLowerCase()) && (category === "all" || book.category === category);
  });
  const categories = [...new Set(books.map((book) => book.category).filter((value): value is string => Boolean(value)))].sort();

  function exportCsv(rows: string[][], filename: string) {
    const content = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename; anchor.click(); URL.revokeObjectURL(url);
  }
  function resetBook() { setDraft(emptyBook); setEditingBookId(null); }
  function editBook(book: Book) {
    setEditingBookId(book.id);
    setDraft({ title: book.title, isbn: book.isbn ?? "", author: book.author ?? "", publisher: book.publisher ?? "", category: book.category ?? "", edition: book.edition ?? "", publication_year: book.publication_year ? String(book.publication_year) : "", language: book.language ?? "", shelf_location: book.shelf_location ?? "", description: book.description ?? "", accession_no: "", copy_count: "0" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function saveBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    try {
      const payload = { school_id: schoolId, title: draft.title.trim(), isbn: draft.isbn.trim() || null, author: draft.author.trim() || null, publisher: draft.publisher.trim() || null, category: draft.category.trim() || null, edition: draft.edition.trim() || null, publication_year: draft.publication_year ? Number(draft.publication_year) : null, language: draft.language.trim() || null, shelf_location: draft.shelf_location.trim() || null, description: draft.description.trim() || null };
      if (editingBookId) {
        const { error: updateError } = await supabase.schema("library").from("books").update(payload).eq("id", editingBookId).eq("school_id", schoolId);
        if (updateError) throw updateError;
      } else {
        if (!draft.accession_no.trim()) throw new Error("Enter the first accession number before adding copies.");
        const { error: createError } = await supabase.schema("library").rpc("create_book_with_copies", {
          p_school_id: schoolId, p_title: payload.title, p_isbn: payload.isbn, p_author: payload.author,
          p_publisher: payload.publisher, p_category: payload.category, p_edition: payload.edition,
          p_publication_year: payload.publication_year, p_language: payload.language, p_shelf_location: payload.shelf_location,
          p_description: payload.description, p_accession_prefix: draft.accession_no.trim(),
          p_copy_count: Math.max(1, Math.min(100, Number(draft.copy_count) || 1)),
        });
        if (createError) throw createError;
      }
      setNotice(editingBookId ? "Book details updated." : "Book and copies added to the catalogue.");
      resetBook(); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Book could not be saved."); }
    finally { setSaving(false); }
  }
  async function archiveBook(book: Book) {
    if (!(await confirmDialog({title:"Archive book?",message:"Archive “" + book.title + "”? Existing loan history will be retained.",confirmLabel:"Archive book",destructive:true}))) return;
    const { error: archiveError } = await supabase.schema("library").from("books").update({ archived_at: new Date().toISOString() }).eq("id", book.id).eq("school_id", schoolId);
    if (archiveError) setError(archiveError.message); else { setNotice("Book archived; loan history retained."); await load(); }
  }
  async function issueBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    if (dueDate && dueDate < today()) { setSaving(false); setError("Due date cannot be before the issue date."); return; }
    const { error: issueError } = await supabase.schema("library").rpc("issue_book", { p_school_id: schoolId, p_book_copy_id: selectedCopy, p_student_id: selectedStudent, p_due_at: dueDate || null });
    setSaving(false);
    if (issueError) setError(issueError.message); else { setNotice("Book issued successfully."); setSelectedCopy(""); setSelectedStudent(""); setDueDate(""); await load(); }
  }
  async function returnBook(loan: Loan) {
    setSaving(true); setError(""); setNotice("");
    const { data, error: returnError } = await supabase.schema("library").rpc("return_book", { p_school_id: schoolId, p_loan_id: loan.id });
    setSaving(false);
    if (returnError) setError(returnError.message); else { setNotice("Book returned. Calculated fine: " + Number(data ?? 0).toFixed(2)); await load(); }
  }
  async function renewLoan(loan: Loan) {
    const newDue = await promptDialog({title:"Renew book loan",message:"Choose a new due date later than the current due date.",inputType:"date",defaultValue:plusDays(settings.loan_period_days),required:true,confirmLabel:"Renew loan"});
    if (!newDue) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDue) || newDue <= loan.due_at) { setError("Enter a valid date later than the current due date."); return; }
    setSaving(true); setError(""); setNotice("");
    const { error: renewError } = await supabase.schema("library").rpc("renew_loan", { p_school_id: schoolId, p_loan_id: loan.id, p_due_at: newDue });
    setSaving(false);
    if (renewError) setError(renewError.message); else { setNotice("Loan renewed until " + newDue + "."); await load(); }
  }
  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setNotice("");
    const payload = { school_id: schoolId, loan_period_days: settings.loan_period_days, max_active_loans: settings.max_active_loans, renewal_limit: settings.renewal_limit, fine_per_day: settings.fine_per_day, grace_days: settings.grace_days, updated_at: new Date().toISOString() };
    const { error: saveError } = await supabase.schema("library").from("settings").upsert(payload, { onConflict: "school_id" });
    setSaving(false);
    if (saveError) setError(saveError.message); else setNotice("Library policy settings saved."); 
  }

  const title = ({ "browse-books": "Browse books", catalogue: "Catalogue", circulation: "Circulation", patrons: "Patrons", overdue: "Overdue books", reports: "Library reports", settings: "Library settings" } as Record<string,string>)[pageSlug] ?? "Library";
  const rowsForCsv = loans.map((loan) => { const copy = copyById.get(loan.book_copy_id); const book = copy ? bookById.get(copy.book_id) : undefined; const student = studentById.get(loan.student_id); return [book?.title ?? "", copy?.accession_no ?? "", student ? student.student_code + " - " + student.first_name + " " + (student.last_name ?? "") : "", loan.issued_at, loan.due_at, loan.returned_at ?? "", loan.status, String(loan.fine_amount ?? 0)]; });

  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">Library / {title}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h2><p className="mt-1 text-sm text-muted-foreground">School-scoped catalogue, borrower and circulation records.</p></div><button type="button" onClick={() => void load()} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm hover:bg-muted"><RefreshCw className="size-4"/>Refresh</button></header>
    {error && <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"><CircleAlert className="mt-0.5 size-4 shrink-0"/>{error}</div>}
    {notice && <p role="status" className="rounded-md border bg-muted p-3 text-sm">{notice}</p>}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <article className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>Titles</span><BookOpen className="size-4"/></div><p className="mt-2 text-2xl font-semibold tabular-nums">{books.length}</p></article>
      <article className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>Physical copies</span><LibraryBig className="size-4"/></div><p className="mt-2 text-2xl font-semibold tabular-nums">{copies.length}</p></article>
      <article className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>Available copies</span><CheckCircle2 className="size-4"/></div><p className="mt-2 text-2xl font-semibold tabular-nums">{availableCopies.length}</p></article>
      <article className="rounded-lg border bg-card p-4"><div className="flex items-center justify-between text-xs text-muted-foreground"><span>Currently overdue</span><CalendarClock className="size-4"/></div><p className="mt-2 text-2xl font-semibold tabular-nums">{overdueLoans.length}</p></article>
    </section>
    {loading ? <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">Loading library records...</div> : <>
      {pageSlug === "catalogue" && <form onSubmit={(event) => void saveBook(event)} className="space-y-4 rounded-lg border bg-card p-4 sm:p-5">
        <div className="flex items-center justify-between"><div><h3 className="font-semibold">{editingBookId ? "Edit book details" : "Add a book to catalogue"}</h3><p className="mt-1 text-xs text-muted-foreground">Accession numbers identify physical copies; ISBN is unique within this school.</p></div>{editingBookId && <button type="button" onClick={resetBook} className="rounded-md border p-2" aria-label="Cancel edit"><X className="size-4"/></button>}</div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className={labelClass}>Book title *<input required maxLength={240} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} className={inputClass}/></label>
          <label className={labelClass}>ISBN<input value={draft.isbn} onChange={e=>setDraft({...draft,isbn:e.target.value})} className={inputClass}/></label>
          <label className={labelClass}>Author<input value={draft.author} onChange={e=>setDraft({...draft,author:e.target.value})} className={inputClass}/></label>
          <label className={labelClass}>Publisher<input value={draft.publisher} onChange={e=>setDraft({...draft,publisher:e.target.value})} className={inputClass}/></label>
          <label className={labelClass}>Category<input value={draft.category} onChange={e=>setDraft({...draft,category:e.target.value})} className={inputClass}/></label>
          <label className={labelClass}>Edition<input value={draft.edition} onChange={e=>setDraft({...draft,edition:e.target.value})} className={inputClass}/></label>
          <label className={labelClass}>Publication year<input type="number" min="1000" max="2200" value={draft.publication_year} onChange={e=>setDraft({...draft,publication_year:e.target.value})} className={inputClass}/></label>
          <label className={labelClass}>Language<input value={draft.language} onChange={e=>setDraft({...draft,language:e.target.value})} className={inputClass}/></label>
          <label className={labelClass}>Shelf / rack location<input value={draft.shelf_location} onChange={e=>setDraft({...draft,shelf_location:e.target.value})} className={inputClass}/></label>
          {!editingBookId && <><label className={labelClass}>First accession number *<input required value={draft.accession_no} onChange={e=>setDraft({...draft,accession_no:e.target.value})} placeholder="LIB-0001" className={inputClass}/></label><label className={labelClass}>Number of copies<input type="number" min="1" max="100" value={draft.copy_count} onChange={e=>setDraft({...draft,copy_count:e.target.value})} className={inputClass}/></label></>}
          <label className={labelClass + " sm:col-span-2 lg:col-span-3"}>Description<textarea rows={2} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} className="w-full rounded-md border bg-background px-3 py-2 text-sm"/></label>
        </div>
        <button disabled={saving} className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"><Plus className="size-4"/>{saving ? "Saving..." : editingBookId ? "Save changes" : "Add book and copies"}</button>
      </form>}
      {(pageSlug === "circulation") && <form onSubmit={(event)=>void issueBook(event)} className="grid gap-3 rounded-lg border bg-card p-4 sm:grid-cols-4">
        <label className={labelClass + " sm:col-span-2"}>Borrower (active student)<select required value={selectedStudent} onChange={e=>setSelectedStudent(e.target.value)} className={inputClass}><option value="">Select student...</option>{students.filter(s=>s.status==="active").map(s=><option key={s.id} value={s.id}>{s.student_code} · {s.first_name} {s.last_name ?? ""}</option>)}</select></label>
        <label className={labelClass + " sm:col-span-2"}>Available copy<select required value={selectedCopy} onChange={e=>setSelectedCopy(e.target.value)} className={inputClass}><option value="">Select book copy...</option>{availableCopies.map(copy=><option key={copy.id} value={copy.id}>{bookById.get(copy.book_id)?.title ?? "Book"} · {copy.accession_no}</option>)}</select></label>
        <label className={labelClass}>Due date (optional; uses school policy)<input type="date" min={plusDays(1)} value={dueDate} onChange={e=>setDueDate(e.target.value)} className={inputClass}/></label>
        <div className="flex items-end"><button disabled={saving || !students.length || !availableCopies.length} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-60"><Plus className="size-4"/>Issue book</button></div>
        {!students.length && <p className="text-xs text-muted-foreground sm:col-span-4">Borrower list is unavailable. Confirm the Library Patrons permission and the student directory RPC migration.</p>}
      </form>}
      {(pageSlug === "settings") && <form onSubmit={(event)=>void saveSettings(event)} className="grid max-w-3xl gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 sm:p-5">
        <label className={labelClass}>Loan period (days)<input type="number" min="1" max="365" required value={settings.loan_period_days} onChange={e=>setSettings({...settings,loan_period_days:Number(e.target.value)})} className={inputClass}/></label>
        <label className={labelClass}>Maximum active loans per student<input type="number" min="1" max="50" required value={settings.max_active_loans} onChange={e=>setSettings({...settings,max_active_loans:Number(e.target.value)})} className={inputClass}/></label>
        <label className={labelClass}>Renewal limit<input type="number" min="0" max="10" required value={settings.renewal_limit} onChange={e=>setSettings({...settings,renewal_limit:Number(e.target.value)})} className={inputClass}/></label>
        <label className={labelClass}>Fine per overdue day<input type="number" min="0" step="0.01" required value={settings.fine_per_day} onChange={e=>setSettings({...settings,fine_per_day:Number(e.target.value)})} className={inputClass}/></label>
        <label className={labelClass}>Grace period (days)<input type="number" min="0" max="60" required value={settings.grace_days} onChange={e=>setSettings({...settings,grace_days:Number(e.target.value)})} className={inputClass}/></label>
        <p className="text-xs text-muted-foreground sm:col-span-2">Fine is calculated and recorded on return only; this module does not automatically post money to Accounts.</p>
        <div className="sm:col-span-2"><button disabled={saving} className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">Save library policy</button></div>
      </form>}
      {pageSlug !== "settings" && <section className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h3 className="font-semibold">{pageSlug === "overdue" ? "Overdue loans" : pageSlug === "patrons" ? "Borrower directory" : pageSlug === "reports" ? "Circulation and inventory report" : pageSlug === "circulation" ? "Active and recent loans" : "Book catalogue"}</h3><p className="mt-1 text-xs text-muted-foreground">Live data from this school's Library records.</p></div><div className="flex gap-2"><button type="button" onClick={()=>exportCsv([["Book","Accession","Student","Issued","Due","Returned","Status","Fine"],...rowsForCsv],"library-loans.csv")} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-xs"><ArrowDownToLine className="size-4"/>Export loans</button></div></div>
        <div className="flex flex-wrap gap-2 border-b p-3"><div className="relative min-w-[200px] flex-1"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search books, borrower or accession..." className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm"/></div>{(pageSlug==="browse-books" || pageSlug==="catalogue") && <select value={category} onChange={e=>setCategory(e.target.value)} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="all">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select>}</div>
        {pageSlug === "patrons" ? <div className="divide-y">{students.filter(s=>(s.student_code+" "+s.first_name+" "+(s.last_name??"")).toLowerCase().includes(search.toLowerCase())).map(student=>{const current=activeLoans.filter(l=>l.student_id===student.id).length;return <article key={student.id} className="flex items-center justify-between gap-3 p-4"><div><p className="text-sm font-medium">{student.first_name} {student.last_name??""}</p><p className="mt-1 text-xs text-muted-foreground">{student.student_code} · {student.status}</p></div><span className="rounded-md border px-2 py-1 text-xs">{current} active loans</span></article>})}{!students.length && <p className="p-8 text-center text-sm text-muted-foreground">No borrower records available or permission denied.</p>}</div>
        : pageSlug === "overdue" || pageSlug === "circulation" || pageSlug === "reports" ? <div className="divide-y">{(pageSlug==="overdue"?overdueLoans:pageSlug==="circulation"?loans:loans).filter(loan=>{const copy=copyById.get(loan.book_copy_id);const book=copy?bookById.get(copy.book_id):undefined;const student=studentById.get(loan.student_id);return [book?.title,copy?.accession_no,student?.student_code,student?.first_name,loan.status].join(" ").toLowerCase().includes(search.toLowerCase())}).map(loan=>{const copy=copyById.get(loan.book_copy_id);const book=copy?bookById.get(copy.book_id):undefined;const student=studentById.get(loan.student_id);const isOverdue=isActiveOverdueLoan(loan,today());return <article key={loan.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="text-sm font-semibold">{book?.title??"Unknown title"} <span className="font-normal text-muted-foreground">· {copy?.accession_no??"Copy"}</span></p><p className="mt-1 text-xs text-muted-foreground">{student?student.student_code+" · "+student.first_name+" "+(student.last_name??""):"Borrower"} · Issued {loan.issued_at} · Due {loan.due_at}</p><p className={"mt-1 text-xs "+(isOverdue?"font-medium text-destructive":"text-muted-foreground")}>{loan.returned_at?"Returned "+loan.returned_at:isOverdue?"Overdue by "+overdueDays(loan.due_at,today())+" days":"Active loan"}{loan.fine_amount>0?" · Fine "+Number(loan.fine_amount).toFixed(2):""}</p></div>{loan.status==="issued" && <div className="flex shrink-0 gap-2"><button disabled={saving} type="button" onClick={()=>void renewLoan(loan)} className="rounded-md border px-3 py-2 text-xs hover:bg-muted">Renew</button><button disabled={saving} type="button" onClick={()=>void returnBook(loan)} className="rounded-md bg-primary px-3 py-2 text-xs text-primary-foreground">Return</button></div>}</article>})}{(pageSlug==="overdue"?overdueLoans:loans).length===0 && <p className="p-8 text-center text-sm text-muted-foreground">No matching loan records.</p>}</div>
        : <div className="divide-y">{filteredBooks.map(book=>{const bookCopies=copies.filter(copy=>copy.book_id===book.id);const available=bookCopies.filter(copy=>copy.status==="available").length;return <article key={book.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-medium">{book.title}</p><p className="mt-1 text-xs text-muted-foreground">{[book.author,book.publisher,book.category,book.isbn,book.shelf_location].filter(Boolean).join(" · ")}</p><p className="mt-1 text-xs text-muted-foreground">{available} available / {bookCopies.length} copies</p></div>{pageSlug==="catalogue" && <div className="flex shrink-0 gap-2"><button type="button" onClick={()=>editBook(book)} className="rounded-md border px-3 py-2 text-xs hover:bg-muted">Edit</button><button type="button" onClick={()=>void archiveBook(book)} className="rounded-md border px-3 py-2 text-xs text-destructive hover:bg-destructive/10">Archive</button></div>}</article>})}{filteredBooks.length===0 && <p className="p-8 text-center text-sm text-muted-foreground">No books match this search.</p>}</div>}
      </section>}
    </>}
  </div>;
}
