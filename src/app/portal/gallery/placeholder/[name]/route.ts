import { getDirectory } from "@/lib/portal/data";

/* Placeholder artwork for the gallery until real photos are added: the sport's colours and court
   lines, and nothing that shows a person. `?v=` varies the pattern so a page of them isn't uniform. */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const dir = await getDirectory();
  const sport = dir.sports.find((s) => s.slug === name);
  if (!sport && name !== "venue") return new Response("Not found", { status: 404 });
  const v = Number(new URL(request.url).searchParams.get("v") ?? "1") || 1;
  const bg = sport?.surface ?? "#121212";
  const line = sport?.on_surface ?? "#FBF7EE";
  const title = sport ? sport.name : "The venue";
  const tilt = ((v * 37) % 24) - 12;
  const cx = 600 + (((v * 53) % 200) - 100);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900">
  <rect width="1200" height="900" fill="${bg}"/>
  <g transform="rotate(${tilt} 600 450)" fill="none" stroke="${line}" stroke-opacity="0.32" stroke-width="10">
    <rect x="-80" y="140" width="1360" height="620"/>
    <line x1="${cx}" y1="140" x2="${cx}" y2="760"/>
    <circle cx="${cx}" cy="450" r="${90 + (v % 4) * 20}"/>
    <rect x="-80" y="300" width="${200 + (v % 3) * 40}" height="300"/>
    <rect x="${1280 - 200 - (v % 3) * 40}" y="300" width="${200 + (v % 3) * 40}" height="300"/>
  </g>
  <rect x="60" y="690" width="1080" height="150" rx="6" fill="#121212" fill-opacity="0.55"/>
  <text x="100" y="758" font-family="Inter, Arial, sans-serif" font-size="56" font-weight="800" fill="#FBF7EE" letter-spacing="-2">${esc(title.toLowerCase())}</text>
  <text x="100" y="808" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="600" fill="#FBF7EE" fill-opacity="0.8">Photo placeholder · real photo to come</text>
</svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=86400" } });
}
