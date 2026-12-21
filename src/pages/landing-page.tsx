import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, GraduationCap, ShieldCheck, Users } from "lucide-react";

const features = [
  { icon: Users, title: "Student & staff management", description: "Keep student profiles, admissions and staff records organized in one workspace." },
  { icon: BookOpen, title: "Academic operations", description: "Build a connected foundation for classes, sections, subjects and academic sessions." },
  { icon: GraduationCap, title: "School-focused workflows", description: "Bring everyday school administration into a clear, consistent digital experience." },
  { icon: ShieldCheck, title: "Role-based access", description: "Give school teams access based on their responsibilities and permissions." },
];

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-background">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" className="flex items-center gap-2 text-xl font-bold tracking-tight">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground"><GraduationCap className="size-5" /></span>
          EduNex
        </Link>
        <nav className="flex items-center gap-3 text-sm">
          <Link to="/schools" className="hidden text-muted-foreground hover:text-foreground sm:inline">Schools</Link>
          <Link to="/login" className="rounded-md px-3 py-2 hover:bg-muted">Log in</Link>
          <Link to="/app" className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground hover:opacity-90">Open ERP</Link>
        </nav>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-20 pt-16 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:pb-28 lg:pt-24">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border bg-muted/50 px-3 py-1.5 text-xs font-medium text-muted-foreground">School management, made connected</p>
          <h1 className="mt-7 max-w-3xl text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl">A clearer way to <span className="text-primary">manage your school.</span></h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">EduNex brings school administration, people and academic operations into one secure digital workspace—so your team can spend less time managing paperwork and more time supporting learning.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/signup" className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-medium text-primary-foreground hover:opacity-90">Get started <ArrowRight className="size-4" /></Link>
            <Link to="/schools" className="rounded-md border px-5 py-3 text-sm font-medium hover:bg-muted">Explore schools</Link>
          </div>
          <p className="mt-5 text-xs text-muted-foreground">One platform. Separate school workspaces. Connected operations.</p>
        </div>
        <div className="relative">
          <div className="absolute -inset-6 rounded-full bg-primary/5 blur-3xl" />
          <div className="relative rounded-2xl border bg-card p-5 shadow-xl shadow-primary/5 sm:p-7">
            <div className="flex items-center justify-between border-b pb-5">
              <div><p className="text-xs text-muted-foreground">EDUNEX WORKSPACE</p><h2 className="mt-1 font-semibold">School overview</h2></div>
              <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">Workspace</span>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[["Students","1,248"],["Teachers & staff","86"],["Classes","32"],["Attendance","94.8%"]].map(([label,value]) => <div key={label} className="rounded-xl border bg-muted/30 p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p></div>)}
            </div>
            <div className="mt-4 rounded-xl border p-4">
              <div className="flex items-center justify-between"><p className="text-sm font-medium">Built for school teams</p><Users className="size-4 text-muted-foreground" /></div>
              <div className="mt-4 flex gap-2">{["Owner","Admin","Staff"].map((role) => <span key={role} className="rounded-md bg-muted px-3 py-2 text-xs">{role}</span>)}</div>
            </div>
            <p className="mt-4 text-[11px] text-muted-foreground">Illustrative preview · Sample figures, not live school data</p>
          </div>
        </div>
      </section>

      <section className="border-y bg-muted/20">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8">
          <div className="max-w-2xl"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">One connected platform</p><h2 className="mt-3 text-3xl font-semibold tracking-tight">The essentials of school management, together.</h2><p className="mt-3 text-sm leading-6 text-muted-foreground">Start with the core workflows and expand as your school's needs grow.</p></div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({icon:Icon,title,description}) => <article key={title} className="rounded-xl border bg-background p-5"><span className="grid size-10 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="size-5" /></span><h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p></article>)}
          </div>
        </div>
      </section>

      <section className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-16 sm:px-8 md:flex-row md:items-center">
        <div><h2 className="text-2xl font-semibold tracking-tight">Ready to bring your school operations together?</h2><p className="mt-2 text-sm text-muted-foreground">Create your EduNex account and set up your school workspace.</p></div>
        <Link to="/signup" className="inline-flex shrink-0 items-center gap-2 rounded-md bg-primary px-5 py-3 text-sm font-medium text-primary-foreground">Create an account <ArrowRight className="size-4" /></Link>
      </section>
      <footer className="border-t"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-muted-foreground sm:px-8"><span>© {new Date().getFullYear()} EduNex</span><div className="flex gap-4"><Link to="/schools" className="hover:text-foreground">Schools</Link><Link to="/login" className="hover:text-foreground">Login</Link></div></div></footer>
    </main>
  );
}
