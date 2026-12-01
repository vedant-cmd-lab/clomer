import Link from "next/link";

/* Unknown portal addresses, and pages for a match, school, sport, court, recap or edition that
   doesn't exist. Rendered inside the portal layout, so the menu and demo banner stay. */
export default function PortalNotFound() {
  const links = [
    { href: "/portal", label: "today" },
    { href: "/portal/schedule", label: "schedule" },
    { href: "/portal/standings", label: "standings" },
    { href: "/portal/schools", label: "schools" },
  ];
  return (
    <div className="max-w-3xl py-6">
      <p className="ssl-label text-clay">404 · not found</p>
      <h1 className="ssl-display mt-2 text-[clamp(2.4rem,6vw,4.6rem)]">nothing here</h1>
      <p className="mt-3 max-w-[52ch] text-lg text-ebony/75">
        That page doesn’t exist. The link may be mistyped, or the match, school or page it pointed to has been removed.
      </p>
      <ul className="mt-8 flex flex-wrap gap-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="inline-flex min-h-11 items-center rounded-[3px] px-4 font-bold lowercase ring-2 ring-ebony/20 hover:bg-ebony hover:text-paint">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
