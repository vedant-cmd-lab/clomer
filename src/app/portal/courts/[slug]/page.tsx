import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllMatches, getDirectory } from "@/lib/portal/data";
import { CourtBoard } from "@/components/portal/CourtBoard";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const dir = await getDirectory();
  const court = dir.courts.find((c) => c.slug === slug);
  return { title: court ? `${court.name}: on now and next` : "Court" };
}

/* The page a court's QR code opens: what is on there now, and what is next. */
export default async function CourtPage({ params }: { params: Params }) {
  const { slug } = await params;
  const [dir, matches] = await Promise.all([getDirectory(), getAllMatches()]);
  const court = dir.courts.find((c) => c.slug === slug);
  if (!court) notFound();
  const sport = dir.sports.find((s) => s.id === court.sport_id);
  const here = matches.filter((m) => m.court_id === court.id);
  const neighbours = dir.courts.filter((c) => c.area === court.area && c.id !== court.id);

  return (
    <div className="grid grid-cols-1 gap-10">
      <section className="bleed -mt-6 pt-10 pb-10" style={{ background: sport?.surface ?? "#121212", color: sport?.on_surface ?? "#FBF7EE" }}>
        <nav className="ssl-label text-[0.7rem] opacity-80">
          <Link href="/portal/venue" className="hover:underline">
            Venue guide
          </Link>{" "}
          / {court.area}
        </nav>
        <h1 className="ssl-display mt-3 text-[clamp(2.6rem,8vw,5.6rem)]">{court.name}</h1>
        <p className="mt-3 text-lg font-semibold opacity-90">
          {sport?.name} · {court.area} · Centre for Sports Excellence
        </p>
      </section>
      <CourtBoard matches={here} />
      {neighbours.length ? (
        <p className="text-sm text-ebony/70">
          Also in the {court.area.toLowerCase()}:{" "}
          {neighbours.map((c, i) => (
            <span key={c.id}>
              {i ? ", " : ""}
              <Link href={`/portal/courts/${c.slug}`} className="font-semibold underline">
                {c.name}
              </Link>
            </span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
