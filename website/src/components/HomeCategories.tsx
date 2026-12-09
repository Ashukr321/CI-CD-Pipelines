"use client";

import Link from "next/link";
import { useLanguage } from "@/hooks/useLanguage";
import type { NavCategory } from "@/lib/content";

/** Category cards on the home page, in the chosen language. */
export default function HomeCategories({ nav }: { nav: NavCategory[] }) {
  const { visibleNav } = useLanguage(nav);

  return (
    <section className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {visibleNav.map((cat) => (
        <div key={cat.slug} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition-shadow hover:shadow-md">
          <h2 className="text-sm font-semibold">{cat.title}</h2>
          <ul className="mt-3 space-y-1.5">
            {cat.items.map((d) => (
              <li key={d.slug}>
                <Link href={`/${d.slug}`} className="text-sm text-muted-foreground hover:text-accent">
                  {d.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
