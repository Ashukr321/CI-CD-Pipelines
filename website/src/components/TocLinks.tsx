import type { Heading } from "@/lib/content";

/** Links to a note's sections, h3s indented under their h2. */
export default function TocLinks({ headings }: { headings: Heading[] }) {
  return (
    <ul className="mt-2 space-y-1.5 text-sm">
      {headings.map((h) => (
        <li key={h.id} className={h.level === 3 ? "pl-3" : undefined}>
          <a href={`#${h.id}`} className="text-muted-foreground hover:text-accent block wrap-break-word">
            {h.text}
          </a>
        </li>
      ))}
    </ul>
  );
}
