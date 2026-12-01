import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { getDirectory, getStaff } from "@/lib/portal/data";
import { PrintButton } from "@/components/portal/PrintButton";
import { SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Court QR codes" };

/* One printable card per court, six to an A4 sheet. Each QR code opens that court's public page.
   Codes use the address this page was opened on, so print them from the live site. */
export default async function QrSheet() {
  const [staff, dir] = await Promise.all([getStaff(), getDirectory()]);
  if (staff?.role !== "organiser") redirect("/portal/admin");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${proto}://${host}`;
  const sports = new Map(dir.sports.map((s) => [s.id, s]));

  const cards = await Promise.all(
    dir.courts.map(async (c) => {
      const url = `${origin}/portal/courts/${c.slug}`;
      const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#121212", light: "#ffffff" } });
      return { court: c, url, svg, sport: c.sport_id ? sports.get(c.sport_id) : undefined };
    }),
  );

  return (
    <div>
      <div className="print:hidden">
        <SectionHead title="court QR codes" label={`${cards.length} courts · six per A4 page`} action={<PrintButton />} />
        <p className="mb-8 max-w-[70ch] text-ebony/75">
          Each code opens that court’s page: what is on now and what is next. Codes point to <b>{origin}</b>. Print from the live site so they point there too. Use your browser’s print dialog
          with “background graphics” on for the coloured edges.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2 print:gap-[8mm]">
        {cards.map(({ court, url, svg, sport }) => (
          <li
            key={court.id}
            className="flex break-inside-avoid flex-col items-center gap-3 rounded-md bg-white p-6 text-center text-ebony ring-1 ring-ebony/15 print:h-[85mm] print:justify-between print:rounded-none print:p-[6mm] print:ring-ebony/40"
            style={{ boxShadow: `inset 0 6px 0 ${sport?.surface ?? "#121212"}` }}
          >
            <div>
              <p className="ssl-label text-[0.68rem] text-ebony/60">{court.area}</p>
              <p className="ssl-display mt-1 text-2xl">{court.name}</p>
            </div>
            <div className="w-40 print:w-[42mm]" dangerouslySetInnerHTML={{ __html: svg }} />
            <div>
              <p className="text-sm font-semibold">Scan for what’s on now and next</p>
              <p className="mt-1 text-[0.65rem] break-all text-ebony/55">{url.replace(/^https?:\/\//, "")}</p>
              <p className="ssl-label mt-2 text-[0.6rem] text-clay">School Sports League 2027</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
