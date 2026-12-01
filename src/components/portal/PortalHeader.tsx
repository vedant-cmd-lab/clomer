import Link from "next/link";
import { signOut } from "@/app/portal/auth-actions";
import type { Staff } from "@/lib/portal/types";
import { ConnectionDot } from "./live";
import { NavLinks } from "./NavLinks";

export const ROLE_LABEL = { organiser: "Organiser", coordinator: "Coordinator", scorer: "Scorer", coach: "Coach" } as const;

export function PortalHeader({ staff }: { staff: Staff | null }) {
  return (
    <header data-chrome className="sticky top-0 z-40 bg-clay text-paint print:hidden">
      <div className="mx-auto flex max-w-[1320px] items-center justify-between gap-4 px-[clamp(16px,4vw,48px)] py-2.5">
        <Link href="/portal" className="flex items-center gap-3" aria-label="SSL’27 live portal home">
          <span className="ssl-logo w-[74px]" />
          <span className="hidden border-l-2 border-paint/60 pl-3 sm:block">
            <span className="ssl-display block text-xl">live portal</span>
          </span>
        </Link>
        <div className="flex items-center gap-3 sm:gap-5">
          <span className="hidden md:inline-flex">
            <ConnectionDot />
          </span>
          {staff ? (
            <div className="flex items-center gap-3">
              <Link href="/portal/admin" className="rounded-[3px] bg-paint px-3 py-2 text-sm font-bold lowercase tracking-[-0.02em] text-clay hover:bg-lime hover:text-ebony">
                {ROLE_LABEL[staff.role]} desk
              </Link>
              <form action={signOut}>
                <button className="min-h-11 text-sm font-bold lowercase shadow-[inset_0_-2px_0_currentColor]">sign out</button>
              </form>
            </div>
          ) : (
            <Link href="/portal/login" className="min-h-11 content-center text-sm font-bold lowercase shadow-[inset_0_-2px_0_currentColor]">
              staff sign in
            </Link>
          )}
        </div>
      </div>
      <NavLinks />
    </header>
  );
}
