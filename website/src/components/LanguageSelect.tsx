"use client";

import { useRouter } from "next/navigation";
import { ChevronDown, Languages } from "lucide-react";
import { setLanguagePreference } from "@/hooks/useLanguage";
import type { NavItem } from "@/lib/content";
import { LANGS, isLang, type Lang } from "@/lib/lang";

export default function LanguageSelect({ lang, current }: { lang: Lang; current?: NavItem }) {
  const router = useRouter();

  const change = (next: string) => {
    if (!isLang(next)) return;
    setLanguagePreference(next);
    // Jump to the same page in the new language when it exists.
    const target = current?.translations[next];
    if (target && target !== current?.slug) router.push(`/${target}`);
  };

  return (
    <label className="relative flex h-8 items-center gap-1.5 rounded-md border bg-muted/50 pr-7 pl-2 text-sm text-muted-foreground focus-within:ring-2 focus-within:ring-accent/40 hover:bg-muted">
      <Languages className="size-4 shrink-0" aria-hidden />
      <span className="sr-only">Language</span>
      <select
        value={lang}
        onChange={(e) => change(e.target.value)}
        className="cursor-pointer appearance-none bg-transparent text-foreground outline-none"
      >
        {LANGS.map((l) => (
          <option key={l.code} value={l.code} className="bg-background text-foreground">
            {l.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 size-3.5" aria-hidden />
    </label>
  );
}
