import Link from "next/link";
import { redirect } from "next/navigation";
import { getDirectory, getStaff } from "@/lib/portal/data";
import { scopeLabel } from "@/lib/portal/permissions";
import { ROLE_LABEL } from "@/components/portal/PortalHeader";

/* Every staff page sits behind this: signed in, with a staff role. proxy.ts already sends
   signed-out visitors to the login page; this catches accounts that have no staff role. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [staff, dir] = await Promise.all([getStaff(), getDirectory()]);
  if (!staff) redirect("/portal/login?next=/portal/admin");

  const links = [
    { href: "/portal/admin", label: staff.role === "coach" ? "my school" : "my matches", show: true },
    { href: "/portal/admin/schedule", label: "schedule", show: staff.role === "organiser" || staff.role === "coordinator" },
    { href: "/portal/admin/announcements", label: "announcements", show: staff.role === "organiser" || staff.role === "coordinator" },
    { href: "/portal/admin/settings", label: "settings", show: staff.role === "organiser" },
    { href: "/portal/admin/audit", label: "audit log", show: staff.role === "organiser" },
    { href: "/portal/admin/recaps", label: "recaps", show: staff.role === "organiser" },
    { href: "/portal/admin/gallery", label: "gallery", show: staff.role === "organiser" },
    { href: "/portal/admin/player-of-the-day", label: "player of the day", show: staff.role === "organiser" },
    { href: "/portal/admin/qr", label: "court QR codes", show: staff.role === "organiser" },
    { href: "/portal/screen", label: "big screen ↗", show: staff.role === "organiser" },
  ].filter((l) => l.show);

  return (
    <div>
      <div className="bleed -mt-6 mb-8 print:hidden flex flex-wrap items-center justify-between gap-4 border-b-[3px] border-ebony bg-paint py-4">
        <div>
          <p className="ssl-label text-[0.68rem] text-clay">
            {ROLE_LABEL[staff.role]} desk · {scopeLabel(staff, dir)}
          </p>
          <p className="mt-1 text-lg font-bold tracking-[-0.02em]">{staff.display_name}</p>
        </div>
        <nav className="flex flex-wrap gap-1" aria-label="Staff">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="inline-flex min-h-10 items-center rounded-[3px] px-3 text-sm font-bold lowercase ring-1 ring-ebony/15 hover:bg-ebony hover:text-paint">
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
      {children}
    </div>
  );
}
