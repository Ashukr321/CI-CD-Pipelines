"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { NavCategory } from "@/lib/content";

export default function SidebarNav({
  nav,
  pathname,
  onNavigate,
}: {
  nav: NavCategory[];
  pathname: string;
  onNavigate?: () => void;
}) {
  // undefined = follow the current page; a click pins it open or shut.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  return (
    <ul className="space-y-0.5">
      {nav.map((cat) => {
        const isActive = cat.items.some((i) => `/${i.slug}` === pathname);
        const open = toggled[cat.slug] ?? isActive;
        const listId = `nav-${cat.slug}`;
        return (
          <li key={cat.slug}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={listId}
              onClick={() => setToggled((t) => ({ ...t, [cat.slug]: !open }))}
              className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm font-medium hover:bg-muted ${
                isActive ? "text-foreground" : "text-foreground/90"
              }`}
            >
              {cat.title}
              <ChevronRight
                aria-hidden
                className={`size-4 text-muted-foreground transition-transform duration-300 ${open ? "rotate-90" : ""}`}
              />
            </button>
            <div
              id={listId}
              inert={!open}
              className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
                open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              }`}
            >
              <ul className="ml-3 min-h-0 overflow-hidden border-l pl-2">
                {cat.items.map((item, i) => {
                  const active = `/${item.slug}` === pathname;
                  const newGroup = item.group && item.group !== cat.items[i - 1]?.group;
                  return (
                    <li key={item.slug}>
                      {newGroup && (
                        <p className="px-2 pt-3 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                          {item.group}
                        </p>
                      )}
                      <Link
                        href={`/${item.slug}`}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        className={`block rounded-md px-2 py-1.5 text-sm ${
                          active
                            ? "bg-accent/10 font-medium text-accent"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        }`}
                      >
                        {item.title}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
