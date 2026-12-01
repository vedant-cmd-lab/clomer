import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getDirectory, getMatch, getPublicNames } from "@/lib/portal/data";
import { crestFontSize, crestInitials, shieldSvg } from "@/lib/portal/crest";
import type { School } from "@/lib/portal/types";
import { detail, eventDay, dayName, fmtDistance, fmtTime, headline, isMultiSide, lookup, orderedSides, setsWon, STAGE_LABEL } from "@/lib/portal/format";

/* A 1080 × 1350 share card for a final result, in the event's colours and type.
   Fonts and the logo are read once, from files bundled with the app (see next.config.ts). */
const font = (weight: number) => readFile(join(process.cwd(), `assets/fonts/inter-latin-${weight}-normal.woff`));
const assets = Promise.all([
  font(500),
  font(800),
  readFile(join(process.cwd(), "public/sites/ssl/assets/ssl-logo.svg"), "utf8").then(
    (svg) => `data:image/svg+xml;base64,${Buffer.from(svg.replace("<svg ", '<svg fill="#FBF7EE" ')).toString("base64")}`,
  ),
]);

const C = { clay: "#2A3ED7", ebony: "#121212", paint: "#FBF7EE", lime: "#DAF561" };

/* The school crest: the shield as an image, the initials laid over it (images cannot carry text here). */
function crest(school: School | undefined, size: number) {
  if (!school) return <div style={{ display: "flex", width: size, height: size * 1.15 }} />;
  const src = `data:image/svg+xml;base64,${Buffer.from(shieldSvg(school.colour)).toString("base64")}`;
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size * 1.15 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img */}
      <img src={src} width={size} height={size * 1.15} alt="" />
      <div style={{ position: "absolute", top: 0, left: 0, width: size, height: size * 1.06, display: "flex", alignItems: "center", justifyContent: "center", color: C.paint, fontWeight: 800, fontSize: (crestFontSize(crestInitials(school.short_name)) / 40) * size, letterSpacing: "-0.02em" }}>
        {crestInitials(school.short_name)}
      </div>
    </div>
  );
}
const MEDAL = ["#E8B931", "#C9CED6", "#C98A55"];

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [match, dir, [medium, heavy, logo]] = await Promise.all([getMatch(id), getDirectory(), assets]);
  if (!match || match.status !== "final") return new Response("Result cards are only made for finished matches.", { status: 404 });

  /* A card is made to be shared, so it names only athletes the public may see, even when a staff
     member (who can see every name) downloads it. */
  const shown = await getPublicNames(match.sides.flatMap((s) => (s.athlete_id ? [s.athlete_id] : [])));
  const look = lookup({ ...dir, athletes: dir.athletes.filter((a) => shown.has(a.id)).map((a) => ({ ...a, display_name: shown.get(a.id) as string })) });
  const cat = look.category(match.category_id);
  const sport = look.sportOf(match.category_id);
  const day = eventDay(match.scheduled_at);
  const sides = orderedSides(cat.format, match);
  const winner = sides.find((s) => s.place === 1) ?? sides[0];
  const w = look.sideName(winner);
  const winnerName = w.primary.toLowerCase();
  const nameSize = winnerName.length > 26 ? 84 : winnerName.length > 18 ? 100 : 120;
  const roundLabel = match.stage === "final" || match.stage === "bronze" ? STAGE_LABEL[match.stage] : match.label;

  const display = { fontWeight: 800, letterSpacing: "-0.045em", lineHeight: 1 } as const;
  const label = { fontWeight: 800, fontSize: 26, letterSpacing: "0.07em", textTransform: "uppercase" } as const;

  const scorePanel = isMultiSide(cat.format) ? (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {sides.slice(0, 3).map((s, i) => {
        const n = look.sideName(s);
        return (
          <div key={s.slot} style={{ display: "flex", alignItems: "center", gap: 24 }}>
            <div style={{ display: "flex", width: 64, height: 64, borderRadius: 32, background: MEDAL[i], alignItems: "center", justifyContent: "center", fontSize: 32, fontWeight: 800, color: C.ebony }}>{i + 1}</div>
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div style={{ display: "flex", fontSize: 38, fontWeight: 800, letterSpacing: "-0.03em" }}>{n.primary}</div>
              <div style={{ display: "flex", fontSize: 26, opacity: 0.6 }}>{n.secondary ?? n.school?.city ?? ""}</div>
            </div>
            <div style={{ display: "flex", fontSize: 48, fontWeight: 800, letterSpacing: "-0.04em" }}>{cat.format === "time" ? fmtTime(s.score.time_ms) : fmtDistance(s.score.cm)}</div>
          </div>
        );
      })}
    </div>
  ) : (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {sides.map((s, i) => {
        const n = look.sideName(s);
        const other = sides[1 - i];
        const more = detail(cat.format, s.score);
        return (
          <div key={s.slot} style={{ display: "flex", alignItems: "center", gap: 24, opacity: s.place === 1 ? 1 : 0.62 }}>
            {crest(n.school, 44)}
            <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
              <div style={{ display: "flex", fontSize: 40, fontWeight: 800, letterSpacing: "-0.03em" }}>{n.primary}</div>
              {n.secondary || more ? <div style={{ display: "flex", fontSize: 26, opacity: 0.65 }}>{[n.secondary, more].filter(Boolean).join(" · ")}</div> : null}
            </div>
            <div style={{ display: "flex", fontSize: 84, fontWeight: 800, letterSpacing: "-0.05em" }}>{headline(cat.format, s.score, other?.score, "final")}</div>
          </div>
        );
      })}
      {cat.format === "sets" ? (
        <div style={{ display: "flex", fontSize: 26, opacity: 0.6 }}>
          {`${setsWon(sides[0]?.score.sets, sides[1]?.score.sets).join("–")} in ${sport.rules.period_name === "set" ? "sets" : "games"}`}
        </div>
      ) : null}
    </div>
  );

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.clay, color: C.paint, fontFamily: "Inter" }}>
        <div style={{ display: "flex", height: 22, background: sport.surface }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "64px 72px 56px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse renders plain img */}
            <img src={logo} width={236} height={112} alt="" />
            <div style={{ display: "flex", ...label, background: C.lime, color: C.ebony, padding: "12px 20px", borderRadius: 6 }}>Result</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", marginTop: 72 }}>
            <div style={{ display: "flex", ...label, opacity: 0.75 }}>{`Day ${day ?? "–"} · ${day ? dayName(day) : ""} · ${roundLabel}`}</div>
            <div style={{ display: "flex", ...display, fontSize: 64, marginTop: 20, textTransform: "lowercase" }}>{cat.name}</div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", marginTop: 60 }}>
            <div style={{ display: "flex", ...label, color: C.lime }}>{match.stage === "bronze" ? "Bronze medal" : match.stage === "final" ? "Gold medal" : "Winner"}</div>
            <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 16 }}>
              {crest(w.school, 104)}
              <div style={{ display: "flex", ...display, fontSize: nameSize, flexWrap: "wrap", flex: 1 }}>{winnerName}</div>
            </div>
            {w.secondary ? <div style={{ display: "flex", fontSize: 38, fontWeight: 500, marginTop: 18, opacity: 0.85 }}>{w.secondary}</div> : null}
          </div>

          <div style={{ display: "flex", flexDirection: "column", marginTop: "auto", background: C.paint, color: C.ebony, borderRadius: 14, padding: "40px 44px" }}>{scorePanel}</div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 40, fontSize: 26, fontWeight: 500 }}>
            <div style={{ display: "flex" }}>School Sports League 2027 · Bengaluru</div>
            {dir.demo ? (
              <div style={{ display: "flex", ...label, fontSize: 22, background: C.lime, color: C.ebony, padding: "8px 14px", borderRadius: 6 }}>Demo data · invented</div>
            ) : (
              <div style={{ display: "flex", ...label, fontSize: 22, opacity: 0.75 }}>9 to 12 January</div>
            )}
          </div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts: [
        { name: "Inter", data: medium, weight: 500, style: "normal" },
        { name: "Inter", data: heavy, weight: 800, style: "normal" },
      ],
      /* not cached: names and results can change (public names switched off, a result corrected) */
      headers: { "Cache-Control": "no-store" },
    },
  );
}
