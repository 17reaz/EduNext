import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  GraduationCap,
  LockKeyhole,
  MessageCircleQuestion,
} from "lucide-react";

const faqs = [
  {
    question: "What is EduNex?",
    answer:
      "EduNex is a school management workspace that brings student information, admissions, academic administration, staff and everyday school operations together.",
  },
  {
    question: "Who can use EduNex?",
    answer:
      "Schools can create a workspace and invite the people involved in their operations. Access can be organised around roles and responsibilities within each school.",
  },
  {
    question: "Can one account be connected to more than one school?",
    answer:
      "Access is managed through school memberships. If an account is invited to multiple schools, the available workspace depends on its memberships and permissions.",
  },
  {
    question: "How do I create a school workspace?",
    answer:
      "Create an account, follow the school onboarding flow, and provide the requested school details. You can invite your team after the workspace has been created.",
  },
  {
    question: "How does EduNex protect school information?",
    answer:
      "EduNex is designed around school-scoped access and role-based permissions. Users should only be able to access information permitted by their school membership and assigned permissions.",
  },
  {
    question: "Can I explore EduNex before registering?",
    answer:
      "You can browse the public school directory and read these product FAQs. Create an account to begin the school workspace onboarding process.",
  },
];

const container = "mx-auto w-full max-w-5xl px-5 sm:px-8 lg:px-10";

export default function FaqPage() {
  return (
    <main className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className={`${container} flex h-[72px] items-center justify-between`}>
          <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-extrabold tracking-tight text-[#102747]" aria-label="EduNex home">
            <span className="grid size-9 place-items-center rounded-xl bg-[#102747] text-[#e8bd67]"><GraduationCap className="size-5" /></span>
            EduNex<span className="text-[#c7953e]">.</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/" className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 sm:inline-flex"><ArrowLeft className="size-4" /> Home</Link>
            <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100">Log in</Link>
            <Link to="/signup" className="inline-flex items-center gap-2 rounded-lg bg-[#102747] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#19385f]">Get started <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-[#102747] text-white">
        <div className="pointer-events-none absolute -right-24 -top-40 size-96 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -bottom-48 -left-20 size-96 rounded-full bg-[#c7953e]/10 blur-3xl" />
        <div className={`${container} relative py-16 text-center sm:py-20`}>
          <span className="mx-auto grid size-12 place-items-center rounded-xl border border-[#e8bd67]/25 bg-[#e8bd67]/10 text-[#e8bd67]"><MessageCircleQuestion className="size-6" /></span>
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#e8bd67]">Help & guidance</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">Frequently asked questions</h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">Helpful answers about getting started and managing your school workspace with EduNex.</p>
        </div>
      </section>

      <section className={`${container} py-12 sm:py-16`}>
        <div className="mx-auto max-w-3xl">
          <div className="mb-6 flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-[#eaf0f8] text-[#19385f]"><LockKeyhole className="size-5" /></span>
            <div><h2 className="text-lg font-bold text-[#102747]">About the platform</h2><p className="mt-0.5 text-xs text-slate-500">The essentials, all in one place.</p></div>
          </div>
          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {faqs.map((faq, index) => (
              <details key={faq.question} className="group px-5 py-1 sm:px-7">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5 text-left text-sm font-semibold text-[#102747] marker:hidden [&::-webkit-details-marker]:hidden">
                  <span className="flex items-start gap-3"><span className="mt-0.5 text-[10px] font-bold tracking-wider text-[#b88736]">0{index + 1}</span>{faq.question}</span>
                  <ChevronDown className="size-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-2xl pb-6 pl-7 text-sm leading-7 text-slate-600">{faq.answer}</p>
              </details>
            ))}
          </div>
          <div className="mt-8 rounded-2xl border border-[#e8bd67]/30 bg-[#fffaf0] p-6 sm:flex sm:items-center sm:justify-between sm:gap-5">
            <div><h2 className="font-bold text-[#102747]">Ready to get started?</h2><p className="mt-1 text-sm leading-6 text-slate-600">Create an account and set up your school workspace.</p></div>
            <Link to="/signup" className="mt-4 inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#102747] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#19385f] sm:mt-0">Create account <ArrowRight className="size-4" /></Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className={`${container} flex flex-col gap-3 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between`}>
          <span>© {new Date().getFullYear()} EduNex. All rights reserved.</span>
          <div className="flex items-center gap-4"><Link to="/" className="hover:text-[#102747]">Home</Link><Link to="/schools" className="hover:text-[#102747]">Schools</Link><Link to="/login" className="hover:text-[#102747]">Log in</Link></div>
        </div>
      </footer>
    </main>
  );
}
