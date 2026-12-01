import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getStaff } from "@/lib/portal/data";
import { demoSignIn } from "../auth-actions";
import { LoginForm } from "@/components/portal/LoginForm";

export const metadata: Metadata = { title: "Staff sign in" };

const DEMO = [
  { role: "organiser", who: "Anjali Rao", scope: "Whole event: scoring, schedule, corrections, announcements, settings" },
  { role: "coordinator", who: "Farhan Siddiqui", scope: "Football: scoring, schedule changes, corrections, football announcements" },
  { role: "scorer", who: "Deepa Nair", scope: "Basketball court 1: scores the matches on that court" },
  { role: "coach", who: "Rahul Menon", scope: "Yamuna Reed School: the school’s fixtures, athletes and points" },
] as const;

type Search = Promise<{ next?: string; error?: string }>;

export default async function LoginPage({ searchParams }: { searchParams: Search }) {
  const { next, error } = await searchParams;
  if (await getStaff()) redirect(next?.startsWith("/portal/") ? next : "/portal/admin");
  const demo = process.env.PORTAL_DEMO_LOGIN === "true" && !!process.env.PORTAL_DEMO_PASSWORD;

  return (
    <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-2">
      <section>
        <h1 className="ssl-display text-[clamp(2.4rem,6vw,4.2rem)]">staff sign in</h1>
        <p className="mt-3 max-w-[40ch] text-ebony/70">Organisers, coordinators, scorers and coaches sign in with a one-time code sent to their email.</p>
        <div className="mt-8">
          <LoginForm next={next ?? ""} />
        </div>
      </section>
      {demo ? (
        <section className="rounded-md bg-ebony p-6 text-paint">
          <p className="ssl-label text-lime">Live demo</p>
          <h2 className="ssl-display mt-2 text-3xl">sign in as a role</h2>
          <p className="mt-2 text-sm text-paint/70">Seeded demo accounts, one click, no email needed. Turned off when PORTAL_DEMO_LOGIN is not set.</p>
          {error ? <p className="mt-4 rounded-[3px] bg-pen px-3 py-2 text-sm font-semibold">Demo sign-in failed. Check PORTAL_DEMO_PASSWORD matches the seeded accounts.</p> : null}
          <ul className="mt-6 grid gap-3">
            {DEMO.map((d) => (
              <li key={d.role}>
                <form action={demoSignIn}>
                  <input type="hidden" name="role" value={d.role} />
                  <input type="hidden" name="next" value={next ?? ""} />
                  <button className="group flex w-full items-center justify-between gap-4 rounded-md bg-paint/10 px-4 py-3 text-left ring-1 ring-paint/20 transition hover:bg-paint hover:text-ebony">
                    <span>
                      <span className="block font-bold">
                        {d.role} <span className="font-medium opacity-70">· {d.who}</span>
                      </span>
                      <span className="block text-sm opacity-70">{d.scope}</span>
                    </span>
                    <span aria-hidden className="text-xl">→</span>
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
