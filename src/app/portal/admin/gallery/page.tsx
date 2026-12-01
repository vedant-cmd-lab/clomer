import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDirectory, getPhotos, getStaff } from "@/lib/portal/data";
import { PhotoUpload, RemovePhoto } from "@/components/portal/GalleryDesk";
import { isDemoAccount } from "@/lib/portal/demo-gate";
import { SectionHead, TextLink } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Gallery desk" };

export default async function GalleryDeskPage() {
  const [staff, dir, photos] = await Promise.all([getStaff(), getDirectory(), getPhotos()]);
  if (staff?.role !== "organiser") redirect("/portal/admin");
  const sportName = (id: number | null) => dir.sports.find((s) => s.id === id)?.name ?? "General";
  const sorted = [...photos].sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <section className="min-w-0">
        <SectionHead title="add a photo" label="Gallery" />
        <p className="mb-5 text-ebony/80">
          Only publish photos in which no student can be identified, unless their school has confirmed consent. Crowd shots from behind, courts, equipment and the venue are safest.
        </p>
        {isDemoAccount(staff.email) ? (
          <p className="rounded-md border-2 border-dashed border-ebony/25 bg-paint p-4 text-ebony/80">
            Uploading is turned off for demo accounts, so the public demo only ever shows placeholder artwork. A real organiser account can upload photos here.
          </p>
        ) : (
          <PhotoUpload sports={dir.sports.map((s) => ({ id: s.id, name: s.name }))} />
        )}
      </section>
      <section className="min-w-0">
        <SectionHead title="in the gallery" label={`${photos.length} photos`} action={<TextLink href="/portal/gallery">public page</TextLink>} />
        <ul className="grid grid-cols-1 gap-3">
          {sorted.map((p, i) => (
            <li key={p.id} className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 rounded-md bg-paint p-2 ring-1 ring-ebony/10 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center">
              {/* eslint-disable-next-line @next/next/no-img-element -- uploads come from Supabase Storage and placeholders are SVG */}
              <img src={p.url} alt={p.alt} width={1200} height={900} loading={i < 6 ? "eager" : "lazy"} decoding="async" className="aspect-[4/3] h-auto w-full rounded-[3px] object-cover" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.caption}</p>
                <p className="text-sm text-ebony/60">
                  {p.day ? `Day ${p.day}` : "No day"} · {sportName(p.sport_id)}
                  {p.is_placeholder ? " · placeholder" : p.credit ? ` · ${p.credit}` : ""}
                </p>
              </div>
              <div className="col-start-2 sm:col-start-auto">
                <RemovePhoto photo={p} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
