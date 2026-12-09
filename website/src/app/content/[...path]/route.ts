import path from "node:path";
import { getAssets, MIME, readAsset } from "@/lib/content";

// Only the repo's images and HTML visualizations, prerendered at build time.
// Anything else (website/package.json, ../README.md…) is a 404.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAssets().map((rel) => ({ path: rel.split("/") }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const rel = (await params).path.map((p) => decodeURIComponent(p)).join("/");
  const file = readAsset(rel);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": MIME[path.extname(rel).toLowerCase()] ?? "application/octet-stream",
      "Cache-Control": "public, max-age=3600, must-revalidate",
    },
  });
}
