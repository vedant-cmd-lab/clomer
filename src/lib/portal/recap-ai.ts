import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { RecapFacts } from "./recap";

/* Writes a recap with Claude, from the day's facts only. Runs on the server: the API key is read
   from ANTHROPIC_API_KEY and never reaches the browser. Returns null (and the caller uses the
   template) when no key is set, the model declines, or anything goes wrong. */

const MODEL = "claude-opus-5-5";

const SYSTEM = `You write the daily recap for the School Sports League 2027 live portal: four days of school sport in Bengaluru, 50 schools, ten sports, competing for the Baton of Pride.

Write from the JSON facts you are given and nothing else. Every result, score, time, name, rank and number must come from the facts; do not add players, quotes, weather or atmosphere that are not there. Use names exactly as given. Where the facts give only a school, name only the school: some athletes' names are not public.

Readers are students, parents and teachers. Write warm, clear, plain English in short paragraphs: 150 to 230 words. Lead with the biggest story of the day (a gold medal, a close finish, a change at the top of the table), then the other medal results, then standout performances and the table. No headings, lists or emoji in the body.

The title is one line under 70 characters, starting "Day N:".`;

const SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "One-line title starting 'Day N:', under 70 characters" },
    body: { type: "string", description: "The recap: short paragraphs separated by a blank line, 150 to 230 words" },
  },
  required: ["title", "body"],
  additionalProperties: false,
} as const;

export type AiRecap = { title: string; body: string; model: string };
export type AiOutcome = { recap: AiRecap | null; note: string };

export const aiConfigured = () => !!process.env.ANTHROPIC_API_KEY;

export async function writeRecapWithAi(facts: RecapFacts): Promise<AiOutcome> {
  if (!aiConfigured()) return { recap: null, note: "No ANTHROPIC_API_KEY is set, so the recap was written from the template." };
  const client = new Anthropic();
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      /* if the model declines, the API retries on a fallback model in the same call */
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: `Facts for day ${facts.day}:\n\n${JSON.stringify(facts, null, 2)}` }],
    });
    if (response.stop_reason === "refusal") return { recap: null, note: "The model declined, so the recap was written from the template." };
    if (response.stop_reason === "max_tokens") return { recap: null, note: "The model ran out of room, so the recap was written from the template." };
    const text = response.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const parsed = JSON.parse(text) as { title?: unknown; body?: unknown };
    if (typeof parsed.title !== "string" || typeof parsed.body !== "string" || !parsed.title.trim() || !parsed.body.trim()) {
      return { recap: null, note: "The model's answer was incomplete, so the recap was written from the template." };
    }
    return { recap: { title: parsed.title.trim(), body: parsed.body.trim(), model: response.model }, note: `Written by ${response.model}. Check it against the results before publishing.` };
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return { recap: null, note: "The ANTHROPIC_API_KEY was rejected, so the recap was written from the template." };
    if (error instanceof Anthropic.RateLimitError) return { recap: null, note: "The AI model is busy (rate limited), so the recap was written from the template. Try again shortly." };
    if (error instanceof Anthropic.APIError) return { recap: null, note: `The AI model returned an error (${error.status}), so the recap was written from the template.` };
    if (error instanceof SyntaxError) return { recap: null, note: "The model's answer could not be read, so the recap was written from the template." };
    return { recap: null, note: "The AI model could not be reached, so the recap was written from the template." };
  }
}
