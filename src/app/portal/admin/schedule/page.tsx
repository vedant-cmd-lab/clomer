import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAllMatches, getDirectory, getStaff } from "@/lib/portal/data";
import { lookup } from "@/lib/portal/format";
import { myMatches } from "@/lib/portal/permissions";
import { RescheduleRow } from "@/components/portal/RescheduleRow";
import { Empty, SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Schedule desk" };

/* Organisers (every sport) and coordinators (their sport) move, postpone or cancel matches that have not started. */
export default async function ScheduleDesk() {
  const [staff, dir, matches] = await Promise.all([getStaff(), getDirectory(), getAllMatches()]);
  if (!staff || (staff.role !== "organiser" && staff.role !== "coordinator")) redirect("/portal/admin");
  const look = lookup(dir);
  const open = myMatches(staff, matches, dir).filter((m) => ["scheduled", "postponed", "cancelled"].includes(m.status));
  return (
    <section>
      <SectionHead title="change the schedule" label="Matches that have not started" />
      {open.length ? (
        <ul className="grid grid-cols-1 gap-2">
          {open.map((m) => {
            const sport = look.sportOf(m.category_id);
            const cat = look.category(m.category_id);
            return (
              <RescheduleRow
                key={m.id}
                match={m}
                title={`${cat.name} · ${m.label}`}
                subject={`${cat.gender} ${sport.name.toLowerCase()}${cat.event ? ` ${cat.event}` : ""} ${m.label.toLowerCase()}`}
                courts={dir.courts.filter((c) => c.sport_id === sport.id).map((c) => ({ id: c.id, name: c.name }))}
              />
            );
          })}
        </ul>
      ) : (
        <Empty>Every match has started or finished.</Empty>
      )}
    </section>
  );
}
