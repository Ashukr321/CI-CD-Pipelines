"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Check, Copy, X } from "lucide-react";

const LABEL = { idle: "Copy code", copied: "Copied", failed: "Copy failed" };

/** A fenced code block with a copy button. */
export default function CodeBlock({ children }: Pick<ComponentProps<"pre">, "children">) {
  const pre = useRef<HTMLPreElement>(null);
  const [copy, setCopy] = useState<{ status: keyof typeof LABEL }>({
    status: "idle",
  });

  useEffect(() => {
    if (copy.status === "idle") return;
    const timer = setTimeout(() => setCopy({ status: "idle" }), 2000);
    return () => clearTimeout(timer);
  }, [copy]);

  const onCopy = async () => {
    try {
      // Throws on plain http too: browsers only expose the clipboard on https and localhost.
      await navigator.clipboard.writeText(pre.current!.textContent!.trimEnd());
      setCopy({ status: "copied" });
    } catch {
      setCopy({ status: "failed" });
    }
  };

  const Icon = { idle: Copy, copied: Check, failed: X }[copy.status];
  return (
    <div className="relative my-6">
      <pre ref={pre} className="my-0!">
        {children}
      </pre>
      <button
        type="button"
        onClick={onCopy}
        aria-label={LABEL.idle}
        title={LABEL[copy.status]}
        className="focus-visible:outline-accent absolute top-2 right-2 grid size-8 place-items-center rounded-md border border-neutral-600 bg-neutral-800 text-neutral-300 hover:bg-neutral-700 hover:text-white focus-visible:outline-2"
      >
        <Icon className="size-4" aria-hidden />
      </button>
      <span role="status" className="sr-only">
        {copy.status === "idle" ? "" : LABEL[copy.status]}
      </span>
    </div>
  );
}
