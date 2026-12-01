import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/* The one-click demo sign-in is behind a passcode (PORTAL_DEMO_PASSCODE), entered once per device.
   The device keeps a cookie holding an HMAC of the passcode keyed with the demo password, so the
   passcode itself is never stored, and changing it signs every device out of the demo. Public
   pages never check this. */

export const DEMO_COOKIE = "ssl_demo_pass";

/** Demo sign-in is offered only when it is switched on and both secrets are set. */
export const demoEnabled = () => process.env.PORTAL_DEMO_LOGIN === "true" && !!process.env.PORTAL_DEMO_PASSWORD && !!process.env.PORTAL_DEMO_PASSCODE;

export const demoToken = (passcode: string) => createHmac("sha256", process.env.PORTAL_DEMO_PASSWORD as string).update(`ssl27-demo:${passcode}`).digest("hex");

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const passcodeMatches = (given: string) => demoEnabled() && same(demoToken(given), demoToken(process.env.PORTAL_DEMO_PASSCODE as string));

/** Has this device entered the current passcode? */
export async function demoUnlocked(): Promise<boolean> {
  if (!demoEnabled()) return false;
  const value = (await cookies()).get(DEMO_COOKIE)?.value ?? "";
  return same(value, demoToken(process.env.PORTAL_DEMO_PASSCODE as string));
}
