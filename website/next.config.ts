import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Standalone only for Docker. On Vercel, Next 16 hands the build to Vercel's adapter,
  // which doesn't write next-server.js.nft.json, so a standalone step there crashes.
  output: process.env.BUILD_STANDALONE === "true" ? "standalone" : undefined,
  // Pin the root to website/ so lockfiles higher up don't change where server.js lands.
  outputFileTracingRoot: path.join(__dirname),
  turbopack: { root: path.join(__dirname) },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
