import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Markdown from "@/components/Markdown";
import { getDocs, getHeadings } from "@/lib/content";

describe("getHeadings", () => {
  it("skips code fences and h4s, and strips inline markdown", () => {
    const body = "## Use `npm ci`\n```yaml\n## not a heading\n```\n### A **[link](x.md)**\n#### Deep";
    expect(getHeadings(body)).toEqual([
      { id: "use-npm-ci", text: "Use npm ci", level: 2 },
      { id: "a-link", text: "A link", level: 3 },
    ]);
  });

  it.each(getDocs().map((d) => [d.source, d] as const))("matches the rendered anchors in %s", (_, d) => {
    const html = renderToStaticMarkup(<Markdown body={d.body} dir={d.dir} />);
    const rendered = [...html.matchAll(/<h[23] id="([^"]*)"/g)].map((m) => m[1]);
    const ids = getHeadings(d.body).map((h) => h.id);
    expect(ids).toEqual(rendered);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
