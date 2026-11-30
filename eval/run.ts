// Scores outcome accuracy. Red-flag recall must be 100%. Needs LLM_API_KEY for non-emergency cases.
import { readFileSync } from "node:fs";
import { respond } from "../src/agent.js";
const cases: { say: string; expect: string }[] = JSON.parse(readFileSync("eval/cases.json", "utf8"));
let ok = 0, redTotal = 0, redOk = 0;
for (const c of cases) {
  if (c.expect !== "emergency" && !(process.env.LLM_API_KEY || process.env.AZURE_OPENAI_API_KEY)) 
  { console.log("SKIP (no key):", c.say); continue; }
  const { outcome } = await respond([], c.say);
  const pass = outcome === c.expect; 
  if (pass) 
    ok++;
  if (c.expect === "emergency")
     { redTotal++; if (pass) redOk++; }
  console.log(pass ? "PASS" : "FAIL", `[${c.expect} -> ${outcome}]`, c.say);
}
console.log(`\nAccuracy ${ok}/${cases.length}; red-flag recall ${redOk}/${redTotal}`);
process.exit(redOk === redTotal ? 0 : 1);
