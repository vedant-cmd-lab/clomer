import Link from "next/link";
import { dayLabel } from "@/lib/portal/format";
import type { Recap } from "@/lib/portal/types";

/* The latest published recap, as a card that links to it. */
export function RecapTeaser({ recap, others = [] }: { recap: Recap; others?: Recap[] }) {
  return (
    <div className="rounded-md bg-clay p-5 text-paint">
      <p className="ssl-label text-[0.68rem] text-lime">Daily recap · {dayLabel(recap.day)}</p>
      <Link href={`/portal/recaps/${recap.day}`} className="group mt-1 block">
        <h3 className="ssl-display text-[clamp(1.5rem,3vw,2rem)] group-hover:underline">{recap.title}</h3>
        <p className="mt-2 line-clamp-3 text-paint/85">{recap.body.split(/\n\s*\n/)[0]}</p>
        <span className="mt-3 inline-block font-bold lowercase shadow-[inset_0_-3px_0_currentColor]">read the recap →</span>
      </Link>
      {others.length ? (
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-paint/25 pt-3 text-sm">
          {others.map((r) => (
            <Link key={r.day} href={`/portal/recaps/${r.day}`} className="font-semibold underline underline-offset-2">
              Day {r.day} recap
            </Link>
          ))}
        </p>
      ) : null}
    </div>
  );
}
