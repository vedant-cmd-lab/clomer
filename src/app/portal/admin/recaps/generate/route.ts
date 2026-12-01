import { NextResponse } from "next/server";
import { getStaff } from "@/lib/portal/data";
import { templateRecap } from "@/lib/portal/recap";
import { writeRecapWithAi } from "@/lib/portal/recap-ai";
import { buildRecapFacts, daysWithResults } from "@/lib/portal/recap-server";

/* Writes a draft recap for one day. Organisers only. The AI model is called from here, on the
   server, with the key from ANTHROPIC_API_KEY; the browser only ever sees the finished text. When no
   key is set (or the model fails) the template writes it instead. Nothing is saved here: the
   organiser reviews the draft and saves or publishes it from the recap desk. */
export const maxDuration = 120;

export async function POST(request: Request) {
  const staff = await getStaff();
  if (staff?.role !== "organiser") return NextResponse.json({ error: "Only organisers can write recaps." }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { day?: unknown; useAi?: unknown };
  const day = Number(body.day);
  if (![1, 2, 3, 4].includes(day)) return NextResponse.json({ error: "Choose a day from 1 to 4." }, { status: 400 });
  if (!(await daysWithResults()).includes(day)) return NextResponse.json({ error: `Day ${day} has no finished matches yet.` }, { status: 400 });

  const facts = await buildRecapFacts(day);
  const ai = body.useAi === false ? { recap: null, note: "Written from the template." } : await writeRecapWithAi(facts);
  const recap = ai.recap ?? { ...templateRecap(facts), model: null };
  return NextResponse.json({ title: recap.title, body: recap.body, model: recap.model, source: ai.recap ? "ai" : "template", note: ai.note, facts });
}
