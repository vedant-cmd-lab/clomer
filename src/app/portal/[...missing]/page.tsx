import { notFound } from "next/navigation";

/* Catches unknown /portal/... addresses so they get the portal's not-found page (with its menu
   and banner) instead of the bare global one. Real routes always win over this catch-all. */
export default function Missing() {
  notFound();
}
