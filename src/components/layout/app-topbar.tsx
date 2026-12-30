import { useEffect, useRef, useState } from "react";
import ControlCenter from "@/components/layout/control-center";
import { Link } from "react-router-dom";
import { useTheme } from "next-themes";
import {
  Bell, BookOpen, ChevronDown, CircleHelp, Expand, Languages, LayoutGrid,
  LogOut, Mail, Menu, Moon, PanelLeft, Settings, Sun, UserRound,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import type { ModuleConfig } from "@/config/school-modules";

type AppTopbarProps = {
  user: User | null;
  roleName: string;
  schoolName: string;
  onMenuClick: () => void;
  onLogout: () => void;
  busy: boolean;
  onWideChange: (wide: boolean) => void;
  wide: boolean;
  modules: ModuleConfig[];
  canViewDashboard: boolean;
  canUseSms: boolean;
};

export default function AppTopbar({
  user, roleName, schoolName, onMenuClick, onLogout, busy, onWideChange, wide, modules, canViewDashboard, canUseSms,
}: AppTopbarProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const [language, setLanguage] = useState<"EN" | "BN">("EN");
  const { theme, setTheme } = useTheme();
  const fullName = String(user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? "School administrator");
  const email = user?.email ?? "";

  useEffect(() => {
    if (!profileOpen) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (target instanceof Node && !profileMenuRef.current?.contains(target)) {
        setProfileOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setProfileOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/95 px-3 backdrop-blur sm:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={onMenuClick} aria-label="Toggle sidebar" className="grid size-10 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <Menu className="size-5" />
        </button>
        <div className="min-w-0 pl-1 sm:pl-2">
          <p className="max-w-[min(42vw,20rem)] truncate text-sm font-semibold leading-5 text-foreground sm:max-w-[min(38vw,24rem)]" title={schoolName || "Your school"}>
            {schoolName || "Your school"}
          </p>
        </div>
      </div>

      <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-2">
        <div className="mr-1"><ControlCenter modules={modules} canViewDashboard={canViewDashboard} canUseSms={canUseSms} /></div>
        <Link to="/app?module=communications&page=messages" aria-label="Messages" title="Messages" className="relative grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
          <Mail className="size-[18px]" />
        </Link>
        <Link to="/app?module=teaching-self-care&page=inbox" aria-label="Open notifications inbox" title="Notifications inbox" className="relative grid size-9 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
          <Bell className="size-[18px]" />
          
        </Link>
        <Link to="/app?module=help-support&page=knowledge-base" className="hidden items-center gap-1 rounded-md px-2 py-2 text-sm font-medium text-rose-500 hover:bg-muted sm:inline-flex">
          <CircleHelp className="size-[18px]" /> Help
        </Link>
        <div ref={profileMenuRef} className="relative ml-1">
          <button type="button" onClick={() => setProfileOpen((open) => !open)} aria-expanded={profileOpen} aria-label="Open account menu" className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted ${profileOpen ? "bg-muted" : ""}`}>
            <span className="grid size-9 place-items-center rounded-full border bg-muted/60"><UserRound className="size-[18px] text-muted-foreground" /></span>
            <span className="hidden max-w-40 sm:block">
              <span className="block truncate text-sm font-medium leading-4">{fullName}</span>
              <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{roleName}</span>
            </span>
            <ChevronDown className={`hidden size-4 text-muted-foreground transition-transform sm:block ${profileOpen ? "rotate-180" : ""}`} />
          </button>

          {profileOpen && <>
            <section className="absolute right-0 top-[calc(100%+0.65rem)] z-50 w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-xl">
              <div className="border-b p-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-muted"><UserRound className="size-5 text-muted-foreground" /></span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{roleName}</p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">{email}</p>
                  </div>
                </div>
              </div>
              <div className="space-y-0.5 border-b p-2">
                <Link to="/app?module=teaching-self-care&page=my-profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted"><UserRound className="size-4 text-muted-foreground" /> My profile</Link>
                <Link to="/app/onboarding" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted"><BookOpen className="size-4 text-muted-foreground" /> Getting started</Link>
                <Link to="/app?module=acl-system&page=users" onClick={() => setProfileOpen(false)} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm hover:bg-muted"><Settings className="size-4 text-muted-foreground" /> User & access settings</Link>
              </div>
              <div className="space-y-3 border-b p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs font-medium"><Sun className="size-4 text-muted-foreground" /> Theme</span>
                  <div className="flex rounded-md bg-muted p-0.5">
                    {([{ value: "light", icon: Sun, label: "Light" }, { value: "dark", icon: Moon, label: "Dark" }, { value: "system", icon: LayoutGrid, label: "System" }] as const).map((item) => {
                      const Icon = item.icon;
                      return <button key={item.value} type="button" onClick={() => setTheme(item.value)} aria-label={item.label + " theme"} title={item.label} className={`grid size-8 place-items-center rounded ${theme === item.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}><Icon className="size-4" /></button>;
                    })}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs font-medium"><Languages className="size-4 text-muted-foreground" /> Language</span>
                  <div className="flex rounded-md bg-muted p-0.5">
                    {(["EN", "BN"] as const).map((item) => <button key={item} type="button" onClick={() => setLanguage(item)} aria-pressed={language === item} className={`h-8 min-w-10 rounded px-2 text-xs ${language === item ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}>{item}</button>)}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-xs font-medium"><Expand className="size-4 text-muted-foreground" /> Content width</span>
                  <div className="flex rounded-md bg-muted p-0.5">
                    <button type="button" onClick={() => onWideChange(false)} aria-label="Comfortable content width" aria-pressed={!wide} className={`grid size-8 place-items-center rounded ${!wide ? "bg-background shadow-sm" : "text-muted-foreground"}`}><PanelLeft className="size-4" /></button>
                    <button type="button" onClick={() => onWideChange(true)} aria-label="Full content width" aria-pressed={wide} className={`grid size-8 place-items-center rounded ${wide ? "bg-background shadow-sm" : "text-muted-foreground"}`}><Expand className="size-4" /></button>
                  </div>
                </div>
              </div>
              <div className="p-2">
                <button type="button" onClick={onLogout} disabled={busy} className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-rose-500 hover:bg-rose-500/10 disabled:opacity-60"><LogOut className="size-4" />{busy ? "Signing out..." : "Logout"}</button>
              </div>
            </section>
          </>}
        </div>
      </div>
    </header>
  );
}
