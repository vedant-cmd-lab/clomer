/* Small presentational pieces shared by portal pages (server or client). */
import Link from "next/link";
import type { ReactNode } from "react";
import { STATUS_LABEL } from "@/lib/portal/format";
import type { MatchStatus } from "@/lib/portal/types";

export function StatusPill({ status, period }: { status: MatchStatus; period?: string | null }) {
  const tone: Record<MatchStatus, string> = {
    live: "bg-pen text-white",
    paused: "bg-court text-ebony",
    final: "bg-ebony text-paint",
    scheduled: "bg-transparent text-ebony ring-2 ring-inset ring-ebony/25",
    postponed: "bg-court/20 text-ebony ring-2 ring-inset ring-court",
    cancelled: "bg-transparent text-ebony/50 ring-2 ring-inset ring-ebony/15 line-through",
  };
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[3px] px-2 py-1 ssl-label text-[0.68rem] ${tone[status]}`}>
      {status === "live" && <span className="size-1.5 rounded-full bg-white live-dot" />}
      {STATUS_LABEL[status]}
      {period && (status === "live" || status === "paused") ? <span className="font-semibold normal-case tracking-normal opacity-90">· {period}</span> : null}
    </span>
  );
}

export function SectionHead({ title, label, action, tone = "dark" }: { title: ReactNode; label?: ReactNode; action?: ReactNode; tone?: "dark" | "light" }) {
  return (
    <div className={`mb-4 flex flex-wrap items-end justify-between gap-3 border-b-[3px] pb-3 ${tone === "dark" ? "border-ebony" : "border-paint/80"}`}>
      <div>
        {label ? <p className="ssl-label mb-2 opacity-70">{label}</p> : null}
        <h2 className="ssl-display text-[clamp(1.7rem,3.4vw,2.6rem)]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-base font-bold lowercase tracking-[-0.03em] shadow-[inset_0_-3px_0_currentColor] hover:text-clay">
      {children} <span aria-hidden>→</span>
    </Link>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-md border-2 border-dashed border-ebony/20 px-4 py-6 text-center text-sm font-medium text-ebony/60">{children}</p>;
}

/* "1st", "2nd", "3rd" in medal colours. */
export function Place({ place }: { place: number | null }) {
  if (!place) return null;
  const medal = place === 1 ? "bg-[#E8B931] text-ebony" : place === 2 ? "bg-[#C9CED6] text-ebony" : place === 3 ? "bg-[#C98A55] text-ebony" : "bg-ebony/10 text-ebony";
  const suffix = place === 1 ? "st" : place === 2 ? "nd" : place === 3 ? "rd" : "th";
  return (
    <span className={`inline-flex h-6 min-w-9 items-center justify-center rounded-[3px] px-1.5 text-xs font-bold ${medal}`}>
      {place}
      {suffix}
    </span>
  );
}
