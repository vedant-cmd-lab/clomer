/* A school's crest: shield, colour and initials. Works in server and client components. */
import { crestFontSize, crestInitials, SHIELD_PATH, SHIELD_VIEWBOX } from "@/lib/portal/crest";

export function Crest({ school, size = 24, className = "" }: { school?: { short_name: string; colour: string; name: string } | null; size?: number; className?: string }) {
  if (!school) return <span aria-hidden className={`inline-block shrink-0 ${className}`} style={{ width: size, height: size * 1.15 }} />;
  return (
    <svg viewBox={SHIELD_VIEWBOX} width={size} height={size * 1.15} role="img" aria-label={`${school.name} crest`} className={`shrink-0 ${className}`}>
      <path d={SHIELD_PATH} fill={school.colour} />
      <path d={SHIELD_PATH} fill="none" stroke="#FBF7EE" strokeOpacity={0.55} strokeWidth={2} transform="translate(4 4.2) scale(0.8)" />
      <text x="20" y="26.5" textAnchor="middle" fontSize={crestFontSize(crestInitials(school.short_name))} fontWeight={800} fill="#FBF7EE" fontFamily="var(--font-inter), Inter, Arial, sans-serif" letterSpacing="-0.3">
        {crestInitials(school.short_name)}
      </text>
    </svg>
  );
}
