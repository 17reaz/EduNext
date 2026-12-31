import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  CalendarCheck,
  Check,
  ChevronRight,
  GraduationCap,
  Layers3,
  LockKeyhole,
  Menu,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Users,
  WalletCards,
  X,
} from "lucide-react";

const features = [
  { icon: GraduationCap, title: "Student information", description: "Keep student profiles, guardian details, documents and academic history connected in one place.", tone: "blue" },
  { icon: ClipboardIcon, title: "Admissions", description: "Organise applications and follow each applicant through a clearer admission workflow.", tone: "gold" },
  { icon: BookOpen, title: "Academic management", description: "Bring sessions, classes, sections and subjects into a consistent academic structure.", tone: "teal" },
  { icon: Users, title: "Staff & people", description: "Maintain staff records, invite your team and organise responsibilities across the school.", tone: "violet" },
  { icon: CalendarCheck, title: "Daily operations", description: "Give your team a shared workspace for the everyday work that keeps a school moving.", tone: "rose" },
  { icon: MessageSquareText, title: "School communication", description: "Keep school notices and guardian communication closer to the records they relate to.", tone: "cyan" },
];

function ClipboardIcon({ className }: { className?: string }) {
  return <Layers3 className={className} />;
}

const roles = [
  { name: "School owner", detail: "A clear view of the school workspace and its administration.", initials: "OW", tone: "bg-amber-100 text-amber-800" },
  { name: "Administrator", detail: "Manage school workflows and coordinate the team.", initials: "AD", tone: "bg-blue-100 text-blue-800" },
  { name: "Teacher & staff", detail: "Focus on the tasks and information relevant to each role.", initials: "TS", tone: "bg-emerald-100 text-emerald-800" },
];

const steps = [
  { number: "01", title: "Create your account", text: "Start with your email and create an EduNex account." },
  { number: "02", title: "Set up your school", text: "Add your school details and open its dedicated workspace." },
  { number: "03", title: "Bring your team in", text: "Invite colleagues and assign access based on their responsibilities." },
];

const container = "mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10";

export default function LandingPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-white text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className={`${container} flex h-[76px] items-center justify-between`}>
          <Link to="/" className="group flex items-center gap-3" aria-label="EduNex home">
            <span className="grid size-10 place-items-center rounded-xl bg-[#102747] text-[#e8bd67] shadow-lg shadow-slate-900/10 transition group-hover:rotate-[-4deg]">
              <GraduationCap className="size-6" strokeWidth={2.1} />
            </span>
            <span className="text-[21px] font-extrabold tracking-[-0.06em] text-[#102747]">EduNex<span className="text-[#c7953e]">.</span></span>
          </Link>

          <nav className="hidden items-center gap-8 text-[13px] font-semibold text-slate-600 lg:flex" aria-label="Main navigation">
            <a href="#platform" className="transition hover:text-[#102747]">Platform</a>
            <a href="#features" className="transition hover:text-[#102747]">Features</a>
            <a href="#how-it-works" className="transition hover:text-[#102747]">How it works</a>
            <Link to="/schools" className="transition hover:text-[#102747]">Schools</Link>
            <Link to="/faq" className="transition hover:text-[#102747]">FAQ</Link>
          </nav>

          <div className="hidden items-center gap-3 sm:flex">
            <Link to="/login" className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100">Log in</Link>
            <Link to="/signup" className="inline-flex items-center gap-2 rounded-lg bg-[#102747] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-[#102747]/15 transition hover:-translate-y-0.5 hover:bg-[#19385f]">
              Get started <ArrowUpRight className="size-4" />
            </Link>
          </div>

          <details className="group relative sm:hidden">
            <summary className="grid size-10 cursor-pointer list-none place-items-center rounded-lg border border-slate-200 text-slate-700 [&::-webkit-details-marker]:hidden">
              <Menu className="size-5 group-open:hidden" />
              <X className="hidden size-5 group-open:block" />
              <span className="sr-only">Toggle navigation</span>
            </summary>
            <nav className="absolute right-0 top-12 flex w-56 flex-col gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-xl" aria-label="Mobile navigation">
              <a href="#platform" className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-slate-50">Platform</a>
              <a href="#features" className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-slate-50">Features</a>
              <a href="#how-it-works" className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-slate-50">How it works</a>
              <Link to="/schools" className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-slate-50">Schools</Link>
              <Link to="/faq" className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-slate-50">FAQ</Link>
              <div className="my-1 border-t border-slate-100" />
              <Link to="/login" className="rounded-lg px-3 py-2.5 text-sm font-semibold hover:bg-slate-50">Log in</Link>
              <Link to="/signup" className="rounded-lg bg-[#102747] px-3 py-2.5 text-center text-sm font-semibold text-white">Create account</Link>
            </nav>
          </details>
        </div>
      </header>

      <section id="platform" className="relative isolate overflow-hidden bg-[#0d203b] text-white">
        <div className="pointer-events-none absolute -right-40 -top-52 size-[620px] rounded-full border border-white/[0.07]" />
        <div className="pointer-events-none absolute -right-20 -top-32 size-[440px] rounded-full border border-white/[0.07]" />
        <div className="pointer-events-none absolute bottom-[-260px] left-[-130px] size-[500px] rounded-full bg-[#c7953e]/10 blur-3xl" />
        <div className={`${container} relative grid min-h-[680px] items-center gap-14 py-20 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10 lg:py-24`}>
          <div className="animate-app-enter max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#e8bd67]/25 bg-[#e8bd67]/10 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#f1d28f]">
              <Sparkles className="size-3.5" /> A smarter school workspace
            </div>
            <h1 className="text-[clamp(2.8rem,5.6vw,5rem)] font-semibold leading-[1.06] tracking-[-0.065em]">
              Make school management feel <span className="text-[#e8bd67]">effortless.</span>
            </h1>
            <p className="mt-7 max-w-xl text-base leading-8 text-slate-300 sm:text-lg">
              Bring your school’s people, academic information and everyday administration together in one organised digital workspace.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link to="/signup" className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#e8bd67] px-6 py-4 text-sm font-bold text-[#102747] shadow-xl shadow-black/20 transition hover:-translate-y-0.5 hover:bg-[#f0cc82]">
                Create your school workspace <ArrowRight className="size-4" />
              </Link>
              <Link to="/schools" className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 px-6 py-4 text-sm font-semibold text-white transition hover:bg-white/10">
                Explore schools <ChevronRight className="size-4" />
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-medium text-slate-400">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="size-4 text-[#e8bd67]" /> School-scoped access</span>
              <span className="inline-flex items-center gap-2"><LockKeyhole className="size-4 text-[#e8bd67]" /> Role-based permissions</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[610px] animate-soft-pop lg:ml-auto">
            <div className="absolute -inset-5 rounded-[30px] bg-gradient-to-br from-[#e8bd67]/20 via-blue-400/10 to-transparent blur-2xl" />
            <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#f8fafc] shadow-[0_35px_100px_-30px_rgba(0,0,0,0.65)]">
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-8 place-items-center rounded-lg bg-[#102747] text-[#e8bd67]"><GraduationCap className="size-4" /></span>
                  <div><p className="text-xs font-extrabold tracking-tight text-[#102747]">EduNex Workspace</p><p className="mt-0.5 text-[10px] text-slate-400">School administration</p></div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700"><span className="size-1.5 rounded-full bg-emerald-500" /> Workspace preview</span>
              </div>
              <div className="grid min-h-[390px] grid-cols-[112px_1fr] sm:grid-cols-[145px_1fr]">
                <aside className="bg-[#122b4b] p-3 text-white">
                  <p className="mb-5 px-2 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">Workspace</p>
                  {[
                    { label: "Overview", icon: Building2, active: true },
                    { label: "Students", icon: GraduationCap },
                    { label: "Admissions", icon: BookOpen },
                    { label: "Staff", icon: Users },
                    { label: "Academics", icon: Layers3 },
                    { label: "Accounts", icon: WalletCards },
                  ].map(({ label, icon: Icon, active }) => (
                    <div key={label} className={`mb-1 flex items-center gap-2 rounded-lg px-2 py-2.5 text-[10px] font-medium ${active ? "bg-white/12 text-white" : "text-slate-400"}`}>
                      <Icon className="size-3.5 shrink-0" /><span className="truncate">{label}</span>
                    </div>
                  ))}
                  <div className="mt-7 rounded-lg border border-white/10 bg-white/[0.05] p-2.5">
                    <p className="text-[9px] font-semibold text-[#e8bd67]">Need a hand?</p>
                    <p className="mt-1 text-[8px] leading-4 text-slate-400">Keep your school team connected.</p>
                  </div>
                </aside>
                <div className="min-w-0 p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div><p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-slate-400">Monday · School overview</p><h2 className="mt-1 text-lg font-bold tracking-tight text-slate-800 sm:text-xl">Good morning, Admin</h2><p className="mt-1 text-[10px] text-slate-400">Here’s a snapshot of your school workspace.</p></div>
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#e9eef7] text-[10px] font-bold text-[#19385f]">AD</span>
                  </div>
                  <div className="mt-5 grid grid-cols-2 gap-2.5">
                    {[
                      { label: "Students", value: "1,248", note: "Student records", icon: GraduationCap, color: "text-blue-700 bg-blue-50" },
                      { label: "Teaching team", value: "86", note: "Staff profiles", icon: Users, color: "text-emerald-700 bg-emerald-50" },
                      { label: "Class groups", value: "32", note: "Academic setup", icon: BookOpen, color: "text-amber-700 bg-amber-50" },
                      { label: "Workspace", value: "Ready", note: "Core setup", icon: ShieldCheck, color: "text-violet-700 bg-violet-50" },
                    ].map(({ label, value, note, icon: Icon, color }) => (
                      <div key={label} className="rounded-xl border border-slate-200 bg-white p-3">
                        <div className="flex items-center justify-between gap-2"><span className="text-[9px] font-medium text-slate-500">{label}</span><span className={`grid size-6 place-items-center rounded-md ${color}`}><Icon className="size-3.5" /></span></div>
                        <p className="mt-2 text-xl font-bold tracking-tight text-slate-800">{value}</p><p className="mt-0.5 text-[8px] text-slate-400">{note}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between"><p className="text-[10px] font-bold text-slate-700">Workspace setup</p><span className="text-[9px] font-semibold text-emerald-600">Illustrative</span></div>
                    <div className="mt-3 space-y-2.5">
                      {["School profile", "Academic structure", "Team access"].map((item, index) => <div key={item} className="flex items-center gap-2"><span className="grid size-4 place-items-center rounded-full bg-emerald-50 text-emerald-600"><Check className="size-2.5" /></span><span className="text-[9px] text-slate-600">{item}</span><span className="ml-auto h-1 w-12 overflow-hidden rounded-full bg-slate-100"><span className="block h-full w-full rounded-full bg-emerald-500" /></span><span className="text-[8px] font-medium text-slate-400">{index === 2 ? "Access" : "Ready"}</span></div>)}
                    </div>
                  </div>
                </div>
              </div>
              <div className="border-t border-slate-200 bg-white px-5 py-2.5 text-center text-[9px] text-slate-400">Illustrative interface preview · Sample figures, not live school data</div>
            </div>
            <div className="absolute -bottom-5 -left-5 hidden items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xl sm:flex">
              <span className="grid size-9 place-items-center rounded-lg bg-[#fff5df] text-[#a97724]"><ShieldCheck className="size-5" /></span>
              <div><p className="text-[10px] font-bold text-slate-800">Access with purpose</p><p className="mt-0.5 text-[9px] text-slate-400">Roles built around your team</p></div>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 bg-white/[0.035]">
          <div className={`${container} grid grid-cols-2 gap-5 py-6 text-center sm:grid-cols-4`}>
            {["One connected workspace", "School-focused workflows", "Flexible team roles", "Access from any browser"].map((item) => <p key={item} className="text-[10px] font-semibold tracking-wide text-slate-300 sm:text-xs">{item}</p>)}
          </div>
        </div>
      </section>

      <section className={`${container} py-20 sm:py-24`}>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#b88736]">One connected platform</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.045em] text-[#102747] sm:text-4xl">Less admin friction. More room for learning.</h2>
          <p className="mt-4 text-sm leading-7 text-slate-500 sm:text-base">The moving parts of a school belong together. EduNex helps your team work from a shared, organised foundation.</p>
        </div>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, description, tone }) => {
            const toneClasses: Record<string, string> = {
              blue: "bg-blue-50 text-blue-700 ring-blue-100",
              gold: "bg-amber-50 text-amber-700 ring-amber-100",
              teal: "bg-teal-50 text-teal-700 ring-teal-100",
              violet: "bg-violet-50 text-violet-700 ring-violet-100",
              rose: "bg-rose-50 text-rose-700 ring-rose-100",
              cyan: "bg-cyan-50 text-cyan-700 ring-cyan-100",
            };
            return <article key={title} className="group rounded-2xl border border-slate-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-[#c9a45e]/60 hover:shadow-[0_18px_45px_-25px_rgba(16,39,71,0.28)]">
              <span className={`grid size-12 place-items-center rounded-xl ring-1 ${toneClasses[tone]}`}><Icon className="size-5" strokeWidth={1.8} /></span>
              <h3 className="mt-5 text-base font-bold tracking-tight text-[#102747]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#a8792c] opacity-0 transition group-hover:opacity-100">Explore platform <ArrowUpRight className="size-3.5" /></span>
            </article>;
          })}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-[#f6f8fb]">
        <div className={`${container} grid gap-12 py-20 lg:grid-cols-[0.85fr_1.15fr] lg:items-center lg:py-24`}>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#b88736]">Built for real school teams</p>
            <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.045em] text-[#102747] sm:text-4xl">Everyone gets the access they need. Nothing they don’t.</h2>
            <p className="mt-5 text-sm leading-7 text-slate-500 sm:text-base">Every school works a little differently. EduNex supports role-based access so responsibilities can be organised around the people who do the work.</p>
            <Link to="/signup" className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-[#102747] transition hover:gap-3">Set up your workspace <ArrowRight className="size-4 text-[#b88736]" /></Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {roles.map((role, index) => <article key={role.name} className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${index === 1 ? "sm:-translate-y-4" : ""}`}>
              <span className={`grid size-11 place-items-center rounded-xl text-xs font-extrabold ${role.tone}`}>{role.initials}</span>
              <h3 className="mt-5 text-sm font-bold text-[#102747]">{role.name}</h3>
              <p className="mt-2 text-xs leading-5 text-slate-500">{role.detail}</p>
              <div className="mt-5 flex items-center gap-1.5 border-t border-slate-100 pt-4 text-[10px] font-semibold text-emerald-700"><Check className="size-3.5" /> Role-based workspace</div>
            </article>)}
          </div>
        </div>
      </section>

      <section id="how-it-works" className={`${container} py-20 sm:py-24`}>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#b88736]">Get started in three steps</p>
          <h2 className="mt-4 text-3xl font-semibold tracking-[-0.045em] text-[#102747] sm:text-4xl">A simpler start for your school.</h2>
          <p className="mt-4 text-sm leading-7 text-slate-500">Start with the essentials, then bring more of your team and school workflows into EduNex.</p>
        </div>
        <div className="relative mt-12 grid gap-8 md:grid-cols-3">
          <div className="absolute left-[16%] right-[16%] top-6 hidden border-t border-dashed border-[#d8c49e] md:block" />
          {steps.map((step) => <article key={step.number} className="relative text-center">
            <span className="relative z-10 mx-auto grid size-12 place-items-center rounded-full border border-[#dfc48f] bg-white text-xs font-extrabold text-[#9a6d22] shadow-[0_0_0_7px_white]">{step.number}</span>
            <h3 className="mt-6 text-base font-bold text-[#102747]">{step.title}</h3>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-slate-500">{step.text}</p>
          </article>)}
        </div>
      </section>

      <section className="px-5 pb-20 sm:px-8 sm:pb-24">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[28px] bg-[#102747] px-7 py-14 text-center text-white sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute -right-20 -top-40 size-96 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-48 -left-16 size-80 rounded-full bg-[#c7953e]/15 blur-3xl" />
          <div className="relative mx-auto max-w-2xl">
            <span className="mx-auto grid size-12 place-items-center rounded-xl border border-[#e8bd67]/30 bg-[#e8bd67]/10 text-[#e8bd67]"><Building2 className="size-5" /></span>
            <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.22em] text-[#e8bd67]">Your school. One workspace.</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.045em] sm:text-4xl">Ready to make the everyday run better?</h2>
            <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-slate-300">Bring your school team together with a workspace designed around the way schools work.</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/signup" className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#e8bd67] px-6 py-3.5 text-sm font-bold text-[#102747] transition hover:-translate-y-0.5 hover:bg-[#f0cc82]">Create your account <ArrowRight className="size-4" /></Link>
              <Link to="/faq" className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10">Have questions? <ChevronRight className="size-4" /></Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className={`${container} grid gap-10 py-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]`}>
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-[-0.05em] text-[#102747]"><span className="grid size-8 place-items-center rounded-lg bg-[#102747] text-[#e8bd67]"><GraduationCap className="size-4" /></span>EduNex<span className="text-[#c7953e]">.</span></Link>
            <p className="mt-4 max-w-xs text-xs leading-6 text-slate-500">A connected digital workspace for the people and everyday work behind every school.</p>
          </div>
          <div><p className="text-xs font-bold text-[#102747]">Platform</p><div className="mt-4 flex flex-col gap-3 text-xs text-slate-500"><a href="#features" className="hover:text-[#102747]">Features</a><a href="#how-it-works" className="hover:text-[#102747]">How it works</a><Link to="/schools" className="hover:text-[#102747]">Schools</Link></div></div>
          <div><p className="text-xs font-bold text-[#102747]">Resources</p><div className="mt-4 flex flex-col gap-3 text-xs text-slate-500"><Link to="/faq" className="hover:text-[#102747]">FAQ</Link><Link to="/login" className="hover:text-[#102747]">Log in</Link></div></div>
          <div><p className="text-xs font-bold text-[#102747]">Get started</p><div className="mt-4 flex flex-col gap-3 text-xs text-slate-500"><Link to="/signup" className="hover:text-[#102747]">Create an account</Link><Link to="/app" className="hover:text-[#102747]">Open workspace</Link></div></div>
        </div>
        <div className="border-t border-slate-100"><div className={`${container} flex flex-col gap-2 py-5 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between`}><span>© {new Date().getFullYear()} EduNex. All rights reserved.</span><span>Designed to bring school operations closer together.</span></div></div>
      </footer>
    </main>
  );
}
