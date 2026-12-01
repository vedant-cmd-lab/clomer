import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getRecaps, getStaff } from "@/lib/portal/data";
import { dayName } from "@/lib/portal/format";
import { aiConfigured } from "@/lib/portal/recap-ai";
import { daysWithResults } from "@/lib/portal/recap-server";
import { RecapEditor } from "@/components/portal/RecapEditor";
import { SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Daily recaps" };

export default async function RecapDesk() {
  const [staff, recaps, days] = await Promise.all([getStaff(), getRecaps(), daysWithResults()]);
  if (staff?.role !== "organiser") redirect("/portal/admin");
  const ai = aiConfigured();
  return (
    <div className="grid grid-cols-1 gap-8">
      <section>
        <SectionHead title="daily recaps" label="Written from each day’s results" />
        <p className="max-w-[70ch] text-ebony/80">
          A recap is written from that day’s finished matches: medals decided, the closest and widest results, standout performances and the movement in the table.{" "}
          {ai
            ? "An AI model writes it from those facts only, on the server. If it can’t, the template writes it instead."
            : "No AI model is set up (ANTHROPIC_API_KEY), so the template writes it."}{" "}
          Names follow the public-names setting. Nothing goes public until you publish, and every save is in the audit log.
        </p>
      </section>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {[1, 2, 3, 4].map((day) => (
          <RecapEditor key={`${day}-${recaps.find((r) => r.day === day)?.updated_at ?? "new"}`} day={day} dayName={dayName(day)} hasResults={days.includes(day)} recap={recaps.find((r) => r.day === day) ?? null} aiReady={ai} />
        ))}
      </div>
    </div>
  );
}
