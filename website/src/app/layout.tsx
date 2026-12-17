import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { SITE } from "@/lib/site";
import { ZOOM } from "@/lib/zoom";
import ServiceWorker from "@/components/ServiceWorker";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.name, template: `%s | ${SITE.name}` },
  description: SITE.description,
  keywords: SITE.keywords,
  applicationName: SITE.name,
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: SITE.shortName },
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: SITE.name,
    description: SITE.description,
    url: "/",
  },
  twitter: { card: "summary", title: SITE.name, description: SITE.description },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

// Runs before paint so the saved theme never flashes. Dark is the default.
const themeScript = `try{if(localStorage.getItem("theme")!=="light")document.documentElement.classList.add("dark")}catch(e){document.documentElement.classList.add("dark")}`;

// Restores the saved zoom before paint. Anything that isn't a valid step is ignored.
const zoomScript = `try{const z=Number(localStorage.getItem("zoom"));if(z>=${ZOOM.min}&&z<=${ZOOM.max}&&z%${ZOOM.step}===0)document.documentElement.style.setProperty("--zoom",z+"%")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <body className="min-h-dvh bg-background font-sans text-foreground">
        <Script id="theme" strategy="beforeInteractive">
          {themeScript}
        </Script>
        {/* Not next/script: it waits for a JS chunk, so the page paints first and then jumps. */}
        <script id="zoom" dangerouslySetInnerHTML={{ __html: zoomScript }} />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
