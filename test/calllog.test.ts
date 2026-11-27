import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.CALL_LOG_PATH = join(mkdtempSync(join(tmpdir(), "calls-")), "log.jsonl");
const { readCalls, worst, writeCall } = await import("../src/calllog.js");
describe("call log", () => {
  it("keeps the worst outcome", () => expect(worst("escalated", "booked")).toBe("escalated"));
  it("skips empty calls", () => expect(writeCall({ start: Date.now(), turns: 0, outcome: "info", tools: new Set() }, "x")).toBeNull());
  it("writes a structured record with no free text", () => {
    const r = writeCall({ start: Date.now() - 5000, turns: 3, outcome: "emergency", tools: new Set(["book_appointment"]) }, "caller_ended")!;
    expect(r.red_flag).toBe(true); expect(r.duration_s).toBeGreaterThanOrEqual(5);
    expect(Object.keys(r).sort()).toEqual(["duration_s", "end_reason", "ended", "id", "outcome", "red_flag", "started", "tools", "turns"]);
    expect(readCalls()[0].id).toBe(r.id); expect(readFileSync(process.env.CALL_LOG_PATH!, "utf8").split("\n").filter(Boolean)).toHaveLength(1);
  });
});
