import Link from "next/link";
import { Children, isValidElement, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import CodeBlock from "@/components/CodeBlock";
import Diagram from "@/components/Diagram";
import { headingId, resolveDiagram, resolveImage, resolveLink } from "@/lib/content";

function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((c) =>
      typeof c === "string" || typeof c === "number"
        ? String(c)
        : isValidElement<{ children?: ReactNode }>(c)
          ? textOf(c.props.children)
          : "",
    )
    .join("");
}

function heading(Tag: "h2" | "h3" | "h4") {
  return function Heading({ children }: { children?: ReactNode }) {
    return <Tag id={headingId(textOf(children))}>{children}</Tag>;
  };
}

/** Renders a note. `dir` is the note's repo folder, used to resolve relative links and images. */
export default function Markdown({ body, dir }: { body: string; dir: string }) {
  const components: Components = {
    h2: heading("h2"),
    h3: heading("h3"),
    h4: heading("h4"),
    a({ href, title, children }) {
      const to = href ? resolveLink(dir, href) : undefined;
      if (!to) return <span>{children}</span>; // note doesn't exist yet
      if (/^https?:\/\//.test(to))
        return (
          <a href={to} title={title} target="_blank" rel="noopener noreferrer">
            {children}
          </a>
        );
      if (to.startsWith("/") && !to.startsWith("/content/"))
        return (
          <Link href={to} title={title}>
            {children}
          </Link>
        );
      return (
        <a href={to} title={title}>
          {children}
        </a>
      );
    },
    // <picture> follows the OS theme for GitHub; here Diagram follows the site's theme toggle.
    picture: ({ children }) => <>{children}</>,
    source: () => null,
    img({ src, alt, title, width, height }) {
      const diagram = typeof src === "string" ? resolveDiagram(dir, src) : undefined;
      if (diagram) return <Diagram files={diagram} alt={alt ?? ""} links={diagram.light.includes("/mind-map-")} />;
      const url = typeof src === "string" ? resolveImage(dir, src) : undefined;
      if (!url) return alt ? <span>{alt}</span> : null;
      return (
        // Diagrams of unknown size from the notes; next/image needs dimensions up front.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={alt ?? ""} title={title} width={width} height={height} loading="lazy" />
      );
    },
    pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
    table({ children }) {
      return (
        <div className="my-6 overflow-x-auto">
          <table>{children}</table>
        </div>
      );
    },
  };

  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]} components={components}>
      {body}
    </ReactMarkdown>
  );
}
