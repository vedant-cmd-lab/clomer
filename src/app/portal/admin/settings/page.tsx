import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getAllMatches, getCurrentEdition, getDirectory, getPointsRules, getStaff } from "@/lib/portal/data";
import { ArchiveForm } from "@/components/portal/ArchiveForm";
import { isDemoAccount } from "@/lib/portal/demo-gate";
import { setPublicNames } from "../actions";
import { PointsRulesForm } from "@/components/portal/PointsRulesForm";
import { SectionHead } from "@/components/portal/ui";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsDesk() {
  const [staff, dir, rules, edition, matches] = await Promise.all([getStaff(), getDirectory(), getPointsRules(), getCurrentEdition(), getAllMatches()]);
  if (staff?.role !== "organiser") redirect("/portal/admin");
  const unfinished = matches.filter((m) => m.status !== "final" && m.status !== "cancelled").length;
  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
      <section>
        <SectionHead title="athletes’ names" label="Privacy" />
        <p className="text-ebony/80">
          Public pages show athletes’ names only when this is on <b>and</b> the athlete’s school has confirmed consent. When it is off, the public sees schools only. Coaches always see their own
          school’s athletes; organisers, coordinators and scorers see everyone they need to score.
        </p>
        <form action={setPublicNames} className="mt-5 flex items-center gap-4">
          <input type="hidden" name="value" value={String(!dir.publicNames)} />
          <span className={`rounded-[3px] px-3 py-2 font-bold ${dir.publicNames ? "bg-turf text-white" : "bg-ebony/10"}`}>{dir.publicNames ? "Names shown" : "Schools only"}</span>
          <button className="min-h-11 rounded-[3px] bg-ebony px-4 font-bold lowercase text-paint hover:bg-clay">{dir.publicNames ? "hide names" : "show names"}</button>
        </form>
      </section>
      <section>
        <SectionHead title="points table" label="Baton of Pride" />
        <p className="mb-5 text-ebony/80">Points for each final place in a category. Leave a place empty to award nothing. Standings and every school’s ledger update as soon as you save.</p>
        <PointsRulesForm rules={rules} />
      </section>
      {edition ? (
        <section className="lg:col-span-2">
          <SectionHead title="end of the event" label="Season archive" />
          {edition.status === "archived" ? (
            <p className="rounded-md bg-ebony/5 p-4 text-ebony/80">
              {edition.name} was archived on {new Date(edition.archived_at ?? "").toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}. Its results are final and
              read-only. <Link href={`/portal/archive/${edition.slug}`} className="font-semibold underline underline-offset-2">See it in the archive</Link>.
            </p>
          ) : (
            <div className="max-w-2xl">
              {isDemoAccount(staff.email) ? (
                <p className="rounded-md border-2 border-dashed border-ebony/25 bg-paint p-4 text-ebony/80">
                  Freezing the edition is turned off for demo accounts, so the public demo stays live. A real organiser account can archive the edition here when the event ends.
                </p>
              ) : (
                <ArchiveForm slug={edition.slug} name={edition.name} unfinished={unfinished} />
              )}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
