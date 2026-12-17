import fs from "node:fs";
import path from "node:path";
import { DEFAULT_LANG, inLang, parseLang, type Lang } from "./lang";
import { CATEGORY_ORDER, IGNORED_IMAGES, SITE } from "./site";

// Notes live one level above website/. Every page is prerendered, so these
// reads only happen at build time; turbopackIgnore stops Turbopack tracing the repo.
export const CONTENT_ROOT = process.env.CONTENT_DIR
  ? path.resolve(/*turbopackIgnore: true*/ process.env.CONTENT_DIR)
  : path.join(/*turbopackIgnore: true*/ process.cwd(), "..");

const SKIP_DIRS = new Set(["website", "node_modules", ".git", ".claude"]);
/** Theme-paired diagrams the notes link to: served as assets, but not a section of their own. */
const DIAGRAM_DIR = "diagrams";
const IMAGE_EXT = new Set([".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif"]);

export const MIME: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
};

const ACRONYMS: Record<string, string> = {
  ci: "CI",
  cd: "CD",
  cicd: "CI/CD",
  api: "API",
  apis: "APIs",
  aws: "AWS",
  css: "CSS",
  csrf: "CSRF",
  dns: "DNS",
  html: "HTML",
  http: "HTTP",
  https: "HTTPS",
  jwt: "JWT",
  pwa: "PWA",
  seo: "SEO",
  sha: "SHA",
  ssh: "SSH",
  ssl: "SSL",
  url: "URL",
  xss: "XSS",
  yaml: "YAML",
};

export type Doc = {
  slug: string;
  title: string;
  description: string;
  body: string;
  empty: boolean;
  /** Repo-relative folder the note lives in; relative links resolve from here. */
  dir: string;
  /** Repo-relative .md path, or the folder path for an image-only page. */
  source: string;
  categorySlug: string;
  categoryTitle: string;
  group?: string;
  lang: Lang;
  /** Slugs of this page in each language it exists in, itself included. */
  translations: Partial<Record<Lang, string>>;
  /** Images placed on the page that the body doesn't already show. */
  images: string[];
  visualizations: string[];
};

export type Category = { slug: string; title: string; docs: Doc[] };

type Content = {
  categories: Category[];
  docs: Doc[];
  bySlug: Map<string, Doc>;
  byPath: Map<string, Doc>;
  files: Set<string>;
  dirs: Set<string>;
  assets: string[];
  linkedImages: Map<string, string[]>;
};

const ext = (p: string) => path.posix.extname(p).toLowerCase();
const isImage = (p: string) => IMAGE_EXT.has(ext(p));
const isAsset = (p: string) => isImage(p) || ext(p) === ".html";
const isReadme = (p: string) => path.posix.basename(p).toLowerCase() === "readme.md";
/** README.md or a translation of it (README.hi.md…): takes its folder's name. */
const isReadmeLike = (p: string) => parseLang(path.posix.basename(p)).base.toLowerCase() === "readme";
const stripNumber = (name: string) => name.replace(/^\d+[_\-\s.]+/, "");

export function slugify(s: string): string {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** GitHub-style heading anchor, so links like INTEGRATION_GUIDE.md#stage-6-… keep working. */
export function headingId(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

export type Heading = { id: string; text: string; level: 2 | 3 };

/** The h2/h3 sections of a note, with the same ids Markdown gives them. */
export function getHeadings(body: string): Heading[] {
  const out: Heading[] = [];
  let fence = false;
  for (const line of body.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) fence = !fence;
    const m = !fence && /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = m[2].replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`]/g, "");
    out.push({ id: headingId(text), text, level: m[1].length as 2 | 3 });
  }
  return out;
}

function titleize(name: string): string {
  return stripNumber(name)
    .split(/[-_.\s]+/)
    .filter(Boolean)
    .map((w) => ACRONYMS[w.toLowerCase()] ?? w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

function folderTitle(dir: string): string {
  if (dir === "") return "Overview";
  const known = CATEGORY_ORDER.find((c) => c.dir === dir);
  return known ? known.title : titleize(path.posix.basename(dir));
}

function nameWords(p: string): string[] {
  return path.posix
    .basename(p, path.posix.extname(p))
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function listRepo(): { files: string[]; dirs: string[] } {
  const files: string[] = [];
  const dirs: string[] = [];
  const walk = (rel: string) => {
    const abs = path.join(/*turbopackIgnore: true*/ CONTENT_ROOT, rel);
    for (const e of fs.readdirSync(/*turbopackIgnore: true*/ abs, { withFileTypes: true })) {
      if (SKIP_DIRS.has(e.name)) continue;
      const child = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) {
        dirs.push(child);
        walk(child);
      } else if (e.isFile()) files.push(child);
    }
  };
  walk("");
  return { files, dirs };
}

function read(rel: string): string {
  return fs
    .readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ CONTENT_ROOT, rel), "utf8")
    .replace(/\r\n/g, "\n");
}

function splitTitle(raw: string, file: string): { title: string; body: string } {
  const lines = raw.split("\n");
  let fence = false;
  let h1: string | undefined;
  let h1Line = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*(```|~~~)/.test(lines[i])) fence = !fence;
    const m = !fence && /^#\s+(.+?)\s*#*\s*$/.exec(lines[i]);
    if (m) {
      h1 = m[1].replace(/[*`_]/g, "").trim();
      h1Line = i;
      break;
    }
  }
  const short = h1 !== undefined && h1.length <= 60;
  const body = short ? lines.filter((_, i) => i !== h1Line).join("\n") : raw;
  const base = path.posix.basename(file).toLowerCase();
  let title: string;
  if (isReadmeLike(file) || base === "concept.md") title = folderTitle(path.posix.dirname(file).replace(/^\.$/, ""));
  else if (short) title = h1!;
  else title = titleize(path.posix.basename(file, ".md"));
  return { title, body: body.trim() };
}

function describe(body: string): string {
  const blocks = body
    .replace(/(```|~~~)[\s\S]*?\1/g, "")
    .split(/\n\s*\n/)
    .map((b) => b.trim());
  for (const b of blocks) {
    if (/^(#|\||<|!\[|>|[-*+]\s|\d+\.\s|---|___)/.test(b)) continue;
    const text = b
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/[*_`]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (text.length < 40) continue; // skips language switchers and stray labels
    if (text.length <= 160) return text;
    return text.slice(0, 159).replace(/\s+\S*$/, "") + "…";
  }
  return "";
}

/** Resolve a link/src written in a note to a repo-relative path, or null if it leaves the repo. */
export function resolveRef(fromDir: string, ref: string): string | null {
  let clean = ref.split(/[?#]/)[0];
  if (!clean) return null;
  try {
    clean = decodeURIComponent(clean);
  } catch {
    /* keep as written */
  }
  const joined = clean.startsWith("/") ? clean.slice(1) : path.posix.join(fromDir, clean);
  const norm = path.posix.normalize(joined).replace(/\/$/, "");
  if (norm === "." || norm === "") return "";
  return norm.startsWith("..") ? null : norm;
}

const isExternal = (ref: string) => /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(ref);

function imageRefs(body: string, dir: string, files: Set<string>): string[] {
  const out: string[] = [];
  const re = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?[^)]*\)|<(?:img|source)\b[^>]*?\bsrc(?:set)?\s*=\s*["']([^"']+)["']/gi;
  for (const m of body.matchAll(re)) {
    const ref = m[1] ?? m[2];
    if (isExternal(ref)) continue;
    const rel = resolveRef(dir, ref);
    if (rel && files.has(rel)) out.push(rel);
  }
  return out;
}

function load(): Content {
  const { files: fileList, dirs: dirList } = listRepo();
  const files = new Set(fileList);
  const dirs = new Set(dirList);
  const assets = fileList.filter((f) => isAsset(f) && !IGNORED_IMAGES.includes(f)).sort();

  const topDirs = fs
    .readdirSync(/*turbopackIgnore: true*/ CONTENT_ROOT, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !SKIP_DIRS.has(e.name) && e.name !== DIAGRAM_DIR && !e.name.startsWith("."))
    .map((e) => e.name)
    .sort((a, b) => {
      const ia = CATEGORY_ORDER.findIndex((c) => c.dir === a);
      const ib = CATEGORY_ORDER.findIndex((c) => c.dir === b);
      return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib) || a.localeCompare(b);
    });

  const categories: Category[] = [];
  const docs: Doc[] = [];

  const makeDoc = (source: string, cat: Category, group: string | undefined, slug: string): Doc => {
    const { title, body } = splitTitle(read(source), source);
    return {
      slug,
      title,
      description: describe(body),
      body,
      empty: body === "",
      dir: path.posix.dirname(source).replace(/^\.$/, ""),
      source,
      categorySlug: cat.slug,
      categoryTitle: cat.title,
      group,
      lang: parseLang(path.posix.basename(source)).lang,
      translations: {},
      images: [],
      visualizations: [],
    };
  };

  const walk = (dir: string, cat: Category, groups: string[], slugParts: string[]) => {
    const inDir = (f: string) => path.posix.dirname(f) === dir;
    const mds = fileList
      .filter((f) => inDir(f) && ext(f) === ".md")
      .sort((a, b) => Number(isReadme(b)) - Number(isReadme(a)) || a.localeCompare(b));
    const group = groups.length ? groups.join(" › ") : undefined;
    const dirAssets = assets.filter(inDir);

    if (mds.length === 0 && dirAssets.length > 0) {
      // A folder of diagrams with no notes still gets a page.
      cat.docs.push({
        slug: slugParts.join("/"),
        title: folderTitle(dir),
        description: `Diagrams in ${folderTitle(dir)}.`,
        body: "",
        empty: false,
        dir,
        source: dir,
        categorySlug: cat.slug,
        categoryTitle: cat.title,
        group: groups.length > 1 ? groups.slice(0, -1).join(" › ") : undefined,
        lang: DEFAULT_LANG,
        translations: {},
        images: dirAssets.filter(isImage),
        visualizations: [],
      });
    }
    for (const md of mds) {
      const { lang } = parseLang(path.posix.basename(md));
      const slug = isReadme(md)
        ? slugParts.join("/")
        : isReadmeLike(md)
          ? [...slugParts, lang].join("/") // README.hi.md → /folder/hi
          : [...slugParts, slugify(path.posix.basename(md, ".md"))].join("/");
      cat.docs.push(makeDoc(md, cat, group, slug));
    }
    const subdirs = dirList.filter((d) => path.posix.dirname(d) === dir).sort();
    for (const sub of subdirs) {
      const name = path.posix.basename(sub);
      walk(sub, cat, [...groups, folderTitle(sub)], [...slugParts, slugify(stripNumber(name))]);
    }
  };

  for (const top of topDirs) {
    const title = folderTitle(top);
    const cat: Category = { slug: slugify(stripNumber(top)), title, docs: [] };
    walk(top, cat, [], [cat.slug]);
    if (cat.docs.length) categories.push(cat);
  }

  if (files.has("README.md") && categories.length) {
    const first = categories[0];
    const overview = makeDoc("README.md", first, undefined, `${first.slug}/overview`);
    first.docs.unshift(overview);
  }

  for (const c of categories) docs.push(...c.docs);

  // Link translations: same folder + same base name (README.md ↔ README.hi.md).
  const sets = new Map<string, Doc[]>();
  for (const d of docs) {
    const key = ext(d.source) === ".md" ? `${d.dir}/${parseLang(path.posix.basename(d.source)).base.toLowerCase()}` : d.source;
    sets.set(key, [...(sets.get(key) ?? []), d]);
  }
  for (const set of sets.values()) {
    const translations = Object.fromEntries(set.map((d) => [d.lang, d.slug]));
    for (const d of set) d.translations = translations;
  }

  const bySlug = new Map(docs.map((d) => [d.slug, d]));
  const byPath = new Map<string, Doc>();
  for (const d of docs) {
    byPath.set(d.source, d);
    if (isReadme(d.source) && d.dir) byPath.set(d.dir, d);
    if (!byPath.has(d.dir) && d.dir) byPath.set(d.dir, d);
  }

  // --- Image placement ---
  const linkedImages = new Map<string, string[]>();
  const linked = new Set<string>();
  for (const d of docs) {
    const refs = imageRefs(d.body, d.dir, files);
    linkedImages.set(d.slug, refs);
    refs.forEach((r) => linked.add(r));
  }
  const place = (d: Doc, img: string) => {
    if (!linkedImages.get(d.slug)!.includes(img) && !d.images.includes(img)) d.images.push(img);
  };
  // Nearest doc in the asset's folder (README first), else the nearest parent folder.
  const nearestDoc = (assetDir: string): Doc | undefined => {
    for (let dir = assetDir; ; dir = path.posix.dirname(dir).replace(/^\.$/, "")) {
      const here = docs.filter((d) => d.dir === dir);
      const hit = here.find((d) => isReadme(d.source)) ?? here[0];
      if (hit) return hit;
      if (dir === "") return undefined;
    }
  };

  const images = assets.filter(isImage);
  const named = new Set<string>();
  for (const img of images) {
    const words = nameWords(img);
    for (const d of docs) {
      if (ext(d.source) !== ".md" || isReadme(d.source)) continue;
      const fileWords = new Set(nameWords(d.source));
      if (words.length && words.every((w) => fileWords.has(w))) {
        place(d, img);
        named.add(img);
      }
    }
  }
  for (const img of images) {
    if (linked.has(img) || named.has(img)) continue;
    const d = nearestDoc(path.posix.dirname(img).replace(/^\.$/, ""));
    if (d) place(d, img);
  }
  for (const html of assets.filter((a) => ext(a) === ".html")) {
    nearestDoc(path.posix.dirname(html).replace(/^\.$/, ""))?.visualizations.push(html);
  }

  return { categories, docs, bySlug, byPath, files, dirs, assets, linkedImages };
}

let cache: Content | undefined;
const content = () => (cache ??= load());

export const getCategories = () => content().categories;
export const getDocs = () => content().docs;
export const getDoc = (slug: string) => content().bySlug.get(slug);
export const getAssets = () => content().assets;
/** Images a page shows: linked in its body plus auto-placed ones. */
export const getPageImages = (d: Doc) => [...(content().linkedImages.get(d.slug) ?? []), ...d.images];

export const docUrl = (d: Doc) => `/${d.slug}`;
export const assetUrl = (rel: string) => `/content/${rel.split("/").map(encodeURIComponent).join("/")}`;

export function readAsset(rel: string): Buffer | undefined {
  if (!content().assets.includes(rel)) return undefined;
  return fs.readFileSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ CONTENT_ROOT, rel));
}

/** Where a link in a note should point. `undefined` means render it as plain text. */
export function resolveLink(fromDir: string, href: string): string | undefined {
  if (href.startsWith("#") || isExternal(href)) return href;
  const hash = href.includes("#") ? href.slice(href.indexOf("#")) : "";
  const rel = resolveRef(fromDir, href);
  if (rel === null) return undefined;
  const c = content();
  const doc = c.byPath.get(rel) ?? (rel === "" ? c.bySlug.get(`${c.categories[0]?.slug}/overview`) : undefined);
  if (doc) return docUrl(doc) + hash;
  if (ext(rel) === ".md") return undefined; // note doesn't exist (yet)
  if (c.assets.includes(rel)) return assetUrl(rel);
  if (c.files.has(rel)) return `${SITE.repoUrl}/blob/${SITE.repoBranch}/${rel}`;
  if (c.dirs.has(rel)) return `${SITE.repoUrl}/tree/${SITE.repoBranch}/${rel}`;
  return undefined;
}

export function resolveImage(fromDir: string, src: string): string | undefined {
  if (isExternal(src)) return src;
  const rel = resolveRef(fromDir, src);
  return rel && content().assets.includes(rel) ? assetUrl(rel) : undefined;
}

export type Diagram = { light: string; dark: string; width: number; height: number };

/** The light/dark pair a diagram image belongs to, or undefined for any other image. */
export function resolveDiagram(fromDir: string, src: string): Diagram | undefined {
  const light = isExternal(src) ? null : resolveRef(fromDir, src);
  if (!light?.startsWith(`${DIAGRAM_DIR}/`) || !light.endsWith("-light.svg")) return undefined;
  const dark = light.replace(/-light\.svg$/, "-dark.svg");
  const size = /<svg\b[^>]*? width="(\d+)" height="(\d+)"/.exec(readAsset(light)?.toString("utf8") ?? "");
  if (!size || !content().assets.includes(dark)) return undefined;
  return { light: assetUrl(light), dark: assetUrl(dark), width: Number(size[1]), height: Number(size[2]) };
}

/** Prev/next within the page's own language, the same list the sidebar shows. */
export function getNeighbours(d: Doc): { prev?: Doc; next?: Doc } {
  const all = content().docs.filter((x) => inLang(x, d.lang));
  const i = all.indexOf(d);
  return { prev: all[i - 1], next: all[i + 1] };
}

/** Small, serialisable tree for the client sidebar and search. */
export type NavItem = {
  slug: string;
  title: string;
  group?: string;
  lang: Lang;
  translations: Partial<Record<Lang, string>>;
};
export type NavCategory = { slug: string; title: string; items: NavItem[] };
export const getNav = (): NavCategory[] =>
  content().categories.map((c) => ({
    slug: c.slug,
    title: c.title,
    items: c.docs.map((d) => ({ slug: d.slug, title: d.title, group: d.group, lang: d.lang, translations: d.translations })),
  }));
