import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck, Users } from "lucide-react";

const features = [
  { icon: Users, tone: "bg-blue-600", title: "Student & staff management", description: "Keep student profiles, admissions and staff records organized in one workspace." },
  { icon: BookOpen, tone: "bg-emerald-600", title: "Academic operations", description: "Build a connected foundation for classes, sections, subjects and academic sessions." },
  { icon: GraduationCap, tone: "bg-amber-500", title: "School-focused workflows", description: "Bring everyday school administration into a clear, consistent digital experience." },
  { icon: ShieldCheck, tone: "bg-rose-600", title: "Role-based access", description: "Give school teams access based on their responsibilities and permissions." },
];

const stats = [
  { label: "Students", value: "1,248", tone: "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" },
  { label: "Teachers & staff", value: "86", tone: "bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" },
  { label: "Classes", value: "32", tone: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200" },
  { label: "Attendance", value: "94.8%", tone: "bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200" },
];

const container = "mx-auto max-w-6xl px-5 sm:px-8";
const primaryBtn = "inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700";

export default function LandingPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
        <div className={`${container} flex items-center justify-between py-3`}>
          <Link to="/" className="flex items-center gap-2 text-xl font-bold">
            <span className="grid size-9 place-items-center rounded-lg bg-blue-600 text-white"><GraduationCap className="size-5" /></span>
            EduNex
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            <a href="#features" className="hidden px-3 py-2 text-muted-foreground hover:text-foreground sm:inline">Features</a>
            <Link to="/schools" className="hidden px-3 py-2 text-muted-foreground hover:text-foreground sm:inline">Schools</Link>
            <Link to="/login" className="rounded-md px-3 py-2 hover:bg-muted">Log in</Link>
            <Link to="/app" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">Open ERP</Link>
          </nav>
        </div>
      </header>

      <section className="bg-gradient-to-b from-blue-50 to-background dark:from-blue-950/40">
        <div className={`${container} pb-20 pt-20 text-center`}>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            A clearer way to <span className="text-blue-600 dark:text-blue-400">manage your school.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted-foreground">
            EduNex brings school administration, people and academic operations into one secure digital workspace, so your team spends less time on paperwork and more time supporting learning.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/signup" className={primaryBtn}>Get started <ArrowRight className="size-4" /></Link>
            <Link to="/schools" className="rounded-lg border bg-background px-6 py-3 text-sm font-semibold hover:bg-muted">Explore schools</Link>
          </div>

          <div className="mt-14 overflow-hidden rounded-2xl border bg-card text-left shadow-2xl shadow-blue-900/10 md:flex">
            <aside className="bg-slate-900 p-4 text-sm text-slate-300 md:w-52">
              <p className="mb-3 px-3 font-semibold text-white">EduNex Workspace</p>
              {["Overview", "Students", "Staff", "Classes", "Attendance"].map((item, i) => (
                <p key={item} className={`rounded-md px-3 py-2 ${i === 0 ? "bg-blue-600 text-white" : ""}`}>{item}</p>
              ))}
            </aside>
            <div className="flex-1 p-6">
              <h2 className="font-semibold">School overview</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {stats.map(({ label, value, tone }) => (
                  <div key={label} className={`rounded-xl p-4 ${tone}`}>
                    <p className="text-xs">{label}</p>
                    <p className="mt-2 text-2xl font-bold">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border p-4 text-xs">
                <span className="mr-2 text-sm font-medium">Team roles</span>
                {["Owner", "Admin", "Staff"].map((role) => <span key={role} className="rounded-md bg-muted px-3 py-1.5">{role}</span>)}
              </div>
              <p className="mt-4 text-xs text-muted-foreground">Illustrative preview · Sample figures, not live school data</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className={`${container} scroll-mt-20 py-20`}>
        <h2 className="text-center text-3xl font-bold tracking-tight">The essentials of school management, together.</h2>
        <p className="mt-3 text-center text-muted-foreground">Start with the core workflows and expand as your school's needs grow.</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {features.map(({ icon: Icon, tone, title, description }) => (
            <article key={title} className="flex gap-4 rounded-2xl border bg-card p-6 transition hover:-translate-y-1 hover:shadow-lg motion-reduce:transform-none">
              <span className={`grid size-12 shrink-0 place-items-center rounded-xl text-white ${tone}`}><Icon className="size-6" /></span>
              <div>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={`${container} pb-20`}>
        <div className="rounded-3xl bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-14 text-center text-white">
          <h2 className="text-3xl font-bold">Ready to bring your school operations together?</h2>
          <p className="mt-3 text-blue-100">Create your EduNex account and set up your school workspace.</p>
          <Link to="/signup" className="mt-7 inline-flex items-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
            Create an account <ArrowRight className="size-4" />
          </Link>
        </div>
      </section>

      <footer className="border-t">
        <div className={`${container} flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-muted-foreground`}>
          <span>© {new Date().getFullYear()} EduNex</span>
          <div className="flex gap-4">
            <Link to="/schools" className="hover:text-foreground">Schools</Link>
            <Link to="/login" className="hover:text-foreground">Login</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur">
      <div className={`${container} flex items-center justify-between py-3`}>
        <Link to="/" className="flex items-center gap-2 text-xl font-bold">
          <span className="grid size-9 place-items-center rounded-lg bg-blue-600 text-white"><GraduationCap className="size-5" /></span>
          EduNex
        </Link>
        <nav className="flex items-center gap-2 text-sm">
          <Link to="/#features" className="hidden px-3 py-2 text-muted-foreground hover:text-foreground sm:inline">Features</Link>
          <Link to="/schools" className="hidden px-3 py-2 text-muted-foreground hover:text-foreground sm:inline">Schools</Link>
          <Link to="/faq" className="px-3 py-2 text-muted-foreground hover:text-foreground">FAQ</Link>
          <Link to="/login" className="rounded-md px-3 py-2 hover:bg-muted">Log in</Link>
          <Link to="/app" className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700">Open ERP</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t">
      <div className={`${container} flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-muted-foreground`}>
        <span>© {new Date().getFullYear()} EduNex</span>
        <div className="flex gap-4">
          <Link to="/schools" className="hover:text-foreground">Schools</Link>
          <Link to="/faq" className="hover:text-foreground">FAQ</Link>
          <Link to="/login" className="hover:text-foreground">Login</Link>
        </div>
      </div>
    </footer>
  );
}

const faqItems = [
  {
    question: "What is EduNex?",
    answer: "EduNex is a school management workspace that brings student, staff, academic and administrative workflows together.",
  },
  {
    question: "Can one account manage multiple schools?",
    answer: "Yes. Your account can belong to multiple school workspaces, with access controlled separately for each school.",
  },
  {
    question: "Can I invite teachers and staff?",
    answer: "School owners and authorized administrators can invite team members and assign the roles available in their school.",
  },
  {
    question: "Are school records private?",
    answer: "School data is scoped to its school workspace and protected by role-based permissions and database access policies.",
  },
  {
    question: "Can schools configure roles and permissions?",
    answer: "Yes. Authorized school administrators can configure roles and assign granular permissions according to their workflows.",
  },
  {
    question: "How do I get started?",
    answer: "Create an account, set up your school workspace, and invite the team members who will help manage school operations.",
  },
];

export function FaqList() {
  return (
    <div className="space-y-3">
      {faqItems.map((item) => (
        <details key={item.question} className="group rounded-xl border bg-card p-5 open:border-primary/30">
          <summary className="cursor-pointer list-none pr-6 text-sm font-semibold marker:hidden">
            <span className="flex items-center justify-between gap-4">
              {item.question}
              <span className="text-muted-foreground transition-transform group-open:rotate-180">⌄</span>
            </span>
          </summary>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{item.answer}</p>
        </details>
      ))}
    </div>
  );
}
