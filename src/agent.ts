import { EMERGENCY_REPLY, isRedFlag, redact } from "./safety.js";
export type Msg = { role: "system" | "user" | "assistant" | "tool"; content: string | null; tool_calls?: any[]; tool_call_id?: string };
export type Outcome = "emergency" | "escalated" | "booked" | "info";
const SYSTEM = `You are the phone assistant for Demo Surgery (a fictional GP practice). You help with opening hours, booking appointments and routing calls.
Rules: NEVER give medical advice, diagnoses or medication guidance. If the caller is distressed, unsure, or asks for clinical advice, call escalate_to_human. Never ask for NHS number, date of birth or address. Reply in at most two short spoken sentences.When a caller asks for any appointment, including a nurse or blood test appointment, call book_appointment straight away (kind "nurse" for nurse or blood test requests) rather than asking follow-up questions first.`;
export const TOOLS = [
  { type: "function", function: { name: "check_opening_hours", description: "Surgery opening hours", parameters: { type: "object", properties: {} } } },
  { type: "function", function: { name: "book_appointment", description: "Request an appointment slot", parameters: { type: "object", properties: { kind: { type: "string", enum: ["routine", "urgent", "nurse"] }, preferred_day: { type: "string" } }, required: ["kind"] } } },
  { type: "function", function: { name: "escalate_to_human", description: "Hand the call to a human receptionist", parameters: { type: "object", properties: { reason: { type: "string" } }, required: ["reason"] } } },
];
export function runTool(name: string, args: any): { result: string; outcome?: Outcome } {
  if (name === "check_opening_hours") return { result: "Mon-Fri 8:00-18:30. Closed weekends." };
  if (name === "book_appointment") return { result: `Request logged: ${args.kind} appointment, ${args.preferred_day ?? "earliest"}. Reception will confirm by text.`, outcome: "booked" };
  if (name === "escalate_to_human") return { result: "Transferring to a human receptionist.", outcome: "escalated" };
  return { result: "Unknown tool" };
}
async function llm(messages: Msg[]) {
  const az = process.env.AZURE_OPENAI_ENDPOINT;
  const key = process.env.AZURE_OPENAI_API_KEY ?? process.env.LLM_API_KEY;
  if (!key) throw new Error("No LLM key set");
  let url: string; const headers: Record<string, string> = { "content-type": "application/json" }; const body: any = { messages, tools: TOOLS, temperature: 0.2 };
  if (az) { // Azure OpenAI: deployment name replaces model; key goes in api-key header
    const dep = process.env.AZURE_OPENAI_DEPLOYMENT; if (!dep) throw new Error("AZURE_OPENAI_DEPLOYMENT not set");
    url = `${az.replace(/\/$/, "")}/openai/deployments/${dep}/chat/completions?api-version=${process.env.AZURE_OPENAI_API_VERSION ?? "2024-10-21"}`;
    headers["api-key"] = key;
  } else {
    url = `${process.env.LLM_BASE_URL ?? "https://api.openai.com/v1"}/chat/completions`;
    headers.authorization = `Bearer ${key}`; body.model = process.env.LLM_MODEL ?? "gpt-4o-mini";
  }
  const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`LLM error ${r.status}`);
  return (await r.json()).choices[0].message;
}
export async function respond(history: Msg[], userText: string): Promise<{ reply: string; outcome: Outcome; tools: string[] }> {
  if (isRedFlag(userText)) { history.push({ role: "user", content: "[red-flag]" }, { role: "assistant", content: EMERGENCY_REPLY }); return { reply: EMERGENCY_REPLY, outcome: "emergency", tools: [] }; }
  history.push({ role: "user", content: redact(userText) });
  let outcome: Outcome = "info"; const used: string[] = [];
  for (let i = 0; i < 4; i++) {
    const m = await llm([{ role: "system", content: SYSTEM }, ...history]);
history.push({ role: "assistant", content: m.content ?? null, tool_calls: m.tool_calls });    if (!m.tool_calls?.length) return { reply: m.content ?? "Sorry, could you repeat that?", outcome, tools: used };
    for (const c of m.tool_calls) {
      let args = {}; try { args = JSON.parse(c.function.arguments); } catch {}
      used.push(c.function.name); const t = runTool(c.function.name, args);
      if (t.outcome) outcome = t.outcome;
      history.push({ role: "tool", tool_call_id: c.id, content: t.result });
    }
  }
  return { reply: "Let me transfer you to a receptionist.", outcome: "escalated", tools: used };
}
