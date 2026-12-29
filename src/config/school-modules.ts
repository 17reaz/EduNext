export type ModulePageKind = "overview" | "list" | "form" | "report" | "settings" | "workspace";
export interface ModulePageConfig { title: string; slug: string; kind: ModulePageKind; permissionKey: string; route: string; }
export interface ModuleConfig { key: string; title: string; slug: string; iconKey: string; description: string; pages: ModulePageConfig[]; }

const kindFor = (title: string): ModulePageKind => {
  const value = title.toLowerCase();
  if (value === "overview" || value === "my teaching day") return "overview";
  if (value.includes("report") || value.includes("data checks") || value.includes("audit trail") || value.includes("logs")) return "report";
  if (value === "settings" || value.includes("permission catalog")) return "settings";
  if (value.startsWith("new ") || value.includes("request") || value.includes("application") || value.includes("assessment") || value.includes("question paper")) return "form";
  if (["records","applicants","employees","attendance","messages","users","roles","catalogue","patrons","overdue","documents","purchases","vouchers","circulation","distribution","items & stock","suppliers","stock operations","fixed assets","depreciation"].includes(value)) return "list";
  return "workspace";
};
const makePages = (moduleKey: string, moduleSlug: string, titles: string[]): ModulePageConfig[] => titles.map((title) => {
  const slug = title.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");
  const route = "/app?module=" + moduleSlug + "&page=" + slug;
  return { title, slug, kind: kindFor(title), permissionKey: moduleKey + "." + slug.replace(/-/g, "_") + ".view", route };
});

export const SCHOOL_MODULES: ModuleConfig[] = [
  { key: "teaching-self-care", title: "Teaching & Self-Care", slug: "teaching-self-care", iconKey: "UserRound", description: "Personal workspace for teachers and employees", pages: makePages("teaching-self-care", "teaching-self-care", ["My teaching day","My profile","Attendance & leave","Salary & payslips","Inbox","Employee directory"]) },
  { key: "admission", title: "Admission", slug: "admission", iconKey: "UserRoundPlus", description: "Manage applicant intake and admission workflows", pages: makePages("admission", "admission", ["Overview","Applicants","Assessments","Question papers","Collections","Settings"]) },
  { key: "applications", title: "Applications", slug: "applications", iconKey: "FileText", description: "Public student, teacher, staff and alumni applications", pages: makePages("applications", "applications", ["Submissions","Portal settings"]).map((page) => ({ ...page, permissionKey: page.slug === "submissions" ? "applications.view.view" : "applications.settings.view" })) },
  { key: "students", title: "Students", slug: "students", iconKey: "GraduationCap", description: "Student records, enrollment and student services", pages: makePages("students", "students", ["Records","Prefects","Take attendance","Diary","Applications","Enrollment","Sibling verification","ID & access cards","Profile update requests","Reports","Data checks","Settings"]) },
  { key: "discipline", title: "Discipline", slug: "discipline", iconKey: "ShieldCheck", description: "Student conduct, incidents and parent follow-up", pages: makePages("discipline", "discipline", ["Overview","Incident reports","Weekly bag & uniform check","Parent communications"]) },
  { key: "academic", title: "Academic", slug: "academic", iconKey: "BookOpen", description: "Academic planning, curriculum and classroom operations", pages: makePages("academic", "academic", ["Overview","Routines","Substitutions","Teacher assignments","Lesson plans","Teacher studio","Syllabus","Curriculum plan","Curriculum frameworks","Book list","Session migration","Reports","Data checks","Settings"]) },
  { key: "floor-operations", title: "Floor Operations", slug: "floor-operations", iconKey: "Building2", description: "School buildings, interactive floor maps, room allocation and live classroom operations", pages: makePages("floor-operations", "floor-operations", ["Overview","School Map","Buildings & Floors","Rooms","Room Allocation","Live Operations","Maintenance","Reports","Settings"]) },
  { key: "exam", title: "Exam", slug: "exam", iconKey: "ClipboardList", description: "Exam planning, evaluation and result operations", pages: makePages("exam", "exam", ["Overview","Exam management","Marks & evaluation","Junior assessments","Remarks & comments","Reports","Exam documents","Data checks","Settings"]) },
  { key: "alumni", title: "Alumni", slug: "alumni", iconKey: "GraduationCap", description: "Alumni directory, batches and reunions", pages: makePages("alumni", "alumni", ["Directory","Events"]).map((page) => ({ ...page, permissionKey: page.slug === "events" ? "alumni.events.manage" : "alumni.records.view" })) },
  { key: "accounts", title: "Accounts", slug: "accounts", iconKey: "Landmark", description: "School fees, collections, expenses and accounts", pages: makePages("accounts", "accounts", ["Overview","Fee setup","Invoices","Payment collections","Fee concessions","Group invoices","Expenses & disbursements","Chart of Accounts","Vouchers","Bank & Cash","Reconciliation","Reports","Settings"]) },
  { key: "inventory", title: "Inventory", slug: "inventory", iconKey: "Boxes", description: "Stock, purchasing and fixed asset management", pages: makePages("inventory", "inventory", ["Items & stock","Suppliers","Purchases","Stock operations","Fixed assets","Depreciation","Reports","Settings"]) },
  { key: "hr", title: "HR", slug: "hr", iconKey: "BriefcaseBusiness", description: "Employee lifecycle, attendance and payroll", pages: makePages("hr", "hr", ["Overview","Employees","Employee documents","Attendance","Applications","Payroll","Work schedules","Schedule override","Profile update requests","Data checks","Reports","Settings"]).map((page) => ({ ...page, permissionKey: ({ overview: "hr.employees.view", employee_documents: "hr.employees.view", work_schedules: "hr.schedule_override.view" } as Record<string, string>)[page.slug.replace(/-/g, "_")] ?? page.permissionKey })) },
  { key: "library", title: "Library", slug: "library", iconKey: "LibraryBig", description: "Library catalogue, circulation and patrons", pages: makePages("library", "library", ["Browse books","NCTB","Circulation","Catalogue","Patrons","Overdue","Reports","Settings"]) },
  { key: "transport", title: "Transport", slug: "transport", iconKey: "Bus", description: "Routes, fleet vehicles and vehicle operations", pages: makePages("transport", "transport", ["Transport requests","Passenger assignments","Fuel","Maintenance","Reports","Settings"]).map((page) => page.slug === "transport-requests" ? { ...page, title: "Routes & Stops" } : page.slug === "passenger-assignments" ? { ...page, title: "Fleet Vehicles" } : page) },
  { key: "material-distribution", title: "Material Distribution", slug: "material-distribution", iconKey: "Package", description: "School material distribution and tracking", pages: makePages("material-distribution", "material-distribution", ["Distribution","Items & Stock","Requests","Returns","Reports","Settings"]).map((page) => page.slug === "items-stock" ? { ...page, permissionKey: "inventory.items.view" } : page.slug === "returns" ? { ...page, permissionKey: "material-distribution.distribution.view" } : page) },
  { key: "admin-service", title: "Admin Service", slug: "admin-service", iconKey: "FileText", description: "Internal service requests and collections", pages: makePages("admin-service", "admin-service", ["Service requests","Collections","Settings"]) },
  { key: "resources", title: "Resources", slug: "resources", iconKey: "FolderOpen", description: "Shared institutional documents and resources", pages: makePages("resources", "resources", ["Documents","Settings"]) },
  { key: "communications", title: "Communications", slug: "communications", iconKey: "MessagesSquare", description: "School messaging, templates and delivery tracking", pages: makePages("communications", "communications", ["New message","Messages","Templates","Delivery logs","Newsletters","Settings"]) },
  { key: "acl-system", title: "ACL & System", slug: "acl-system", iconKey: "LockKeyhole", description: "Users, roles, permissions and platform controls", pages: makePages("acl-system", "acl-system", ["Users","Roles","Permission catalog","Audit Trail","Institutions","SaaS Subscription","Print template catalog","Payment gateways","Attendance connections","Critical alerts","Feature announcements","Bank logs"]) },
  { key: "help-support", title: "Help & Support", slug: "help-support", iconKey: "CircleHelp", description: "Knowledge base and support workflows", pages: makePages("help-support", "help-support", ["Knowledge base","Support tickets"]) },
];
export const findModulePage = (moduleSlug: string, pageSlug: string) => {
  const module = SCHOOL_MODULES.find((item) => item.slug === moduleSlug);
  const page = module?.pages.find((item) => item.slug === pageSlug);
  return module && page ? { module, page } : null;
};
