import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronRight, ExternalLink } from "lucide-react";
import Markdown from "@/components/Markdown";
import TocLinks from "@/components/TocLinks";
import { assetUrl, docUrl, getCategories, getDoc, getDocs, getHeadings, getNeighbours, type Doc } from "@/lib/content";
import { LANGS } from "@/lib/lang";
import { SITE } from "@/lib/site";

type Props = { params: Promise<{ slug: string[] }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getDocs().map((d) => ({ slug: d.slug.split("/") }));
}

const pageTitle = (d: Doc) => (d.title === d.categoryTitle ? d.title : `${d.title} — ${d.categoryTitle}`);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const doc = getDoc((await params).slug.join("/"));
  if (!doc) return {};
  const title = pageTitle(doc);
  const description = doc.description || SITE.description;
  return {
    title,
    description,
    alternates: { canonical: docUrl(doc) },
    openGraph: { type: "article", title, description, url: docUrl(doc), siteName: SITE.name },
  };
}

const caption = (rel: string) =>
  rel
    .split("/")
    .pop()!
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ");

export default async function DocPage({ params }: Props) {
  const doc = getDoc((await params).slug.join("/"));
  if (!doc) notFound();
  const { prev, next } = getNeighbours(doc);
  const category = getCategories().find((c) => c.slug === doc.categorySlug)!;

  const headings = getHeadings(doc.body);
  const hasToc = headings.length > 1;

  return (
    // Container query, not a breakpoint: follows the sidebar and the page zoom.
    <div lang={LANGS.find((l) => l.code === doc.lang)?.htmlLang} className="@container">
      <div className="mx-auto flex max-w-7xl justify-center">
        <article className="w-full min-w-0 max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground">
              {SITE.shortName}
            </Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <Link href={docUrl(category.docs[0])} className="hover:text-foreground">
              {doc.categoryTitle}
            </Link>
            {doc.group && (
              <>
                <ChevronRight className="size-3.5" aria-hidden />
                <span>{doc.group}</span>
              </>
            )}
            <ChevronRight className="size-3.5" aria-hidden />
            <span aria-current="page" className="text-foreground">
              {doc.title}
            </span>
          </nav>

          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{doc.title}</h1>

          {hasToc && (
            <details className="mt-6 rounded-lg border p-3 @min-[60rem]:hidden">
              <summary className="cursor-pointer text-sm font-medium" lang="en">
                On this page
              </summary>
              <nav aria-label="On this page">
                <TocLinks headings={headings} />
              </nav>
            </details>
          )}

          <div className="prose mt-6 max-w-none prose-neutral dark:prose-invert prose-pre:overflow-x-auto prose-img:rounded-lg">
            {doc.empty ? (
              <p className="text-muted-foreground italic">This topic is still being written.</p>
            ) : (
              <Markdown body={doc.body} dir={doc.dir} />
            )}

            {doc.images.map((img) => (
              <figure key={img}>
                {/* eslint-disable-next-line @next/next/no-img-element -- diagrams of unknown size */}
                <img src={assetUrl(img)} alt={caption(img)} loading="lazy" className="w-full" />
                <figcaption className="text-center capitalize">{caption(img)}</figcaption>
              </figure>
            ))}
          </div>

          {doc.visualizations.map((html) => (
            <section key={html} className="mt-8">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium capitalize">{caption(html)}</span>
                <a
                  href={assetUrl(html)}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex items-center gap-1 text-accent"
                >
                  Open full screen <ExternalLink className="size-3.5" aria-hidden />
                </a>
              </div>
              <iframe
                src={assetUrl(html)}
                title={caption(html)}
                sandbox="allow-scripts"
                loading="lazy"
                className="h-[70vh] w-full rounded-lg border bg-white"
              />
            </section>
          ))}

          <nav aria-label="Pagination" className="mt-12 grid gap-4 border-t pt-6 sm:grid-cols-2">
            {prev ? (
              <Link href={docUrl(prev)} className="group rounded-xl p-4 ring-1 ring-foreground/10 hover:bg-muted/50">
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <ArrowLeft className="size-3.5" aria-hidden /> Previous
                </span>
                <span className="mt-1 block font-medium group-hover:text-accent">{prev.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                href={docUrl(next)}
                className="group rounded-xl p-4 text-right ring-1 ring-foreground/10 hover:bg-muted/50"
              >
                <span className="flex items-center justify-end gap-1 text-xs text-muted-foreground">
                  Next <ArrowRight className="size-3.5" aria-hidden />
                </span>
                <span className="mt-1 block font-medium group-hover:text-accent">{next.title}</span>
              </Link>
            )}
          </nav>
        </article>

        {hasToc && (
          // 60dvh, because page zoom multiplies it: still fits the screen at 160%.
          <nav
            aria-label="On this page"
            className="sticky top-20 my-6 hidden max-h-[60dvh] w-56 shrink-0 self-start overflow-y-auto pr-4 @min-[60rem]:block"
          >
            <p className="text-sm font-medium" lang="en">
              On this page
            </p>
            <TocLinks headings={headings} />
          </nav>
        )}
      </div>
    </div>
  );
}
