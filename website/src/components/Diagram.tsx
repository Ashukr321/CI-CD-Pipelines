import type { Diagram as DiagramFiles } from "@/lib/content";

/** A diagram in the active theme. Scrolls sideways instead of shrinking its labels. `links` makes the SVG's links work. */
export default function Diagram({ files, alt, links }: { files: DiagramFiles; alt: string; links?: boolean }) {
  const { width, height } = files;
  const size = { width, height, style: { minWidth: width * 0.8 } };
  return (
    // Spans, because Markdown puts images inside a <p>.
    <span className="not-prose my-6 block overflow-x-auto rounded-lg" tabIndex={0} role="group" aria-label="Scrollable diagram">
      {(["light", "dark"] as const).map((theme) => {
        const className = `mx-auto h-auto max-w-full ${theme === "light" ? "block dark:hidden" : "hidden dark:block"}`;
        return links ? (
          <object key={theme} data={files[theme]} type="image/svg+xml" aria-label={alt} className={className} {...size} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- SVG, nothing to optimise
          <img key={theme} src={files[theme]} alt={alt} loading="lazy" className={className} {...size} />
        );
      })}
    </span>
  );
}
