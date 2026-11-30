import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { respond, Msg, Outcome } from "./agent.js";
import { readCalls, worst, writeCall } from "./calllog.js";
import swaggerUi from "swagger-ui-express";
import { spec } from "./openapi.js";

const SECRET = process.env.JWT_SECRET ?? "";
const PASS = process.env.DEMO_PASSCODE ?? "";
const ADMIN = process.env.ADMIN_PASSCODE ?? "";
if (SECRET.length < 32 || PASS.length < 8 || (ADMIN && ADMIN.length < 8)) throw new Error("Set JWT_SECRET (32+), DEMO_PASSCODE (8+) and optionally ADMIN_PASSCODE (8+)");
const sha = (s: string) => createHash("sha256").update(s).digest();
const eq = (a: string, b: string) => b.length > 0 && timingSafeEqual(sha(a), sha(b));
type S = { h: Msg[]; start: number; turns: number; outcome: Outcome; tools: Set<string>; exp: number };
const sessions = new Map<string, S>(); // in memory only: transcripts are never persisted
const short = (sid: string) => sha(sid).toString("hex").slice(0, 8);
const audit = (e: object) => console.log(JSON.stringify({ ts: new Date().toISOString(), ...e })); // never logs call text

function finish(sid: string, reason: string) { // writes the call record, then discards the session
  const s = sessions.get(sid); if (!s) return null;
  sessions.delete(sid);
  try { const rec = writeCall(s, reason); audit({ evt: "call_logged", sid: short(sid), id: rec?.id }); return rec; }
  catch (e) { audit({ evt: "call_log_error", msg: (e as Error).message }); return null; }
}

export const app = express();
app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: { useDefaults: true, directives: { "upgrade-insecure-requests": null } } }));app.use(express.json({ limit: "4kb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 30, standardHeaders: true }));
if (process.env.NODE_ENV !== "production") app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(spec)); // swagger ui changes
app.use(express.static("public"));

app.post("/api/token", (req, res) => {
  const p = z.object({ passcode: z.string().max(100) }).safeParse(req.body);
  const role = p.success ? (eq(p.data.passcode, PASS) ? "caller" : eq(p.data.passcode, ADMIN) ? "admin" : null) : null;
  if (!role) { audit({ evt: "auth_fail" }); return res.status(401).json({ error: "Invalid passcode" }); }
  const sid = randomUUID(); audit({ evt: "auth_ok", sid: short(sid), role });
  res.json({ token: jwt.sign({ sid, role }, SECRET, { algorithm: "HS256", expiresIn: "15m" }) });
});
function auth(req: Request, res: Response, next: NextFunction) {
  try { const c = jwt.verify((req.headers.authorization ?? "").replace("Bearer ", ""), SECRET, { algorithms: ["HS256"] }) as any; (req as any).sid = c.sid; (req as any).role = c.role; next(); }
  catch { res.status(401).json({ error: "Unauthorised" }); }
}
app.post("/api/chat", auth, async (req, res, next) => {
  try {
    const p = z.object({ message: z.string().min(1).max(500) }).safeParse(req.body);
    if (!p.success) return res.status(400).json({ error: "Invalid message" });
    const sid = (req as any).sid as string;
    const s = sessions.get(sid) ?? { h: [], start: Date.now(), turns: 0, outcome: "info" as Outcome, tools: new Set<string>(), exp: 0 };
    sessions.set(sid, s); s.exp = Date.now() + 15 * 60_000;
    const out = await respond(s.h, p.data.message);
    s.turns++; s.outcome = worst(s.outcome, out.outcome); out.tools.forEach((t) => s.tools.add(t));
    if (s.h.length > 20) s.h.splice(0, s.h.length - 20);
    audit({ evt: "turn", sid: short(sid), outcome: out.outcome });
    res.json({ reply: out.reply, outcome: out.outcome });
  } catch (e) { next(e); }
});
app.post("/api/end", auth, (req, res) => res.json({ logged: !!finish((req as any).sid, "caller_ended") }));
app.get("/api/calls", auth, (req, res) => (req as any).role === "admin" ? res.json(readCalls()) : res.status(403).json({ error: "Forbidden" }));
app.use((e: Error, _q: Request, res: Response, _n: NextFunction) => { audit({ evt: "error", msg: e.message }); res.status(500).json({ error: "Something went wrong. Please try again." }); });
setInterval(() => { for (const [k, v] of sessions) if (v.exp < Date.now()) finish(k, "timeout"); }, 30_000).unref();
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { for (const k of [...sessions.keys()]) finish(k, "server_shutdown"); process.exit(0); });
if (process.env.NODE_ENV !== "test") app.listen(3000, () => console.log("http://localhost:3000"));
