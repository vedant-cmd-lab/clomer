import type { Photo } from "@/lib/portal/types";

/* A gallery photo with its caption; opens the full image. Photos in the first screenful load at
   once (`priority`); the rest load as they come near. Width and height reserve the space. */
export function PhotoTile({ photo, priority = false }: { photo: Photo; priority?: boolean }) {
  return (
    <figure className="min-w-0">
      <a href={photo.url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md bg-ebony/10 ring-1 ring-ebony/10 hover:ring-ebony/50">
        {/* eslint-disable-next-line @next/next/no-img-element -- uploads come from Supabase Storage and placeholders are SVG */}
        <img src={photo.url} alt={photo.alt} width={1200} height={900} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} decoding="async" className="aspect-[4/3] h-auto w-full object-cover" />
      </a>
      <figcaption className="mt-1.5 text-sm">
        <span className="font-semibold">{photo.caption}</span>
        {photo.credit ? <span className="text-ebony/55"> · {photo.is_placeholder ? "placeholder" : `photo: ${photo.credit}`}</span> : null}
      </figcaption>
    </figure>
  );
}
