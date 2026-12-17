import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { IGNORED_IMAGES } from "@/lib/site";
import {
  CONTENT_ROOT,
  getAssets,
  getCategories,
  getDoc,
  getDocs,
  getPageImages,
  resolveLink,
} from "@/lib/content";

// Runs against the real notes in the repo root.
const docs = getDocs();

function repoImages(dir = ""): string[] {
  const skip = new Set(["website", "node_modules", ".git", ".claude"]);
  return fs.readdirSync(path.join(CONTENT_ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    if (skip.has(e.name)) return [];
    const rel = dir ? `${dir}/${e.name}` : e.name;
    if (e.isDirectory()) return repoImages(rel);
    return /\.(svg|png|jpe?g|webp|gif)$/i.test(e.name) ? [rel] : [];
  });
}

describe("content", () => {
  it("finds categories and docs", () => {
    expect(getCategories().length).toBeGreaterThan(0);
    expect(docs.length).toBeGreaterThan(0);
  });

  it("has unique, URL-safe slugs and a title on every doc", () => {
    const slugs = docs.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const d of docs) {
      expect(d.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/);
      expect(d.title.trim()).not.toBe("");
    }
  });

  it("maps a README to its folder URL and returns undefined for a missing doc", () => {
    expect(getDoc("gitlab-ci")?.source).toBe("gitlab-ci/README.md");
    expect(resolveLink("", "Jenkins/README.md")).toBe("/jenkins");
    expect(getDoc("does/not/exist")).toBeUndefined();
    expect(resolveLink("", "nope/missing.md")).toBeUndefined();
  });

  it("makes the root README an Overview page in the first category", () => {
    const first = getCategories()[0];
    expect(first.docs[0].title).toBe("Overview");
    expect(first.docs[0].source).toBe("README.md");
  });

  it("links translations both ways and gives them short slugs", () => {
    const en = getDoc("gitlab-ci");
    expect(en?.lang).toBe("en");
    expect(en?.translations).toEqual({ en: "gitlab-ci", hi: "gitlab-ci/hi", hinglish: "gitlab-ci/hinglish" });
    expect(getDoc("gitlab-ci/hi")?.translations).toEqual(en?.translations);
    expect(getDoc("gitlab-ci/hinglish")?.title).toBe("GitLab CI");
  });

  it("shows untranslated pages in every language, translations only in their own", async () => {
    const { inLang } = await import("@/lib/lang");
    const hindi = docs.filter((d) => inLang(d, "hi")).map((d) => d.slug);
    expect(hindi).toContain("jenkins/hi");
    expect(hindi).toContain("resources"); // English only, so it stays
    expect(hindi).not.toContain("jenkins");
    expect(hindi).not.toContain("jenkins/hinglish");
  });

  it("never titles a doc 'Concept'", () => {
    expect(docs.filter((d) => d.title === "Concept")).toEqual([]);
  });

  it("shows every repo image on at least one page", () => {
    const shown = new Set(docs.flatMap(getPageImages));
    const missing = repoImages().filter((img) => !IGNORED_IMAGES.includes(img) && !shown.has(img));
    expect(missing).toEqual([]);
  });

  it("has a light and a dark SVG for every diagram, and uses every diagram", () => {
    const used = new Set<string>();
    for (const d of docs)
      for (const [, name] of d.body.matchAll(/diagrams\/svg\/([\w-]+)-(?:light|dark)\.svg/g)) {
        used.add(name);
        const pair = ["light", "dark"].map((t) => `diagrams/svg/${name}-${t}.svg`);
        expect(getPageImages(d), `${name} on ${d.source}`).toEqual(expect.arrayContaining(pair));
      }
    const sources = fs.readdirSync(path.join(CONTENT_ROOT, "diagrams")).filter((f) => f.endsWith(".json"));
    expect([...used].sort()).toEqual(sources.map((f) => path.basename(f, ".json")).sort());
  });

  it.each(["light", "dark"])("links every page from the %s mind map", (theme) => {
    const svg = fs.readFileSync(path.join(CONTENT_ROOT, `diagrams/svg/mind-map-${theme}.svg`), "utf8");
    const links = new Set([...svg.matchAll(/<a href="\/([^"]+)"/g)].map((m) => m[1]));
    expect([...links].sort()).toEqual(docs.map((d) => d.slug).sort());
  });

  it("gives an image-only folder its own page", () => {
    const page = getDoc("resources");
    expect(page?.source).toBe("resources");
    expect(page?.images.length).toBeGreaterThan(0);
  });

  it("never serves files from website/, .git or .claude", () => {
    expect(getAssets().filter((a) => /^(website|\.git|\.claude)(\/|$)/.test(a))).toEqual([]);
  });

  it("works on a temp repo: empty notes, name-matched and unlinked images", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "notes-"));
    const w = (rel: string, body = "") => {
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.writeFileSync(path.join(root, rel), body);
    };
    w("01_Basics/README.md", "# Basics\n\nIntro paragraph that is long enough to be the description.");
    w("01_Basics/validation-vs-escaping.md", "# Validation\n");
    w("01_Basics/empty.md");
    w("01_Basics/validation.svg", "<svg/>");
    w("01_Basics/stray.png", "x");
    w("01_Basics/deep/diagram.svg", "<svg/>");

    process.env.CONTENT_DIR = root;
    const { vi } = await import("vitest");
    vi.resetModules();
    const c = await import("@/lib/content");
    delete process.env.CONTENT_DIR;

    expect(c.getDoc("basics")?.description).toMatch(/^Intro paragraph/);
    expect(c.getDoc("basics/empty")?.empty).toBe(true);
    expect(c.getDoc("basics/validation-vs-escaping")?.images).toContain("01_Basics/validation.svg");
    expect(c.getDoc("basics")?.images).toContain("01_Basics/stray.png");
    expect(c.getDoc("basics/deep")?.images).toEqual(["01_Basics/deep/diagram.svg"]);
    fs.rmSync(root, { recursive: true, force: true });
  });
});
