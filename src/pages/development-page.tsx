import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowUpRight, CheckCircle2, ChevronDown, CircleDashed,
  Clock3, Layers3, ListChecks, Search, Target, TrendingUp,
} from "lucide-react";
import { SCHOOL_MODULES } from "@/config/school-modules";

type ModuleStatus = "In progress" | "Foundation" | "Not started";
type StatusFilter = "All" | ModuleStatus;

const moduleProgress: Record<string, {
  progress: number;
  status: ModuleStatus;
  batch: number;
  summary: string;
  delivered: string[];
  next: string;
}> = {
  admission: {
    progress: 82, status: "In progress", batch: 1,
    summary: "Admission now validates applicant data and academic-session scope, scores assessments safely, verifies private question-paper PDFs, converts accepted applicants into enrolled students, and records audited collection reversals.",
    delivered: ["Applicant field validation and school/session integrity enforced in the database", "Default academic session applied to new applications; server-side admission-open check", "Assessment scheduling and score validation, including completed-score requirements", "Private PDF upload with school/paper object identity and publish-time verification", "Accepted applicant conversion creates the student, guardian link and academic enrollment in one transaction", "Server-allocated payment receipts plus permission-checked refund/void reason and reviewer audit"],
    next: "Complete admission reporting and exports, large-list pagination, applicant communications, and end-to-end school acceptance testing.",
  },
  students: {
    progress: 62, status: "In progress", batch: 1,
    summary: "Student records and ID/access cards are implemented; several student-service navigation entries still need real workflows.",
    delivered: ["Student records and profile foundation", "ID/access card templates, issue, status management and print layout", "Attendance entry connected to school operations"],
    next: "Complete prefects, diary, applications, enrollment, sibling verification, profile requests, reports and data checks.",
  },
  discipline: {
    progress: 65, status: "In progress", batch: 1,
    summary: "Core discipline workflows exist and are connected to school-scoped records.",
    delivered: ["Incident reports", "Weekly bag and uniform inspections", "Parent communication follow-up"],
    next: "Add student-profile integration, escalation rules, notifications, analytics and complete settings.",
  },
  academic: {
    progress: 55, status: "In progress", batch: 2,
    summary: "Academic setup and selected planning workspaces exist; the full curriculum and teaching lifecycle remains open.",
    delivered: ["Academic sessions, classes, sections and subject foundations", "Routines, teacher assignments and lesson-plan workspaces", "Academic API foundation"],
    next: "Complete substitutions, syllabus, curriculum frameworks, book lists, teacher studio, session migration, reports and settings.",
  },
  exam: {
    progress: 45, status: "In progress", batch: 2,
    summary: "Exam and assessment foundations are present, but end-to-end result processing is not yet complete.",
    delivered: ["Exam management and marks workspace", "Exam configuration and assessment page foundation", "Assessment API foundation"],
    next: "Complete marking schemes, evaluation, result processing, approvals, report cards, exam documents and reports.",
  },
  "teaching-self-care": {
    progress: 68, status: "In progress", batch: 2,
    summary: "A dedicated employee workspace now connects teaching schedules, staff profile, self check-in, leave applications, personal payslips, employee directory and private staff messaging.",
    delivered: ["Teacher timetable, assignments and lesson-plan overview", "Self profile with HR-reviewed profile correction requests", "Self attendance check-in and leave application workflow", "Employee-only payroll and payslip listing", "School-scoped employee directory", "Private one-to-one inbox with recipient/read status and server-validated sending"],
    next: "Add lesson-plan authoring and richer timetable context, leave balance calculations, payslip document generation, attendance check-out and notification delivery.",
  },
  accounts: {
    progress: 55, status: "In progress", batch: 3,
    summary: "Fee, invoice, payment and expense operations are available; accounting controls and reconciliation need completion.",
    delivered: ["Fee structures and student invoice foundation", "Payment collection and allocation", "School expense recording and billing workspace"],
    next: "Complete fee concessions, group invoices, vouchers, ledger/reconciliation, reports and accounting settings.",
  },
  hr: {
    progress: 60, status: "In progress", batch: 3,
    summary: "HR has a dedicated workspace and server-side review protection; deeper payroll and lifecycle coverage remains.",
    delivered: ["Employee and HR workspace", "Attendance, leave/application and review flows", "Payroll, schedules and profile update foundations", "Server-side HR review RPC security"],
    next: "Complete payroll calculations, payslips, leave balance rules, employee documents, reports and data checks.",
  },
  inventory: {
    progress: 20, status: "Foundation", batch: 3,
    summary: "Inventory has basic item and stock-movement data connections, not a complete stock-control workflow.",
    delivered: ["Items and stock data foundation", "Stock movement data connection"],
    next: "Build purchasing, receiving, transfers, adjustments, reorder controls, fixed assets and depreciation.",
  },
  library: {
    progress: 25, status: "Foundation", batch: 4,
    summary: "NCTB content and basic catalogue/circulation data connections exist; library operations are incomplete.",
    delivered: ["NCTB page integration", "Catalogue and loan data foundations"],
    next: "Complete book catalogue, patrons, issue/return, renewals, fines, overdue notices and reports.",
  },
  transport: {
    progress: 15, status: "Foundation", batch: 4,
    summary: "Transport has navigation and basic route/vehicle data connections, but no complete transport operation.",
    delivered: ["Route and vehicle data foundations"],
    next: "Build route planning, passenger assignments, vehicle records, fuel, maintenance and transport reports.",
  },
  "material-distribution": {
    progress: 10, status: "Foundation", batch: 4,
    summary: "A basic distribution data connection exists; allocation and handover workflows are still pending.",
    delivered: ["Distribution movement data foundation"],
    next: "Build item allocation, issue/return, recipient tracking, stock integration and distribution reports.",
  },
  alumni: {
    progress: 15, status: "Foundation", batch: 5,
    summary: "The module has a basic alumni records data connection, but alumni lifecycle workflows are not complete.",
    delivered: ["Alumni records data foundation"],
    next: "Build alumni applications, verification, searchable directory, engagement history and reports.",
  },
  "admin-service": {
    progress: 95, status: "In progress", batch: 5,
    summary: "Admin Service now covers school-scoped requests, configurable services, staff assignment and approval routing, collections and printable receipts, CSV reporting, SLA alerts, audit history and database-enforced authorization.",
    delivered: ["School-specific service catalogue, fees, approval requirements and turnaround targets", "Request creation with generated request numbers, requester details, priority and due dates", "Request status workflow, assignment to active school staff and searchable/filterable request list", "Approver assignment with atomic approve/reject decisions, required rejection reasons and immutable approval history", "Partial/full collections, generated receipts, payment references and reason-required void/refund actions", "Printable receipt view and CSV exports for requests and collections", "School settings for external requesters, default priority and collection-before-completion rules", "Due-soon and overdue SLA alerts with acknowledgement and an hourly Supabase Cron job enabled by migration", "Tenant-scoped RLS, active-school staff validation, approval transition guards and database security regression tests", "Foreign-key index coverage and redundant request-policy cleanup based on Supabase advisor findings"],
    next: "Complete end-to-end acceptance testing with an active school staff account, confirm the first hourly SLA job execution and verify receipt print output in target browsers/printers.",
  },
  resources: {
    progress: 10, status: "Foundation", batch: 5,
    summary: "A document data connection is present, but the institutional resource library is not operational yet.",
    delivered: ["Documents data foundation"],
    next: "Build secure upload, folders, versioning, access rules, search, retention and audit history.",
  },
  communications: {
    progress: 40, status: "In progress", batch: 5,
    summary: "SMS and email workflows are available; broader school communications and campaign management are pending.",
    delivered: ["SMS sending workspace", "Email compose and message workspace", "Delivery-log navigation and data foundation"],
    next: "Complete templates, newsletters, audience groups, scheduled campaigns and delivery analytics.",
  },
  "acl-system": {
    progress: 50, status: "In progress", batch: 6,
    summary: "User and role management foundations exist; the wider platform administration workspace is incomplete. RBAC activation remains separate.",
    delivered: ["School user management and invitations", "Dynamic role and permission catalogue foundations", "SaaS subscription/billing and selected system controls"],
    next: "Complete audit trail, institution controls, print templates, payment gateways, attendance connections, alerts, announcements and bank logs.",
  },
  "help-support": {
    progress: 60, status: "In progress", batch: 6,
    summary: "Help & Support includes a searchable knowledge base and working support-ticket submission, reply and status workflows.",
    delivered: ["Knowledge-base pages and API", "Support ticket submission and ticket history", "Ticket replies and status workflow", "Supporting database migration and school-scoped data foundation"],
    next: "Complete ticket assignment, support-team administration, reporting/analytics, notifications and end-to-end acceptance testing.",
  },
};

const batches = [
  { id: 1, title: "Admission, Students & Discipline", note: "Admissions, student services and conduct workflows" },
  { id: 2, title: "Academic, Exam & Teaching", note: "Academic operations, assessment and teacher self-service" },
  { id: 3, title: "Accounts, HR & Inventory", note: "Finance, people operations and stock control" },
  { id: 4, title: "Library, Transport & Distribution", note: "School facilities and physical resources" },
  { id: 5, title: "Alumni, Admin, Resources & Communications", note: "Community, internal services and communication" },
  { id: 6, title: "ACL/System & Help/Support", note: "Platform administration and support operations" },
];

const modules = SCHOOL_MODULES.map((module) => ({
  ...module,
  ...moduleProgress[module.slug],
  pageCount: module.pages.length,
  route: module.pages[0]?.route ?? "/app",
}));

const statusStyles: Record<ModuleStatus, string> = {
  "In progress": "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  Foundation: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  "Not started": "border-muted-foreground/25 bg-muted text-muted-foreground",
};

function ProgressBar({ value, compact = false }: { value: number; compact?: boolean }) {
  return (
    <div className={compact ? "h-1.5 overflow-hidden rounded-full bg-muted" : "h-2.5 overflow-hidden rounded-full bg-muted"}>
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: value + "%" }} />
    </div>
  );
}

export default function DevelopmentPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [expandedModule, setExpandedModule] = useState<string | null>(null);

  const overallProgress = Math.round(modules.reduce((total, item) => total + item.progress, 0) / modules.length);
  const inProgressCount = modules.filter((item) => item.status === "In progress").length;
  const foundationCount = modules.filter((item) => item.status === "Foundation").length;
  const notStartedCount = modules.filter((item) => item.status === "Not started").length;

  const visibleModules = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return modules.filter((item) => {
      const matchesSearch = !needle || [item.title, item.description, item.summary, item.next].some((value) => value.toLowerCase().includes(needle));
      return matchesSearch && (statusFilter === "All" || item.status === statusFilter);
    });
  }, [search, statusFilter]);

  const batchProgress = batches.map((batch) => {
    const items = modules.filter((item) => item.batch === batch.id);
    return { ...batch, count: items.length, progress: Math.round(items.reduce((total, item) => total + item.progress, 0) / items.length) };
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">EduNex / Project tracking</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Development progress</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">A live project map of the 18 school modules, their current implementation depth and the next work to deliver.</p>
        </div>
        <div className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs text-muted-foreground">
          <Activity className="size-4" /> Source audit · 28 Dec 2026
        </div>
      </header>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Project summary">
        <article className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>Overall progress</span><Target className="size-4" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums">{overallProgress}%</p>
          <ProgressBar value={overallProgress} />
          <p className="mt-2 text-xs text-muted-foreground">Estimated average across all 18 modules</p>
        </article>
        <article className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>Active development</span><TrendingUp className="size-4" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums">{inProgressCount}<span className="ml-1 text-sm font-normal text-muted-foreground">/ 18</span></p>
          <p className="mt-2 text-xs text-muted-foreground">Modules with dedicated workflows in progress</p>
        </article>
        <article className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>Foundation only</span><Layers3 className="size-4" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums">{foundationCount}</p>
          <p className="mt-2 text-xs text-muted-foreground">Navigation, schema or generic data foundations</p>
        </article>
        <article className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>Not started</span><CircleDashed className="size-4" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums">{notStartedCount}</p>
          <p className="mt-2 text-xs text-muted-foreground">Only module/navigation scaffolding is present</p>
        </article>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.15fr_1fr]">
        <article className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-2"><ListChecks className="size-4 text-muted-foreground" /><div><h2 className="text-sm font-semibold">Rollout batches</h2><p className="mt-1 text-xs text-muted-foreground">Progress grouped by the approved six-batch implementation plan.</p></div></div>
          <div className="mt-5 space-y-4">
            {batchProgress.map((batch) => (
              <div key={batch.id}>
                <div className="mb-1.5 flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium">Batch {batch.id} · {batch.title}</p><p className="mt-0.5 text-xs text-muted-foreground">{batch.count} modules</p></div><span className="shrink-0 text-sm font-semibold tabular-nums">{batch.progress}%</span></div>
                <ProgressBar value={batch.progress} compact />
              </div>
            ))}
          </div>
        </article>
        <article className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-2"><Target className="size-4 text-muted-foreground" /><div><h2 className="text-sm font-semibold">Status distribution</h2><p className="mt-1 text-xs text-muted-foreground">Where the 18 modules stand today.</p></div></div>
          <div className="mt-5 space-y-5">
            {([
              { label: "In progress", count: inProgressCount, color: "bg-blue-500" },
              { label: "Foundation", count: foundationCount, color: "bg-amber-500" },
              { label: "Not started", count: notStartedCount, color: "bg-muted-foreground/50" },
            ]).map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex justify-between text-sm"><span>{item.label}</span><span className="font-medium tabular-nums">{item.count} / 18</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className={item.color + " h-full rounded-full"} style={{ width: (item.count / 18 * 100) + "%" }} /></div>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-md border border-dashed p-3 text-xs leading-5 text-muted-foreground">
            <strong className="text-foreground">Important:</strong> No module is marked fully complete yet. A module can have working features while other navigation entries and end-to-end workflows remain unfinished.
          </div>
        </article>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="text-lg font-semibold">All 18 modules</h2><p className="mt-1 text-sm text-muted-foreground">Open a module to review delivered scope and remaining work.</p></div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <label className="relative min-w-0 flex-1 sm:w-64"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search modules..." className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-ring" /></label>
            <select aria-label="Filter modules by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="All">All statuses</option><option value="In progress">In progress</option><option value="Foundation">Foundation</option><option value="Not started">Not started</option></select>
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          {visibleModules.map((item) => {
            const expanded = expandedModule === item.slug;
            return (
              <article key={item.slug} className="rounded-lg border bg-card">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.title}</h3><span className={"rounded-full border px-2 py-0.5 text-[10px] font-medium " + statusStyles[item.status]}>{item.status}</span></div><p className="mt-1 text-xs text-muted-foreground">Batch {item.batch} · {item.pageCount} navigation entries</p></div>
                    <p className="shrink-0 text-xl font-semibold tabular-nums">{item.progress}%</p>
                  </div>
                  <p className="mt-3 text-sm leading-5 text-muted-foreground">{item.summary}</p>
                  <div className="mt-3"><ProgressBar value={item.progress} compact /></div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button type="button" onClick={() => setExpandedModule(expanded ? null : item.slug)} aria-expanded={expanded} className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground hover:text-primary">{expanded ? "Hide details" : "View details"}<ChevronDown className={"size-3.5 transition-transform " + (expanded ? "rotate-180" : "")} /></button>
                    <Link to={item.route} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">Open module<ArrowUpRight className="size-3.5" /></Link>
                  </div>
                </div>
                {expanded && <div className="space-y-3 border-t bg-muted/20 p-4">
                  <div><p className="mb-2 flex items-center gap-2 text-xs font-semibold"><CheckCircle2 className="size-3.5 text-emerald-600" />Implemented foundations</p><ul className="space-y-1.5 pl-5 text-xs leading-5 text-muted-foreground">{item.delivered.map((feature) => <li key={feature} className="list-disc">{feature}</li>)}</ul></div>
                  <div className="rounded-md border bg-background p-3"><p className="mb-1 flex items-center gap-2 text-xs font-semibold"><Clock3 className="size-3.5 text-muted-foreground" />Next work</p><p className="text-xs leading-5 text-muted-foreground">{item.next}</p></div>
                </div>}
              </article>
            );
          })}
          {visibleModules.length === 0 && <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground lg:col-span-2">No modules match this search or status filter.</div>}
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
        <span>Progress values are manual estimates from the current main-branch source audit, not runtime telemetry.</span>
        <span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" />Last audited: 28 Dec 2026</span>
      </footer>
    </div>
  );
}
