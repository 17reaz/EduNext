import { FaqList, SiteFooter, SiteHeader } from "./landing-page";

export default function FaqPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-5 py-16">
        <h1 className="mb-8 text-4xl font-bold tracking-tight">Frequently asked questions FAQ</h1>
        <FaqList />
      </main>
      <SiteFooter />
    </div>
  );
}
