import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Diagram from "@/components/Diagram";
import HomeCategories from "@/components/HomeCategories";
import { docUrl, getCategories, getDocs, getNav, resolveDiagram } from "@/lib/content";
import { DEFAULT_LANG, inLang } from "@/lib/lang";
import { SITE } from "@/lib/site";

export default function Home() {
  const categories = getCategories();
  const docs = getDocs();
  const map = resolveDiagram("", "diagrams/svg/mind-map-light.svg");
  // A translated page is the same topic, so count topics in one language.
  const topics = docs.filter((d) => inLang(d, DEFAULT_LANG)).length;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <section>
        <span className="inline-flex rounded-full border bg-muted/50 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
          {topics} topics · {categories.length} categories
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

      {map && <Diagram files={map} alt="Mind map of every section" links />}

      <HomeCategories nav={getNav()} />
    </div>
  );
}
