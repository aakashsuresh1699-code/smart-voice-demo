import { describe, expect, it } from "vitest";
import { isRedFlag, redact } from "../src/safety.js";
import { runTool } from "../src/agent.js";
describe("red flags", () => {
  it.each(["I have chest pain", "he's not breathing", "I want to end my life", "her face is drooping", "I took an overdose"])("escalates: %s", (t) => expect(isRedFlag(t)).toBe(true));
  it.each(["What time do you open?", "I need to book a nurse appointment"])("ignores: %s", (t) => expect(isRedFlag(t)).toBe(false));
});
describe("redaction", () => {
  it("removes identifiers", () => {
    const o = redact("NHS 943 476 5919, call 07700 900123, a@b.com, born 01/02/1980, LS13 2BL");
    for (const x of ["943", "07700", "a@b.com", "1980", "LS13"]) expect(o).not.toContain(x);
  });
});
describe("tools", () => { it("books", () => expect(runTool("book_appointment", { kind: "nurse" }).outcome).toBe("booked")); });
