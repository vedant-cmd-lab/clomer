/* A school's squads, grouped by sport and gender, in squad-number order. */
import type { Athlete, Sport } from "@/lib/portal/types";
import { Empty } from "./ui";

export function SquadList({ athletes, sports, hiddenNote }: { athletes: Athlete[]; sports: Sport[]; hiddenNote?: boolean }) {
  if (!athletes.length) {
    return <Empty>{hiddenNote ? "Athletes’ names are not shown publicly." : "No athletes entered."}</Empty>;
  }
  const groups = new Map<string, Athlete[]>();
  for (const a of athletes) {
    const key = `${a.sport_id}|${a.gender ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), a]);
  }
  const sportOf = (id: number) => sports.find((s) => s.id === id);
  return (
    <div className="grid grid-cols-1 gap-5">
      {[...groups.entries()]
        .sort(([a], [b]) => (sportOf(Number(a.split("|")[0]))?.sort ?? 0) - (sportOf(Number(b.split("|")[0]))?.sort ?? 0) || a.localeCompare(b))
        .map(([key, list]) => {
          const [sportId, gender] = key.split("|");
          const sport = sportOf(Number(sportId));
          return (
            <details key={key} className="group rounded-md bg-paint ring-1 ring-ebony/10" open={list.length <= 4}>
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-4 py-2" style={{ boxShadow: `inset 4px 0 0 ${sport?.surface ?? "#121212"}` }}>
                <span className="font-bold">
                  {sport?.name}
                  {gender ? `, ${gender}` : ""}
                </span>
                <span className="text-sm text-ebony/60">
                  {list.length} {list.length === 1 ? "athlete" : sport?.team ? "in the squad" : "athletes"}
                </span>
              </summary>
              <ol className="grid grid-cols-1 gap-x-6 px-4 pb-3 sm:grid-cols-2">
                {list.map((a) => (
                  <li key={a.id} className="flex items-baseline gap-3 border-t border-ebony/10 py-1.5">
                    <span className="w-6 text-right text-sm font-bold text-ebony/45">{a.squad_no ?? "–"}</span>
                    <span className="min-w-0 flex-1 truncate font-semibold">{a.display_name}</span>
                    <span className="text-xs text-ebony/55">class {a.class}</span>
                  </li>
                ))}
              </ol>
            </details>
          );
        })}
    </div>
  );
}
