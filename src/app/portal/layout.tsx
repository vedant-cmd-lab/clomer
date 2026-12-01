import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import "./portal.css";
import { getCurrentEdition, getDirectory, getStaff } from "@/lib/portal/data";
import { clock, eventDay } from "@/lib/portal/format";
import { LiveProvider } from "@/components/portal/live";
import { PortalHeader } from "@/components/portal/PortalHeader";

/* The portal's own root layout (the landing page has another in app/(site)). Same Inter as the landing page. */
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: { default: "Live portal | School Sports League 2027", template: "%s | SSL’27 live portal" },
  description: "Live scores, schedule, results and the Baton of Pride standings for School Sports League 2027, 9 to 12 January, Bengaluru.",
  icons: { icon: "/sites/ssl/assets/favicon-32.png", apple: "/sites/ssl/assets/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#2A3ED7" };

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const [dir, staff, edition] = await Promise.all([getDirectory(), getStaff(), getCurrentEdition()]);
  return (
    <html lang="en-IN" className={inter.variable}>
      <body className="flex min-h-dvh flex-col">
        <LiveProvider dir={dir}>
          <PortalHeader staff={staff} />
          {dir.demo ? (
            <p data-chrome className="bg-lime px-[clamp(16px,4vw,48px)] py-1.5 text-center text-xs font-semibold text-ebony print:hidden">
              Demo data: every school, student and result here is invented.{" "}
              {dir.demoNow ? `The event is shown as it would be on day ${eventDay(dir.demoNow)} at ${clock(dir.demoNow)}.` : null}
            </p>
          ) : null}
          {edition?.status === "archived" ? (
            <p data-chrome className="bg-ebony px-[clamp(16px,4vw,48px)] py-2 text-center text-sm font-semibold text-lime print:hidden">
              {edition.name} is over and archived: every result is final.{" "}
              <Link href={`/portal/archive/${edition.slug}`} className="underline underline-offset-2">
                See it in the season archive
              </Link>
            </p>
          ) : null}
          <main className="mx-auto w-full max-w-[1320px] flex-1 px-[clamp(16px,4vw,48px)] pt-6 pb-20">{children}</main>
          <footer data-chrome className="bg-ebony px-[clamp(16px,4vw,48px)] py-8 text-paint print:hidden">
            <div className="mx-auto flex max-w-[1320px] flex-wrap items-end justify-between gap-6">
              <Link href="/" className="block w-28" aria-label="School Sports League home">
                <span className="ssl-logo w-full" />
              </Link>
              <p className="ssl-label text-[0.7rem] opacity-70">9 to 12 January 2027 · Centre for Sports Excellence, Bengaluru</p>
            </div>
          </footer>
        </LiveProvider>
      </body>
    </html>
  );
}
