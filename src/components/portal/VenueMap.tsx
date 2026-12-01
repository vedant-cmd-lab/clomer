/* Schematic map of the Centre for Sports Excellence. Illustrative only: positions and sizes are
   not to scale. Every court is a link to its court page. */
import type { Court, Sport } from "@/lib/portal/types";

type Box = { slug: string; x: number; y: number; w: number; h: number; shape?: "oval" | "track" | "pool"; label?: string };

const AREAS: { name: string; x: number; y: number; w: number; h: number; courts: Box[] }[] = [
  { name: "Cricket oval", x: 20, y: 40, w: 380, h: 460, courts: [
    { slug: "cricket-ground-1", x: 50, y: 70, w: 320, h: 190, shape: "oval", label: "Ground 1" },
    { slug: "cricket-ground-2", x: 50, y: 285, w: 320, h: 190, shape: "oval", label: "Ground 2" },
  ] },
  { name: "Football turf", x: 420, y: 40, w: 330, h: 220, courts: [
    { slug: "football-turf-a", x: 435, y: 70, w: 145, h: 170, label: "Turf A" },
    { slug: "football-turf-b", x: 590, y: 70, w: 145, h: 170, label: "Turf B" },
  ] },
  { name: "Athletics stadium", x: 770, y: 40, w: 410, h: 300, courts: [
    { slug: "running-track", x: 790, y: 70, w: 370, h: 250, shape: "track", label: "Running track" },
    { slug: "long-jump-pit", x: 905, y: 205, w: 140, h: 38, label: "Long jump" },
  ] },
  { name: "Indoor arena", x: 420, y: 280, w: 330, h: 220, courts: [
    { slug: "basketball-court-1", x: 435, y: 310, w: 145, h: 80, label: "Basketball 1" },
    { slug: "basketball-court-2", x: 590, y: 310, w: 145, h: 80, label: "Basketball 2" },
    { slug: "volleyball-court-1", x: 435, y: 400, w: 145, h: 80, label: "Volleyball 1" },
    { slug: "volleyball-court-2", x: 590, y: 400, w: 145, h: 80, label: "Volleyball 2" },
  ] },
  { name: "Aquatic centre", x: 770, y: 360, w: 410, h: 180, courts: [{ slug: "competition-pool", x: 790, y: 390, w: 370, h: 130, shape: "pool", label: "Competition pool" }] },
  { name: "Badminton hall", x: 20, y: 520, w: 380, h: 220, courts: [
    { slug: "badminton-court-1", x: 40, y: 550, w: 165, h: 80, label: "Court 1" },
    { slug: "badminton-court-2", x: 215, y: 550, w: 165, h: 80, label: "Court 2" },
    { slug: "badminton-court-3", x: 40, y: 640, w: 165, h: 80, label: "Court 3" },
    { slug: "badminton-court-4", x: 215, y: 640, w: 165, h: 80, label: "Court 4" },
  ] },
  { name: "Tennis centre", x: 420, y: 520, w: 330, h: 220, courts: [
    { slug: "tennis-court-1", x: 435, y: 550, w: 145, h: 170, label: "Court 1" },
    { slug: "tennis-court-2", x: 590, y: 550, w: 145, h: 170, label: "Court 2" },
  ] },
  { name: "Table tennis hall", x: 770, y: 560, w: 200, h: 180, courts: [
    { slug: "table-1", x: 785, y: 590, w: 80, h: 60, label: "Table 1" },
    { slug: "table-2", x: 875, y: 590, w: 80, h: 60, label: "Table 2" },
    { slug: "table-3", x: 785, y: 660, w: 80, h: 60, label: "Table 3" },
    { slug: "table-4", x: 875, y: 660, w: 80, h: 60, label: "Table 4" },
  ] },
  { name: "Squash centre", x: 990, y: 560, w: 190, h: 180, courts: [
    { slug: "squash-court-1", x: 1005, y: 590, w: 75, h: 130, label: "Court 1" },
    { slug: "squash-court-2", x: 1090, y: 590, w: 75, h: 130, label: "Court 2" },
  ] },
];

export function VenueMap({ courts, sports, live }: { courts: Court[]; sports: Sport[]; live: number[] }) {
  const bySlug = new Map(courts.map((c) => [c.slug, c]));
  const colour = (c?: Court) => sports.find((s) => s.id === c?.sport_id)?.surface ?? "#121212";
  return (
    <figure className="m-0">
      <svg viewBox="0 0 1200 800" role="img" aria-labelledby="map-title" className="block h-auto w-full rounded-md bg-[#dfe6d6]">
        <title id="map-title">Illustrative map of the Centre for Sports Excellence, with links to each court</title>
        {AREAS.map((a) => (
          <g key={a.name}>
            <rect x={a.x} y={a.y} width={a.w} height={a.h} rx={10} fill="#fbf7ee" stroke="#121212" strokeOpacity={0.18} strokeWidth={2} />
            <text x={a.x + 12} y={a.y + 22} fontSize={15} fontWeight={800} letterSpacing="1.2" fill="#121212" opacity={0.65}>
              {a.name.toUpperCase()}
            </text>
            {a.courts.map((b) => {
              const court = bySlug.get(b.slug);
              if (!court) return null;
              const fill = colour(court);
              const isLive = live.includes(court.id);
              return (
                <a key={b.slug} href={`/portal/courts/${b.slug}`} aria-label={`${court.name}${isLive ? ", match on now" : ""}`} className="[&>*:first-child]:transition-[fill-opacity] hover:[&>*:first-child]:[fill-opacity:0.6]">
                  {b.shape === "oval" ? (
                    <ellipse cx={b.x + b.w / 2} cy={b.y + b.h / 2} rx={b.w / 2} ry={b.h / 2} fill={fill} fillOpacity={0.32} stroke="#121212" strokeWidth={2.5} />
                  ) : b.shape === "track" ? (
                    <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.h / 2} fill="#db9347" fillOpacity={0.45} stroke="#121212" strokeWidth={2.5} />
                  ) : (
                    <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill={b.shape === "pool" ? "#0e74b5" : fill} fillOpacity={b.shape === "pool" ? 0.55 : 0.32} stroke="#121212" strokeWidth={2.5} />
                  )}
                  {b.shape === "pool"
                    ? Array.from({ length: 7 }, (_, i) => <line key={i} x1={b.x + 8} x2={b.x + b.w - 8} y1={b.y + ((i + 1) * b.h) / 8} y2={b.y + ((i + 1) * b.h) / 8} stroke="#fbf7ee" strokeWidth={2} strokeDasharray="10 6" pointerEvents="none" />)
                    : null}
                  {b.shape === "track" ? <rect x={b.x + 40} y={b.y + 40} width={b.w - 80} height={b.h - 80} rx={(b.h - 80) / 2} fill="#74c365" fillOpacity={0.5} stroke="#fbf7ee" strokeWidth={3} pointerEvents="none" /> : null}
                  <text
                    x={b.x + b.w / 2}
                    y={b.shape === "track" ? b.y + 30 : b.y + b.h / 2 + 6}
                    textAnchor="middle"
                    fontSize={b.w < 100 ? 13 : 17}
                    fontWeight={800}
                    fill="#121212"
                    pointerEvents="none"
                  >
                    {b.label}
                  </text>
                  {isLive ? <circle cx={b.x + b.w - 12} cy={b.y + 12} r={7} fill="#e3263f" stroke="#fbf7ee" strokeWidth={2} /> : null}
                </a>
              );
            })}
          </g>
        ))}
        <g>
          <rect x={540} y={756} width={120} height={30} rx={4} fill="#121212" />
          <text x={600} y={776} textAnchor="middle" fontSize={14} fontWeight={800} fill="#fbf7ee">
            MAIN ENTRANCE
          </text>
        </g>
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ebony/60">
        <span>Illustrative map, not to scale. Tap a court for what’s on there now.</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-pen" /> match on now
        </span>
      </figcaption>
    </figure>
  );
}
