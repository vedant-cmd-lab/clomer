import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAnnouncements, getDirectory, getStaff } from "@/lib/portal/data";
import { AnnouncementDesk } from "@/components/portal/AnnouncementDesk";

export const metadata: Metadata = { title: "Announcements desk" };

export default async function AnnouncementsDesk() {
  const [staff, dir, items] = await Promise.all([getStaff(), getDirectory(), getAnnouncements()]);
  if (!staff || (staff.role !== "organiser" && staff.role !== "coordinator")) redirect("/portal/admin");
  const sports = staff.role === "coordinator" ? dir.sports.filter((s) => s.id === staff.sport_id) : dir.sports;
  const editable = items.filter((a) => staff.role === "organiser" || a.sport_id === staff.sport_id).map((a) => a.id);
  return <AnnouncementDesk items={items} sports={sports.map((s) => ({ id: s.id, name: s.name }))} anySport={staff.role === "organiser"} editable={editable} />;
}
