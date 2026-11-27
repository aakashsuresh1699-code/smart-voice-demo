// Deterministic safety layer: runs BEFORE the LLM on every turn. Never relies on the model.
const RED_FLAGS: RegExp[] = [
  /chest (pain|tight)/i, /(can'?t|cannot|struggling to|difficulty) breath/i, /not breathing/i,
  /suicid|kill myself|end my life|want to die/i, /stroke|face (is )?droop|slurred speech/i,
  /unconscious|unresponsive|seizure|fitting|severe bleeding|overdos/i, /anaphyla|(tongue|throat) (is )?swell/i,
];
export const EMERGENCY_REPLY =
  "This sounds like it could be an emergency. Please hang up and call 999 now. If you are thinking of harming yourself, call 999 or Samaritans on 116 123.";
export const isRedFlag = (t: string): boolean => RED_FLAGS.some((r) => r.test(t));
// Data minimisation: strip identifiers before anything reaches the LLM or logs.
export function redact(t: string): string {
  return t
    .replace(/\b\d{3}[ -]?\d{3}[ -]?\d{4}\b/g, "[NHS_NO]")
    .replace(/(?:\+44\s?|\b0)\d{3,4}[ -]?\d{3}[ -]?\d{3,4}\b/g, "[PHONE]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[EMAIL]")
    .replace(/\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/g, "[DATE]")
    .replace(/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/gi, "[POSTCODE]");
}
