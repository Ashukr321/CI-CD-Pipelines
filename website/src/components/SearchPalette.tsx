"use client";

import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { FileText } from "lucide-react";
import type { NavCategory } from "@/lib/content";

// Every typed word must appear. cmdk's default fuzzy match lets "jenkins"
// match unrelated titles that merely contain those letters in order.
function wordsFilter(value: string, search: string, keywords?: string[]) {
  const hay = `${value} ${(keywords ?? []).join(" ")}`.toLowerCase();
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return words.every((w) => hay.includes(w)) ? 1 : 0;
}

export default function SearchPalette({
  nav,
  open,
  onOpenChange,
}: {
  nav: NavCategory[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Search topics"
      filter={wordsFilter}
      contentClassName="overflow-hidden rounded-xl border bg-card text-foreground shadow-2xl"
    >
      <Command.Input
        placeholder="Search topics…"
        className="h-12 w-full border-b bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground"
      />
      <Command.List className="max-h-[60vh] overflow-y-auto p-2">
        <Command.Empty className="py-8 text-center text-sm text-muted-foreground">No topics found.</Command.Empty>
        {nav.map((cat) => (
          <Command.Group key={cat.slug} heading={cat.title}>
            {cat.items.map((item) => (
              <Command.Item
                key={item.slug}
                value={item.slug}
                keywords={[item.title, item.group ?? "", cat.title]}
                onSelect={() => {
                  onOpenChange(false);
                  router.push(`/${item.slug}`);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-sm"
              >
                <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="truncate">{item.title}</span>
                {item.group && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{item.group}</span>}
              </Command.Item>
            ))}
          </Command.Group>
        ))}
      </Command.List>
    </Command.Dialog>
  );
}
