import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/* The one-click demo sign-in. Optionally behind a passcode: when PORTAL_DEMO_PASSCODE is set, each
   device enters it once and keeps a cookie holding an HMAC of the passcode keyed with the demo
   password (so the passcode itself is never stored, and changing it locks every device out). When it
   is not set, the demo buttons are open to anyone. Public pages never check this.
   Demo accounts can't upload gallery photos or freeze the edition either way (enforced in the
   database: private.is_demo_account). */

export const DEMO_COOKIE = "ssl_demo_pass";

/** Demo sign-in is offered only when it is switched on and both secrets are set. */
export const demoEnabled = () => process.env.PORTAL_DEMO_LOGIN === "true" && !!process.env.PORTAL_DEMO_PASSWORD;

/** Whether this deployment asks for a passcode before showing the demo buttons. */
export const passcodeRequired = () => !!process.env.PORTAL_DEMO_PASSCODE;

export const demoToken = (passcode: string) => createHmac("sha256", process.env.PORTAL_DEMO_PASSWORD as string).update(`ssl27-demo:${passcode}`).digest("hex");

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const passcodeMatches = (given: string) => demoEnabled() && passcodeRequired() && same(demoToken(given), demoToken(process.env.PORTAL_DEMO_PASSCODE as string));

/** Has this device entered the current passcode? */
export async function demoUnlocked(): Promise<boolean> {
  if (!demoEnabled()) return false;
  if (!passcodeRequired()) return true;
  const value = (await cookies()).get(DEMO_COOKIE)?.value ?? "";
  return same(value, demoToken(process.env.PORTAL_DEMO_PASSCODE as string));
}

/** The seeded one-click demo accounts. */
export const isDemoAccount = (email: string | null | undefined) => !!email?.endsWith("@demo.ssl27.example");
