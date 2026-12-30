import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, ArrowUpRight, CheckCircle2, ChevronDown, CircleDashed,
  Clock3, FileWarning, Layers3, ListChecks, Search, Target, TrendingUp, Workflow,
} from "lucide-react";
import { SCHOOL_MODULES } from "@/config/school-modules";

type ModuleStatus = "Complete" | "In progress" | "Foundation" | "Not started";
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
  applications: {
    progress: 90, status: "In progress", batch: 1,
    summary: "The public application portal supports student, teacher, staff and alumni submissions, configurable forms, document uploads, applicant tracking and an admin review workflow. Approved alumni applications can create alumni records.",
    delivered: ["Public school-slug application portal with per-application-type publish controls", "Configurable visual drag-and-drop form builder with server-side field validation", "Private document uploads with token validation, file-signature checks, size/type limits and signed admin downloads", "Application number plus email/phone tracking flow", "Admin submission review, status transitions, notes and applicant document access", "Notification queue with idempotency, dispatched through existing school email/SMS permissions and billing controls", "Approved alumni application integration with the alumni records register"],
    next: "Complete real-provider delivery acceptance for each school, improve application reporting/exports and run end-to-end tests for all applicant types and reviewer roles.",
  },
  students: {
    progress: 82, status: "In progress", batch: 1,
    summary: "Student records, ID/access cards, attendance and dedicated school-scoped service workspaces are implemented. Prefects, diary, student applications, enrollment, sibling verification, profile requests, reports and data checks now have purpose-built screens.",
    delivered: ["Student records and profile management foundation", "ID/access card templates, issue/status management and print layout", "Attendance entry with atomic batch validation and persistence", "Prefect assignments with active status tracking", "Student and school-wide diary entries with visibility controls and pagination", "Student service applications and status management", "Enrollment records linked to academic session, class and section", "Sibling links with verification workflow", "HR-reviewed student profile update requests", "Student reports, data checks and configurable module settings"],
    next: "Complete guardian/contact lifecycle management, richer student-facing and parent-facing self-service, data import validation and end-to-end acceptance testing across student/guardian/staff permissions.",
  },
  discipline: {
    progress: 65, status: "In progress", batch: 1,
    summary: "Core discipline workflows exist and are connected to school-scoped records.",
    delivered: ["Incident reports", "Weekly bag and uniform inspections", "Parent communication follow-up"],
    next: "Add student-profile integration, escalation rules, notifications, analytics and complete settings.",
  },
  "floor-operations": {
    progress: 88, status: "In progress", batch: 4,
    summary: "Floor Operations provides a school-scoped interactive building/floor map, room directory and maintenance controls, timetable-linked room allocation, live classroom status and utilization reports.",
    delivered: ["Building and floor register with school-scoped relationships", "Interactive school map with selectable building, floor and room details", "Room directory with capacity and operational/maintenance/closed status", "Room allocation linked to real Academic class routines and teacher/subject data", "Database conflict prevention for overlapping room allocations", "Live operations view derived from the current Asia/Dhaka timetable slot", "Maintenance status controls and floor utilization reports", "Model High School demo infrastructure: 1 building, 3 floors and 18 rooms"],
    next: "Complete end-to-end acceptance for timetable changes and room conflicts, add richer maintenance history and validate permissions with school operations staff.",
  },
  academic: {
    progress: 90, status: "In progress", batch: 2,
    summary: "Academic core and operational workspaces are now connected to live school data with create, edit and delete flows, dependent selectors, timetable conflict checks, session migration, live reporting and data checks.",
    delivered: ["Academic sessions, classes, sections and subjects with create, edit and delete workflows", "Atomic academic-session activation with one-active-session-per-school protection", "Class-subject mapping and duplicate-safe student enrollment", "Class routines with overlapping class/section and teacher schedule validation", "Teacher assignments with duplicate assignment checks", "Lesson plans and teacher studio workflows", "Teacher substitutions, syllabus units, curriculum frameworks and plans, and academic book lists", "Class-dependent section selectors and school-scoped relationship validation", "Copy-only, idempotent student enrollment migration between academic sessions", "Live academic reports and data checks backed by existing Supabase records", "GitHub CI verified: TypeScript build, Vitest and ESLint passed"],
    next: "Persist institution-specific academic settings, complete teacher-specific access acceptance and perform end-to-end browser verification across the full academic lifecycle.",
  },
  exam: {
    progress: 80, status: "In progress", batch: 2,
    summary: "Exam setup, marks entry, grading, timetable/invigilation, junior exam filtering, student remarks, document register, result tabulation, printable report cards and data checks now have dedicated school-scoped screens.",
    delivered: ["Exam management, class/session scope and subject configuration", "Atomic mark entry with server-side range/enrollment validation and published-result lock", "School-configurable grading bands and exam routine/invigilation", "Junior assessment register filtered by configured class level", "Persisted per-student exam remarks", "School-scoped exam document register with validated HTTP(S) references", "Result tabulation with aggregate totals, percentage, grade, pass/fail and merit order", "Printable result report cards and summary", "Exam data checks for missing subjects, student scope and incomplete marks", "Dedicated destinations for all nine Exam navigation entries"],
    next: "Complete secure binary document upload/storage, richer subject-wise report exports, controlled published-result correction workflow and end-to-end browser acceptance across teacher/examiner permissions.",
  },
  "teaching-self-care": {
    progress: 100, status: "Complete", batch: 2,
    summary: "Teaching & Self-Care feature implementation is complete: teacher planning, employee self-service, attendance check-in/out, leave balances and applications, printable payslips, private messaging and HR decision notifications are connected to school-scoped data.",
    delivered: ["Teacher timetable and assigned class/subject workspace", "Teacher lesson-plan authoring with draft, submitted and completed states; edits and draft deletion are restricted to the signed-in teacher's own assignment by SECURITY DEFINER RPCs", "Self profile with HR-reviewed profile correction requests", "Attendance check-in with recorded time and server-validated self check-out", "Personal annual leave balance initialization and display, including allocation, carry-forward, usage and available days", "Leave applications with HR review lifecycle and insufficient-balance enforcement", "Employee-only payroll records with browser Print / Save as PDF", "School-scoped employee directory and private one-to-one inbox", "Automatic private inbox notifications when HR approves or rejects leave, profile or schedule requests", "Production Supabase RPC grants verified: no anon execution; authenticated access only where intended"],
    next: "Feature implementation is complete. Remaining release evidence is real-school browser acceptance for teacher/employee roles, attendance timezone validation against each school's operating timezone, and end-to-end verification of HR decision notifications.",
  },
  accounts: {
    progress: 92, status: "In progress", batch: 3,
    summary: "Accounts now has a school-scoped double-entry ledger, fiscal-year controls, journal vouchers, bank registers and reconciliation, automated fee/payment/expense posting, fee concession approvals and atomic group invoicing.",
    delivered: ["Fee structures, student invoices, payment allocation and expense recording", "Atomic invoice and payment workflows with server-side discount and balance validation", "Double-entry ledger tables for fiscal years, chart of accounts, journal entries/lines, bank accounts and statement lines", "Standard 16-account school chart, current-year provisioning and automatic defaults for newly created schools", "Multi-line balanced journal voucher editor with per-line accounts, descriptions, debit/credit totals and pre-submit balance checks", "Voucher posting validates debit/credit equality; posted entries and lines are immutable", "Fiscal-year overlap prevention and controlled close that blocks outstanding draft vouchers", "Bank account creation with masked account-number storage and atomic opening-balance journal posting", "Bank statement register with matching restricted to the linked ledger account and exact signed amount", "Trial balance, income and expenditure summaries with CSV export", "New fee invoices, completed payments and expenses automatically post accounting journal entries", "Atomic group invoice issuance for up to 500 school students", "Fee concession request and approval/rejection workflow with receivable and income adjustment journal", "School-scoped RLS and dynamic role grants for accounting tables"],
    next: "Complete bank statement CSV import, supplier payables, payroll and inventory journal integration, period-specific financial statements, audit/void workflows and browser acceptance tests with accountant and school-admin roles.",
  },
  hr: {
    progress: 95, status: "In progress", batch: 3,
    summary: "HR now includes employee lifecycle profile fields, private document vault, actionable HR data checks, attendance, annual leave balances and carry-forward, audited approvals, payroll approval/locking/payment posting, printable payslips and schedules.",
    delivered: ["Employee profile management linked to the school's staff directory, including confirmation, contract, emergency, address and bank fields", "Private employee document vault with PDF/JPG/PNG upload, 10 MB limit, signed downloads and school/staff-scoped storage policies", "Actionable checks for missing employee profiles, expiring contracts/documents, missing attendance check-outs, draft payroll and pending leave", "Daily attendance capture with employee/date upsert and check-in/check-out validation", "Leave applications with annual balances initialized from each leave type's quota", "Approved leave consumes yearly balance and creates an auditable ledger transaction", "Admin-controlled, idempotent year-end carry-forward with a configurable cap", "Audited approve/reject workflow for leave, profile-change and schedule-override requests", "Payroll period creation, salary entries and database-calculated net salary", "Payroll lifecycle: draft approval, salary-value lock after approval, period lock and payment posting", "Printable payslip with browser Print / Save as PDF", "School work-schedule creation and employee schedule override requests", "HR overview metrics, searchable records and CSV exports", "Database constraints and payroll guard triggers; RLS verified on all twelve HR operational tables"],
    next: "Complete onboarding/exit checklist automation, school-calendar-aware working-day leave calculation, configurable attendance thresholds and full browser acceptance tests for HR manager and employee roles.",
  },
  inventory: {
    progress: 85, status: "In progress", batch: 3,
    summary: "Inventory now has dedicated school-scoped workflows for the item catalogue, supplier register, purchase lifecycle, stock ledger, fixed assets, depreciation, reports and settings. Database controls protect tenant isolation, stock balances and audit history.",
    delivered: ["Item catalogue with school-unique names, SKU/barcode fields, reorder levels and live on-hand balances", "Supplier register with contact details and active/inactive status", "Multi-line purchase orders with automatic totals and draft → ordered → received/cancelled lifecycle", "Transactional purchase receiving that posts stock-in movements and weighted-average item cost", "Stock-in, stock-out and signed adjustment workflows with database-level no-negative-stock protection", "Append-only stock movement ledger with reference and notes; corrections use compensating movements", "Fixed-asset register with cost, salvage value, useful life, location and asset status", "Straight-line and reducing-balance depreciation calculation with controlled posting to asset book value", "Low-stock and stock valuation reports plus school inventory defaults", "School-scoped RLS, composite tenant foreign keys, dynamic-role permission alignment and CI verification"],
    next: "Add warehouse/location-based balances and transfers, partial purchase receipts, purchase approval routing, accounting journal integration for depreciation, and end-to-end acceptance testing with real school roles.",
  },
  library: {
    progress: 82, status: "In progress", batch: 4,
    summary: "Library now has a dedicated school-scoped catalogue, physical copy register, borrower directory linked to existing students, atomic issue/return/renewal workflows, overdue tracking, circulation reports and configurable loan policies. NCTB remains a separate public textbook browser.",
    delivered: ["Dedicated Library page dispatcher; NCTB route and PDF browser preserved", "Book catalogue with ISBN validation, metadata, archive lifecycle and physical accession copy management", "Browse Books search, category filtering and real availability counts", "Borrower directory sourced from existing school student identities; no duplicate patron identity table", "Atomic issue workflow with copy row locking, active-student validation, loan limits and due-date checks", "Atomic return workflow with configurable grace period and fine snapshot; no automatic Accounts posting", "Renewal workflow with per-school renewal limits", "Overdue tracking derived from active loan due dates", "Inventory/circulation CSV export and live report summaries", "School-specific loan period, maximum active loans, renewal limit and fine settings", "Permission-aware RLS and narrow security-definer borrower/circulation RPCs"],
    next: "Run database/RLS and concurrent issue/return tests, verify all page permissions with real Owner/Admin/Librarian/Staff accounts, and reconcile repository migration filenames with the applied Supabase migration history.",
  },
  transport: {
    progress: 82, status: "In progress", batch: 4,
    summary: "Transport now has a dedicated school-scoped operations workspace for route and stop planning, fleet vehicles, student passenger assignments, fuel logs, vehicle maintenance, reports and school-level settings. Database constraints and RLS protect tenant relationships and operational records.",
    delivered: ["Dedicated Transport page dispatcher replacing prototype workspaces", "Routes & Stops CRUD with ordered stops, pickup/drop-off times and stop-level fees", "Fleet vehicle register with registration, type, capacity and operating status", "Student passenger assignments linked to existing school students, routes and stops", "One active transport assignment per student enforced by a partial unique database index", "Fuel log with litres, price per litre, generated total cost, odometer and supplier/receipt details", "Vehicle maintenance register with service cost, odometer, next service date and lifecycle status", "Transport reports for fleet utilization, passenger counts, fuel and maintenance costs, upcoming service and CSV export", "Per-school transport settings for alerts, default monthly fee and emergency contact", "School-scoped RLS, page-specific permissions and database checks preventing cross-school student, route, stop and vehicle references", "Generated Supabase transport schema types updated"],
    next: "Apply and verify the new transport migration in the target Supabase project, run TypeScript/lint/build and database RLS/capacity tests, complete real-school browser acceptance, and scope any live GPS tracking or route optimization integration separately.",
  },
  "material-distribution": {
    progress: 85, status: "In progress", batch: 4,
    summary: "Material Distribution now supports tenant-scoped student requests, audited approve/reject decisions, partial fulfilment, stock-posted issue slips, good/damaged/lost returns, disposition decisions, live operational reports and school-specific settings.",
    delivered: ["School-scoped requests, distributions and returns with composite tenant foreign keys and RLS", "Database-enforced approval/rejection lifecycle with immutable decision history and reviewer metadata", "Partial fulfilment with approved-quantity enforcement and automatic stock-out ledger posting", "Good-condition returns post stock-in; damaged/lost returns create pending disposition cases without inflating available stock", "Disposition decisions for repair, write-off, confirmed loss and vendor return with immutable resolution audit", "Dedicated approval-history and disposition screens with permission-checked actions", "Printable material issue and return slips", "Live reports sourced from request, issue, return and disposition ledgers, with CSV export", "School-specific distribution settings persisted in the module workspace"],
    next: "Run browser acceptance with two real school accounts to verify cross-tenant isolation, approval permissions, stock balances and print output; add date-range report filters after acceptance feedback.",
  },
  alumni: {
    progress: 85, status: "In progress", batch: 5,
    summary: "Alumni now has a school-scoped searchable directory with opt-in public visibility, event management and public event registration. Approved public alumni applications can create alumni records.",
    delivered: ["Alumni records linked to approved public alumni applications", "Admin directory with batch, graduation year, occupation, city and visibility controls", "Public directory exposes only profiles that opted in; private email/phone are not published", "Admin event creation, publishing and cancellation", "Public event pages with RSVP, capacity, deadline and duplicate-registration validation", "School-scoped RLS and dedicated alumni permissions"],
    next: "Complete alumni data import/matching for historical graduates, richer reunion engagement and attendance tracking, and end-to-end privacy/RSVP acceptance testing.",
  },
  "admin-service": {
    progress: 95, status: "In progress", batch: 5,
    summary: "Admin Service now covers school-scoped requests, configurable services, staff assignment and approval routing, collections and printable receipts, CSV reporting, SLA alerts, audit history and database-enforced authorization.",
    delivered: ["School-specific service catalogue, fees, approval requirements and turnaround targets", "Request creation with generated request numbers, requester details, priority and due dates", "Request status workflow, assignment to active school staff and searchable/filterable request list", "Approver assignment with atomic approve/reject decisions, required rejection reasons and immutable approval history", "Partial/full collections, generated receipts, payment references and reason-required void/refund actions", "Printable receipt view and CSV exports for requests and collections", "School settings for external requesters, default priority and collection-before-completion rules", "Due-soon and overdue SLA alerts with acknowledgement and an hourly Supabase Cron job enabled by migration", "Tenant-scoped RLS, active-school staff validation, approval transition guards and database security regression tests", "Foreign-key index coverage and redundant request-policy cleanup based on Supabase advisor findings"],
    next: "Complete end-to-end acceptance testing with an active school staff account, confirm the first hourly SLA job execution and verify receipt print output in target browsers/printers.",
  },
  resources: {
    progress: 80, status: "In progress", batch: 5,
    summary: "The institutional document library now supports private school-scoped uploads, folders, document versions, visibility controls, signed downloads, archive/restore, retention and activity history.",
    delivered: ["Private school-resources storage bucket with tenant-scoped storage policies", "Document upload, category and folder organization", "Version history and previous-version downloads", "School-configurable MIME types, upload limits, default visibility and retention", "Database-enforced upload policy and retention defaults", "School/staff/restricted visibility permissions", "Archive, restore, permanent delete and recent activity history", "RLS-protected folders, versions and audit events"],
    next: "Run browser acceptance using separate school roles, verify signed downloads and visibility boundaries, and validate retention behavior with real files.",
  },
  communications: {
    progress: 78, status: "In progress", batch: 5,
    summary: "Communications now has dedicated school-scoped message composition, reusable templates, private audience groups, campaign management, newsletter records, combined provider logs, delivery analytics and configurable settings.",
    delivered: ["Email and Bangladesh SMS composition through the existing permission-checked Resend and SMS gateway functions", "Email idempotency-key reuse for safe retries; campaign recipient reservation prevents duplicate dispatch attempts", "Reusable email/SMS/internal templates with create, edit, archive and delete controls", "Private school-scoped audience groups with email/mobile validation and a 5,000-contact storage cap", "Email/SMS campaigns with recipient-level outcomes, 100-recipient dispatch batches and persisted schedule times", "Newsletter authoring with draft/scheduled states and publish timestamps", "Unified delivery history across Communications campaigns, Resend email logs and SMS gateway logs", "Delivery summary metrics and CSV export", "School-level sender, reply-to, SMS planning limit, parent notification and newsletter approval settings", "Tenant RLS and granular RBAC for templates, audiences, campaigns, delivery logs, newsletters and settings"],
    next: "Add and verify the scheduled dispatch worker/cron, enforce newsletter approval and publishing lifecycle, complete real-provider delivery/bounce webhook reconciliation, and run multi-school role-based browser acceptance tests.",
  },
  "acl-system": {
    progress: 90, status: "In progress", batch: 6,
    summary: "School-scoped RBAC and core system administration workflows are connected to dedicated tables, permission-aware navigation and audit logging. Provider/device adapters and delivery/rendering integrations remain dependent on credentials and acceptance.",
    delivered: ["Dynamic school roles, granular permission catalog and enforced page-level navigation, including Dashboard and SMS access gates", "Multi-role member assignment with permission-subset validation and protected Owner role", "School user directory, secure invitations and invitation history", "Tenant-scoped institution profile management", "Read-only audit trail combining system and workspace events", "Dedicated RLS-protected print template, payment gateway, attendance connection, critical alert and feature announcement records", "Bank statement log integration with the Accounts reconciliation ledger", "SaaS subscription and billing workspace"],
    next: "Complete provider-specific payment adapters and server-side secret provisioning, attendance device sync, template rendering/preview, announcement delivery, alert escalation and real-school end-to-end acceptance.",
  },
  "help-support": {
    progress: 60, status: "In progress", batch: 6,
    summary: "Help & Support includes a searchable knowledge base and working support-ticket submission, reply and status workflows.",
    delivered: ["Knowledge-base pages and API", "Support ticket submission and ticket history", "Ticket replies and status workflow", "Supporting database migration and school-scoped data foundation"],
    next: "Complete ticket assignment, support-team administration, reporting/analytics, notifications and end-to-end acceptance testing.",
  },
};

const batches = [
  { id: 1, title: "Admission, Applications, Students & Discipline", note: "Applicant intake, public applications, student services and conduct" },
  { id: 2, title: "Academic, Exam & Teaching", note: "Academic operations, assessment and teacher self-service" },
  { id: 3, title: "Accounts, HR & Inventory", note: "Finance, people operations and stock control" },
  { id: 4, title: "Library, Transport, Distribution & Facilities", note: "School facilities and physical resources" },
  { id: 5, title: "Alumni, Admin, Resources & Communications", note: "Community, internal services and communication" },
  { id: 6, title: "ACL/System & Help/Support", note: "Platform administration and support operations" },
];

const pageAuditGroups = [
  {
    id: "table-crud",
    title: "Generic table CRUD — real tables and typed forms, business workflows incomplete",
    count: 9,
    tone: "amber" as const,
    description: "These pages use typed forms over dedicated school-scoped tables. Domain-specific integrations, rendering, relationship-aware reporting and full operational acceptance remain outstanding.",
    recommendation: "Keep a visible “Generic CRUD · Incomplete” label. Complete domain lifecycle actions, provider/device integration and operational reports before counting these as finished.",
    modules: [
      { name: "Transport", pages: ["Routes & Stops", "Fleet Vehicles"] },
      { name: "Material Distribution", pages: ["Distribution", "Items & Stock", "Requests", "Returns"] },
      { name: "ACL & System", pages: ["Print template catalog", "Payment gateways", "Attendance connections", "Critical alerts", "Feature announcements", "Bank logs"] },
    ],
  },
  {
    id: "workspace-prototype",
    title: "Generic workspace / prototype — not a complete domain module",
    count: 11,
    tone: "amber" as const,
    description: "These pages still use the shared module_workspace_records/settings store with generic fields. A page opening and saving a generic record does not mean its real domain workflow is complete.",
    recommendation: "Keep a “Prototype · Workflow pending” label in the Development list. Complete dedicated domain tables, permissions, validation and lifecycle transitions before counting these as finished.",
    modules: [
      { name: "Transport", pages: ["Fuel", "Maintenance", "Reports", "Settings"] },
      { name: "Communications", pages: ["Templates", "Newsletters", "Settings"] },
      { name: "Material Distribution", pages: ["Reports", "Settings"] },
      { name: "Resources", pages: ["Documents", "Settings"] },
    ],
  },

];

const recentDeliveries = [
  { title: "Public Applications & Alumni", detail: "Public applications, configurable forms, private document uploads, applicant tracking, review workflow, alumni directory/events and RSVP are merged. Notifications queue for authorized admin dispatch.", modules: "Applications · 90% | Alumni · 85%" },
  { title: "Floor Operations", detail: "Interactive building/floor/room map, timetable-linked room allocation, live class view, maintenance and utilization reports. Model High School demo seed: 1 building, 3 floors, 18 rooms.", modules: "Floor Operations · 88%" },
  { title: "Library module", detail: "Dedicated book catalogue and copy register, student-linked patrons, secure circulation RPCs, issue/return/renewal, overdue and reports/settings. NCTB remains independent. Library migrations are applied to the connected Supabase project; school-role browser acceptance remains outstanding.", modules: "Library · 82%" },
  { title: "Inventory module", detail: "Purpose-built catalogue, suppliers, purchasing/receiving, immutable stock ledger, fixed assets, depreciation and reports; tenant controls and CI verified.", modules: "Inventory · 85%" },
  { title: "Student service workflows", detail: "Prefects, diary, student applications, enrollment, sibling verification, profile requests, reports and data checks now have dedicated school-scoped screens.", modules: "Students · 82%" },
  { title: "HR & Admin Service", detail: "HR leave balances, approvals, payroll lifecycle and private documents; Admin Service approvals, staff assignment, collections, receipts, SLA alerts and audit history are implemented.", modules: "HR · 95% | Admin Service · 95%" },
];

const modules = SCHOOL_MODULES.map((module) => ({
  ...module,
  ...moduleProgress[module.slug],
  pageCount: module.pages.length,
  route: module.pages[0]?.route ?? "/app",
}));

const statusStyles: Record<ModuleStatus, string> = {
  Complete: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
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
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6 overflow-x-clip">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">EduNex / Project tracking</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Development progress</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">A live project map of the 20 school modules, their current implementation depth and the next work to deliver.</p>
        </div>
        <div className="flex items-center gap-2 rounded-md border bg-card px-3 py-2 text-xs text-muted-foreground">
          <Activity className="size-4" /> Source audit · 28 Dec 2026
        </div>
      </header>

      <section className="space-y-3" aria-labelledby="production-readiness-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="production-readiness-title" className="text-lg font-semibold">Production readiness gate</h2>
            <p className="mt-1 text-sm text-muted-foreground">Release status is based on verified CI, database controls and deployment evidence—not module progress percentages.</p>
          </div>
          <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">Release blocked · not production-ready</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">GitHub CI</p><p className="mt-2 text-lg font-semibold">Passed · latest main commit</p><p className="mt-1 text-xs text-muted-foreground">Latest docs commit CI passed. The earlier security/app-source run was cancelled; rerun full CI after the next source change.</p></article>
          <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Supabase migrations</p><p className="mt-2 text-lg font-semibold">Migrations applied · verified</p><p className="mt-1 text-xs text-muted-foreground">Connected project records Library and production security migrations; live table/RLS checks were returned. Repository version reconciliation remains.</p></article>
          <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Vercel production</p><p className="mt-2 text-lg font-semibold">Unverified</p><p className="mt-1 text-xs text-muted-foreground">GitHub deployment check is rate-limited; no linked Vercel project was returned by the connected account.</p></article>
          <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Tenant/browser acceptance</p><p className="mt-2 text-lg font-semibold">Pending</p><p className="mt-1 text-xs text-muted-foreground">Separate school users and role-based end-to-end flows still require verification.</p></article>
        </div>
        <div className="rounded-lg border bg-muted/30 p-4">
          <h3 className="text-sm font-semibold">Release blockers to close</h3>
          <ul className="mt-2 space-y-1.5 pl-5 text-xs leading-5 text-muted-foreground">
            <li className="list-disc">Replace the 19 prototype workspace pages with dedicated domain tables and lifecycle workflows; complete domain acceptance for the 3 generic table CRUD pages.</li>
            <li className="list-disc">Run two-school tenant-isolation and role/permission browser tests, including direct RPC authorization checks.</li>
            <li className="list-disc">Audit 76 authenticated-callable SECURITY DEFINER functions and 5 intentionally public SECURITY DEFINER endpoints for in-function authorization, tenant scope, validation and abuse controls; enable leaked-password protection in Supabase Auth.</li>
            <li className="list-disc">Reconcile repository migration filenames with the connected database migration history before the next CLI migration push; do not replay already-applied migrations.</li>
            <li className="list-disc">Restore Vercel deployment checks after the build-rate limit, verify the production domain and run post-deploy smoke tests.</li>
            <li className="list-disc">Resolve/review database advisor findings: 126 unindexed foreign keys, 8 RLS auth-initplan warnings, 32 multiple-permissive-policy warnings and 1 duplicate index; assess 47 unused-index notices before changing indexes.</li>
            <li className="list-disc">Review 13 RLS-enabled tables with no policies (including internal identity/platform/queue tables) and confirm they are not unintentionally exposed through the API.</li>
            <li className="list-disc">Verify backup retention, off-site backup and a restore drill, plus production error monitoring and incident alerts.</li>
          </ul>
        </div>
        <div className="rounded-lg border bg-card p-4">
          <h3 className="text-sm font-semibold">Live database advisor snapshot · 28 Dec 2026</h3>
          <p className="mt-1 text-xs text-muted-foreground">Connected Supabase project audit. Advisor counts are review items, not all confirmed vulnerabilities.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-md bg-muted/50 p-3"><p className="text-xl font-semibold tabular-nums">76</p><p className="text-xs text-muted-foreground">Authenticated-callable SECURITY DEFINER functions</p></div>
            <div className="rounded-md bg-muted/50 p-3"><p className="text-xl font-semibold tabular-nums">5</p><p className="text-xs text-muted-foreground">Anonymous-callable SECURITY DEFINER endpoints</p></div>
            <div className="rounded-md bg-muted/50 p-3"><p className="text-xl font-semibold tabular-nums">126</p><p className="text-xs text-muted-foreground">Foreign keys without covering indexes</p></div>
            <div className="rounded-md bg-muted/50 p-3"><p className="text-xl font-semibold tabular-nums">32</p><p className="text-xs text-muted-foreground">Multiple permissive RLS policy warnings</p></div>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Also reported: 8 RLS auth-initplan warnings, 1 duplicate index, 47 unused-index notices, 13 RLS-enabled tables without policies, and leaked-password protection disabled. The no-policy findings include internal/system tables and require exposure review rather than blanket policy creation.</p>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Project summary">
        <article className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>Overall progress</span><Target className="size-4" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums">{overallProgress}%</p>
          <ProgressBar value={overallProgress} />
          <p className="mt-2 text-xs text-muted-foreground">Estimated average across all 20 modules</p>
        </article>
        <article className="rounded-lg border bg-card p-4">
          <div className="flex items-center justify-between text-sm text-muted-foreground"><span>Active development</span><TrendingUp className="size-4" /></div>
          <p className="mt-3 text-3xl font-semibold tabular-nums">{inProgressCount}<span className="ml-1 text-sm font-normal text-muted-foreground">/ 20</span></p>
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
          <div className="flex items-center gap-2"><Target className="size-4 text-muted-foreground" /><div><h2 className="text-sm font-semibold">Status distribution</h2><p className="mt-1 text-xs text-muted-foreground">Where all 20 modules stand today.</p></div></div>
          <div className="mt-5 space-y-5">
            {([
              { label: "In progress", count: inProgressCount, color: "bg-blue-500" },
              { label: "Foundation", count: foundationCount, color: "bg-amber-500" },
              { label: "Not started", count: notStartedCount, color: "bg-muted-foreground/50" },
            ]).map((item) => (
              <div key={item.label}>
                <div className="mb-1.5 flex justify-between text-sm"><span>{item.label}</span><span className="font-medium tabular-nums">{item.count} / 20</span></div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className={item.color + " h-full rounded-full"} style={{ width: (item.count / 20 * 100) + "%" }} /></div>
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
          <div><h2 className="text-lg font-semibold">All 20 modules</h2><p className="mt-1 text-sm text-muted-foreground">Open a module to review delivered scope and remaining work.</p></div>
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

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Placeholder & generic page audit</h2>
          <p className="mt-1 text-sm text-muted-foreground">Source routing and live Supabase advisor checks were re-audited. Generic CRUD and prototype destinations are counted separately from dedicated domain workflows.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Generic table CRUD</p><p className="mt-2 text-2xl font-semibold tabular-nums">3</p><p className="mt-1 text-xs text-muted-foreground">Connected data, generic editor</p></article>
          <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Prototype workspaces</p><p className="mt-2 text-2xl font-semibold tabular-nums">19</p><p className="mt-1 text-xs text-muted-foreground">Generic record/settings store</p></article>
          <article className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Dedicated Exam destinations</p><p className="mt-2 text-2xl font-semibold tabular-nums">9</p><p className="mt-1 text-xs text-muted-foreground">Core, reports, documents, checks and settings</p></article>
        </div>
        <div className="rounded-lg border bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
          <strong className="text-foreground">Audit result:</strong> No configured page was found to hit the literal “Data connection pending” fallback in the current static route map. However, 22 pages still use generic CRUD/prototype implementations. They must not be counted as fully delivered domain workflows.
        </div>
        <div className="space-y-3">
          {pageAuditGroups.map((group) => (
            <article key={group.id} className="overflow-hidden rounded-lg border bg-card">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b p-4">
                <div className="flex items-start gap-2"><FileWarning className="mt-0.5 size-4 text-amber-600" /><div><h3 className="text-sm font-semibold">{group.title}</h3><p className="mt-1 text-xs text-muted-foreground">{group.description}</p></div></div>
                <span className="rounded-md border bg-muted px-2 py-1 text-xs font-semibold tabular-nums">{group.count} entries</span>
              </div>
              <div className="grid gap-3 p-4 lg:grid-cols-[1fr_1fr]">
                <div className="space-y-3">
                  {group.modules.map((item) => <div key={item.name}><p className="text-xs font-semibold">{item.name}</p><div className="mt-1 flex flex-wrap gap-1.5">{item.pages.map((page) => <span key={page} className="rounded-md border bg-background px-2 py-1 text-[11px] text-muted-foreground">{page}</span>)}</div></div>)}
                </div>
                <div className="rounded-md border bg-muted/30 p-3"><p className="mb-1 flex items-center gap-2 text-xs font-semibold"><Workflow className="size-3.5" />How this should appear</p><p className="text-xs leading-5 text-muted-foreground">{group.recommendation}</p></div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div><h2 className="text-lg font-semibold">Recent merged deliveries</h2><p className="mt-1 text-sm text-muted-foreground">Recent work included in the current main branch.</p></div>
        <div className="grid gap-3 lg:grid-cols-3">
          {recentDeliveries.map((item) => <article key={item.title} className="rounded-lg border bg-card p-4"><div className="flex items-center gap-2 text-xs font-semibold"><CheckCircle2 className="size-4 text-emerald-600" />{item.title}</div><p className="mt-2 text-xs leading-5 text-muted-foreground">{item.detail}</p><p className="mt-3 border-t pt-2 text-[11px] text-muted-foreground">{item.modules}</p></article>)}
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs text-muted-foreground">
        <span>Progress percentages are source-audit estimates based on implemented workflows, database enforcement, permissions and remaining acceptance work—not usage telemetry. Generic CRUD and prototype pages are listed separately and are not counted as complete domain workflows.</span>
        <span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" />Last audited: 28 Dec 2026 · main fae25e9</span>
      </footer>
    </div>
  );
}
