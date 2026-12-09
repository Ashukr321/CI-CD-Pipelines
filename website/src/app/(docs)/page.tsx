import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { docUrl, getCategories, getDocs } from "@/lib/content";
import { SITE } from "@/lib/site";

export default function Home() {
  const categories = getCategories();
  const docs = getDocs();

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <section>
        <span className="inline-flex rounded-full border bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          {docs.length} topics · {categories.length} categories
        </span>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-5xl">{SITE.name}</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{SITE.description}</p>
        {docs[0] && (
          <Link
            href={docUrl(docs[0])}
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:opacity-90"
          >
            Start reading <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </section>

      <section className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => (
          <div key={cat.slug} className="rounded-xl bg-card p-4 ring-1 ring-foreground/10 transition-shadow hover:shadow-md">
            <h2 className="text-sm font-semibold">{cat.title}</h2>
            <ul className="mt-3 space-y-1.5">
              {cat.docs.map((d) => (
                <li key={d.slug}>
                  <Link href={docUrl(d)} className="text-sm text-muted-foreground hover:text-accent">
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
