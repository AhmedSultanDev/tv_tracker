import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { AlertBell, AlertBellFallback } from "@/components/AlertBell";
import { NavLinks, NavLinksFallback } from "@/components/NavLinks";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Ahmed Show Tracker", template: "%s · Ahmed Show Tracker" },
  description: "Track the shows and movies you watch and always know what's next.",
  icons: { apple: "/apple-touch-icon.png" },
  appleWebApp: {
    capable: true,
    title: "Ahmed Show Tracker",
    statusBarStyle: "default",
  },
  // Next emits the standard `mobile-web-app-capable`; older iOS only reads
  // the Apple-prefixed name.
  other: { "apple-mobile-web-app-capable": "yes" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Apply a theme chosen in Settings before the first paint. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
          <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-2 sm:gap-8">
            <Link
              href="/"
              aria-label="Ahmed Show Tracker home"
              className="flex items-center gap-2 text-lg font-semibold tracking-tight"
            >
              <span
                aria-hidden
                className="grid size-6 place-items-center rounded-md bg-accent text-accent-ink"
              >
                <svg viewBox="0 0 12 12" className="size-3" fill="currentColor">
                  <path d="M3 1.5v9l7.5-4.5z" />
                </svg>
              </span>
              <span className="hidden whitespace-nowrap sm:inline">Ahmed Show Tracker</span>
            </Link>
            <Suspense fallback={<NavLinksFallback />}>
              <NavLinks />
            </Suspense>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <Suspense fallback={<AlertBellFallback />}>
                <AlertBell />
              </Suspense>
              <Link
                href="/settings"
                aria-label="Settings"
                className="grid size-9 place-items-center rounded-full text-muted hover:bg-line/60 hover:text-ink"
              >
                <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                  <circle cx="10" cy="10" r="2.6" />
                  <path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4" strokeLinecap="round" />
                </svg>
              </Link>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
          {children}
        </main>
        <footer className="mx-auto w-full max-w-5xl px-4 py-6 text-xs text-muted">
          This product uses the TMDB API but is not endorsed or certified by
          TMDB.
        </footer>
      </body>
    </html>
  );
}
