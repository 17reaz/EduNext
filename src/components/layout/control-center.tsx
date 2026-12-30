import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowUp, CornerDownLeft, LayoutGrid, Search, UserRound, X } from "lucide-react";
import type { ModuleConfig } from "@/config/school-modules";

type SearchItem = { title: string; section: string; subtitle: string; route: string; icon: "dashboard" | "profile" | "page" };

export default function ControlCenter({ modules, canViewDashboard, canUseSms }: { modules: ModuleConfig[]; canViewDashboard: boolean; canUseSms: boolean }) {
  const navigate = useNavigate();
  const items: SearchItem[] = useMemo(() => [
    ...(canViewDashboard ? [{ title: "Dashboard", section: "Pages", subtitle: "Dashboard", route: "/app", icon: "dashboard" as const }] : []),
    ...(canUseSms ? [{ title: "SMS", section: "Pages", subtitle: "Communications  ›  SMS", route: "/app?module=sms&page=send", icon: "page" as const }] : []),
    ...modules.flatMap((module) => module.pages.map((page) => ({ title: page.title, section: "Pages", subtitle: module.title + "  ›  " + page.title, route: page.route, icon: "page" as const }))),
  ], [modules, canViewDashboard, canUseSms]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return items.slice(0, 30);
    return items.filter((item) => (item.title + " " + item.subtitle).toLowerCase().includes(normalized)).slice(0, 40);
  }, [query]);

  function showControlCenter() {
    setQuery("");
    setActiveIndex(0);
    setOpen(true);
  }

  useEffect(() => {
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) setOpen(false);
        else showControlCenter();
      }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus());
  }, [open]);

  function openItem(item: SearchItem | undefined) {
    if (!item) return;
    navigate(item.route);
    setOpen(false);
  }

  function onInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      openItem(results[activeIndex]);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={showControlCenter}
        aria-label="Open Control Center search"
        title="Search (Ctrl+K)"
        className="group flex h-9 min-w-0 items-center gap-2 rounded-md border bg-background px-3 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search className="size-4 shrink-0" />
        <span className="hidden min-w-0 flex-1 truncate xl:inline">Search pages, students, employees...</span>
        <kbd className="hidden rounded border bg-muted px-1.5 py-0.5 font-sans text-[10px] text-muted-foreground xl:inline-flex">Ctrl K</kbd>
      </button>

      {open && createPortal((
        <div className="fixed inset-0 z-[100] flex items-start justify-center bg-background/55 px-2 pt-[10vh] backdrop-blur-sm sm:px-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-label="Control center" className="flex max-h-[78vh] w-full max-w-[640px] flex-col overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-xl">
            <div className="border-b px-4 pb-3 pt-4 sm:px-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">Control center</span>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close search" className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
              </div>
              <div className="flex items-center gap-3">
                <Search className="size-5 shrink-0 text-muted-foreground" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
                  onKeyDown={onInputKeyDown}
                  placeholder="Search pages and modules..."
                  className="h-8 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/80 sm:text-base"
                />
                {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="rounded p-1 text-muted-foreground hover:bg-muted"><X className="size-4" /></button>}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-3">
              <div className="px-2 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Pages</div>
              {results.length ? (
                <div className="space-y-0.5">
                  {results.map((item, index) => {
                    const Icon = item.icon === "dashboard" ? LayoutGrid : item.icon === "profile" ? UserRound : LayoutGrid;
                    return (
                      <button
                        key={item.route}
                        type="button"
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => openItem(item)}
                        className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors ${activeIndex === index ? "bg-accent text-accent-foreground" : "hover:bg-muted/70"}`}
                      >
                        <Icon className="size-[18px] shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium">{item.title}</span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">{item.subtitle}</span>
                        </span>
                        {activeIndex === index && <CornerDownLeft className="size-4 shrink-0 text-muted-foreground" />}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="px-4 py-12 text-center">
                  <Search className="mx-auto size-6 text-muted-foreground/60" />
                  <p className="mt-3 text-sm font-medium">No matching pages found</p>
                  <p className="mt-1 text-xs text-muted-foreground">Try another page or module name.</p>
                </div>
              )}
            </div>

            <footer className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t px-4 py-2 text-[11px] text-muted-foreground sm:px-5">
              <span className="inline-flex items-center gap-1"><ArrowUp className="size-3" /><ArrowDown className="size-3" /> Navigate</span>
              <span className="inline-flex items-center gap-1"><CornerDownLeft className="size-3" /> Open</span>
              <span className="inline-flex items-center gap-1"><kbd className="rounded border px-1 py-0.5 font-sans">Esc</kbd> Close</span>
              <span className="ml-auto hidden sm:inline">Ctrl K to search</span>
            </footer>
          </section>
        </div>
      ), document.body)}
    </>
  );
}
