import type { Metadata } from "next";
import { getDirectory, getPhotos } from "@/lib/portal/data";
import { dayLabel } from "@/lib/portal/format";
import { PhotoTile } from "@/components/portal/PhotoTile";
import { Empty, SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Gallery" };

export default async function GalleryPage() {
  const [dir, photos] = await Promise.all([getDirectory(), getPhotos()]);
  const days = [...new Set(photos.map((p) => p.day))].sort((a, b) => (b ?? 0) - (a ?? 0));
  const placeholders = photos.length > 0 && photos.every((p) => p.is_placeholder);
  const sportsOf = (d: number | null) =>
    [...new Set(photos.filter((p) => p.day === d).map((p) => p.sport_id))].sort((a, b) => (dir.sports.find((s) => s.id === a)?.sort ?? 99) - (dir.sports.find((s) => s.id === b)?.sort ?? 99));
  /* the first eight in page order are above the fold on any screen: load those straight away */
  const first = new Set(days.flatMap((d) => sportsOf(d).flatMap((sid) => photos.filter((p) => p.day === d && p.sport_id === sid))).slice(0, 8).map((p) => p.id));

  return (
    <div className="grid grid-cols-1 gap-12">
      <section>
        <p className="ssl-label text-clay">Pictures from the league</p>
        <h1 className="ssl-display mt-2 text-[clamp(2.4rem,6vw,4.6rem)]">gallery</h1>
        {placeholders ? <p className="mt-3 rounded-[3px] bg-court/20 px-3 py-2 text-sm font-semibold">These are placeholders. Real photos from the courts go up here during the event.</p> : null}
        {days.length > 1 ? (
          <nav aria-label="Days" className="mt-5 flex flex-wrap gap-2">
            {days.map((d) => (
              <a key={d ?? "venue"} href={`#${d ? `day-${d}` : "venue"}`} className="inline-flex min-h-10 items-center rounded-[3px] px-3 text-sm font-bold lowercase ring-1 ring-ebony/20 hover:bg-ebony hover:text-paint">
                {d ? `day ${d}` : "the venue"}
              </a>
            ))}
          </nav>
        ) : null}
      </section>
      {days.length ? (
        days.map((d) => {
          const ofDay = photos.filter((p) => p.day === d);
          const sports = sportsOf(d);
          return (
            <section key={d ?? "venue"} id={d ? `day-${d}` : "venue"} className="scroll-mt-28">
              <SectionHead title={d ? dayLabel(d).toLowerCase() : "the venue"} label={`${ofDay.length} ${ofDay.length === 1 ? "photo" : "photos"}`} />
              <div className="grid grid-cols-1 gap-8">
                {sports.map((sid) => {
                  const sport = dir.sports.find((s) => s.id === sid);
                  const items = ofDay.filter((p) => p.sport_id === sid);
                  return (
                    <div key={sid ?? "general"}>
                      {sport ? (
                        <h3 className="mb-3 flex items-center gap-2 text-lg font-bold tracking-[-0.02em]">
                          <span aria-hidden className="size-3 rounded-full" style={{ background: sport.surface }} />
                          {sport.name}
                        </h3>
                      ) : null}
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                        {items.map((p) => (
                          <PhotoTile key={p.id} photo={p} priority={first.has(p.id)} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      ) : (
        <Empty>No photos yet.</Empty>
      )}
    </div>
  );
}
