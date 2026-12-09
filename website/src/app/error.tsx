"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-md rounded-xl bg-card p-8 text-center ring-1 ring-foreground/10">
        <p className="text-sm font-semibold tracking-widest text-red-500 uppercase">Error</p>
        <h1 className="mt-3 text-2xl font-bold tracking-tight">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted-foreground">Try again, or go back to the home page.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-foreground px-4 py-2 text-sm font-medium text-background hover:opacity-90"
          >
            Try again
          </button>
          <Link href="/" className="rounded-md px-4 py-2 text-sm font-medium ring-1 ring-foreground/15 hover:bg-muted">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
