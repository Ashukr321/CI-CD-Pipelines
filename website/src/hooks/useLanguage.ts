"use client";

import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import type { NavCategory, NavItem } from "@/lib/content";
import { DEFAULT_LANG, inLang, isLang, type Lang } from "@/lib/lang";

const KEY = "lang";
const EVENT = "langchange";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function read(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    return isLang(v) ? v : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}

export function setLanguagePreference(lang: Lang) {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* private mode: choice lasts until reload */
  }
  window.dispatchEvent(new Event(EVENT));
}

/**
 * The language the site shows. A translated page you're reading wins (so a shared
 * /jenkins/hi link shows the Hindi sidebar); otherwise the saved choice, English by default.
 */
export function useLanguage(nav: NavCategory[]) {
  const preference = useSyncExternalStore(subscribe, read, () => DEFAULT_LANG);
  const pathname = usePathname();
  const current: NavItem | undefined = nav.flatMap((c) => c.items).find((i) => `/${i.slug}` === pathname);
  const translated = current && Object.keys(current.translations).length > 1;
  const lang = translated ? current.lang : preference;
  // Reading a translated page (e.g. via a link in the notes) makes that language the global choice.
  useEffect(() => {
    if (lang !== preference) setLanguagePreference(lang);
  }, [lang, preference]);
  const visibleNav = nav.map((c) => ({ ...c, items: c.items.filter((i) => inLang(i, lang)) }));
  return { lang, current, visibleNav };
}
