"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Infinity as InfinityIcon, PanelLeft, Search, X } from "lucide-react";
import type { NavCategory } from "@/lib/content";
import { SITE } from "@/lib/site";
import { useLanguage } from "@/hooks/useLanguage";
import LanguageSelect from "./LanguageSelect";
import SidebarNav from "./SidebarNav";
import SearchPalette from "./SearchPalette";
import ThemeToggle from "./ThemeToggle";
import ZoomControls from "./ZoomControls";

const noop = () => () => {};
const modKey = () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl");

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="flex items-center gap-2 font-semibold tracking-tight">
      <span className="grid size-7 place-items-center rounded-lg bg-accent/15 text-accent">
        <InfinityIcon className="size-4.5" aria-hidden />
      </span>
      <span className="truncate">{SITE.shortName}</span>
    </Link>
  );
}

export default function DocsShell({ nav, children }: { nav: NavCategory[]; children: React.ReactNode }) {
  const pathname = usePathname();
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const mod = useSyncExternalStore(noop, modKey, () => "Ctrl");
  const { lang, current, visibleNav } = useLanguage(nav);

  const toggleSidebar = useCallback(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) setDesktopOpen((o) => !o);
    else setMobileOpen((o) => !o);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      const ctrl = e.ctrlKey || e.metaKey;
      // e.code, not e.key: works with Shift held and on non-US layouts.
      if (ctrl && !e.altKey && e.code === "KeyK") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (ctrl && !e.altKey && !e.shiftKey && e.code === "KeyB") {
        e.preventDefault();
        toggleSidebar();
      } else if (!typing && !ctrl && !e.altKey && e.code === "Slash") {
        e.preventDefault();
        if (e.shiftKey) toggleSidebar();
        else setSearchOpen(true);
      } else if (e.key === "Escape") {
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleSidebar]);

  const closeMobile = () => setMobileOpen(false);

  return (
    <div className="flex min-h-dvh">
      {/* Desktop sidebar: width animates, the inner wrapper keeps 16rem so nothing reflows */}
      <aside
        aria-label="Topics"
        className={`sticky top-0 hidden h-dvh shrink-0 overflow-hidden bg-background transition-[width,visibility] duration-300 ease-in-out lg:block ${
          desktopOpen ? "visible w-64 border-r" : "invisible w-0"
        }`}
      >
        <div className="flex h-full w-64 flex-col">
          <div className="flex h-14 shrink-0 items-center border-b px-4">
            <Brand />
          </div>
          <div className="flex-1 overflow-y-auto px-2 py-3">
            <SidebarNav nav={visibleNav} pathname={pathname} />
          </div>
        </div>
      </aside>

      {/* Mobile drawer */}
      <div
        className={`fixed inset-0 z-40 transition-[visibility] duration-300 lg:hidden ${mobileOpen ? "visible" : "invisible"}`}
        inert={!mobileOpen}
      >
        <div
          aria-hidden
          onClick={closeMobile}
          className={`absolute inset-0 bg-black/60 transition-opacity duration-300 ${mobileOpen ? "opacity-100" : "opacity-0"}`}
        />
        <aside
          aria-label="Topics"
          className={`absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r bg-background transition-transform duration-300 ease-in-out ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
            <Brand onClick={closeMobile} />
            <button
              type="button"
              onClick={closeMobile}
              aria-label="Close sidebar"
              className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-2 py-3">
            <SidebarNav nav={visibleNav} pathname={pathname} onNavigate={closeMobile} />
          </div>
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="Toggle sidebar"
            title={`Toggle sidebar (${mod}+B)`}
            className="grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <PanelLeft className="size-4" />
          </button>
          <div className="mx-1 h-4 w-px bg-border" />
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-8 w-full min-w-0 max-w-sm items-center gap-2 rounded-md border bg-muted/50 px-2.5 text-sm text-muted-foreground hover:bg-muted"
          >
            <Search className="size-4 shrink-0" />
            <span className="flex-1 truncate text-left">Search topics…</span>
            <kbd className="hidden rounded border bg-background px-1.5 font-mono text-[10px] sm:inline">
              {mod} K
            </kbd>
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <LanguageSelect lang={lang} current={current} />
            <ZoomControls />
            <ThemeToggle />
          </div>
        </header>
        <main className="flex-1 [zoom:var(--zoom,100%)]">{children}</main>
      </div>

      <SearchPalette nav={visibleNav} open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
