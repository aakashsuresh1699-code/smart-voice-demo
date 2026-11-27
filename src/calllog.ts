import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import type { Outcome } from "./agent.js";
const RANK: Outcome[] = ["info", "booked", "escalated", "emergency"];
export const worst = (a: Outcome, b: Outcome): Outcome => (RANK.indexOf(a) >= RANK.indexOf(b) ? a : b);
export type CallRecord = { id: string; started: string; ended: string; duration_s: number; turns: number; outcome: Outcome; red_flag: boolean; tools: string[]; end_reason: string };
const path = () => process.env.CALL_LOG_PATH ?? "data/call-log.jsonl";
// Structured fields only: no transcript, no caller text, no identifiers.
export function writeCall(s: { start: number; turns: number; outcome: Outcome; tools: Set<string> }, reason: string): CallRecord | null {
  if (s.turns === 0) return null;
  const now = Date.now();
  const rec: CallRecord = { id: randomUUID(), started: new Date(s.start).toISOString(), ended: new Date(now).toISOString(), duration_s: Math.round((now - s.start) / 1000), turns: s.turns, outcome: s.outcome, red_flag: s.outcome === "emergency", tools: [...s.tools], end_reason: reason };
  mkdirSync(dirname(path()), { recursive: true, mode: 0o700 });
  appendFileSync(path(), JSON.stringify(rec) + "\n", { mode: 0o600 });
  return rec;
}
export function readCalls(limit = 50): CallRecord[] {
  if (!existsSync(path())) return [];
  return readFileSync(path(), "utf8").trim().split("\n").filter(Boolean).slice(-limit).map((l) => JSON.parse(l)).reverse();
}

//groq api key - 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