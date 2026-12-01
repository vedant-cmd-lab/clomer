import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./portal/portal.css";

/* Any address that matches no route at all (outside the portal). Rendered without a layout, so it
   brings its own document, font and styles. Unknown /portal/... addresses use the portal's own page. */
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["500", "700", "800"] });

export const metadata: Metadata = { title: "Page not found | School Sports League 2027", robots: { index: false } };

export default function GlobalNotFound() {
  return (
    <html lang="en-IN" className={inter.variable}>
      <body className="grid min-h-dvh place-items-center bg-ebony px-[clamp(16px,4vw,48px)] text-paint">
        <main className="w-full max-w-2xl py-16">
          <Link href="/" className="block w-28" aria-label="School Sports League home">
            <span className="ssl-logo w-full" />
          </Link>
          <p className="ssl-label mt-12 text-lime">404 · page not found</p>
          <h1 className="ssl-display mt-3 text-[clamp(2.6rem,8vw,5rem)]">this page isn’t on the field</h1>
          <p className="mt-4 max-w-[46ch] text-lg text-paint/80">The address may be mistyped, or the page has moved.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/" className="inline-flex min-h-12 items-center rounded-[3px] bg-lime px-5 text-lg font-bold lowercase text-ebony hover:bg-paint">
              school sports league home
            </Link>
            <Link href="/portal" className="inline-flex min-h-12 items-center rounded-[3px] px-5 text-lg font-bold lowercase ring-2 ring-paint/40 hover:ring-paint">
              live portal
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
