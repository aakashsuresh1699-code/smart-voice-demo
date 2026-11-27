# Demo Surgery voice assistant (SMART Voice-style prototype)
Browser mic -> speech-to-text -> LLM agent with tool calling -> text-to-speech. **Synthetic data only. Not a medical device. Prototype, not production.**

**Author - Aakash Suresh Kumar **

## Run
```
npm ci
export JWT_SECRET=$(openssl rand -hex 32) DEMO_PASSCODE=choose-a-passcode ADMIN_PASSCODE=another-passcode
export AZURE_OPENAI_ENDPOINT=https://<resource>.openai.azure.com AZURE_OPENAI_API_KEY=... AZURE_OPENAI_DEPLOYMENT=<your-gpt-deployment-name>
npm test && npm run eval && npm run dev      # http://localhost:3000 (Chrome for speech)
```
Azure OpenAI is the default. Without `AZURE_OPENAI_ENDPOINT` it falls back to any OpenAI-compatible API via `LLM_API_KEY` / `LLM_BASE_URL` / `LLM_MODEL`. The deployment must be a chat model that supports tool calling.

## Call logging
When a call ends (End call button, 15-minute timeout, or server shutdown) one record is appended to `data/call-log.jsonl` (file mode 600): call id, start/end, duration, turn count, worst outcome (info < booked < escalated < emergency), tools used, end reason. **No transcript or free text is stored.** Admins view records with `POST /api/token` using `ADMIN_PASSCODE`, then `GET /api/calls`. Production would write to SQL Server with retention rules. A hard crash mid-call loses that call's record.

## Security and patient-data controls
| Risk | Control |
|---|---|
| Unsafe clinical advice | Red-flag rules in code run before the LLM every turn; prompt forbids advice; ambiguity escalates to a human |
| Identifiers leaking | NHS no., phone, email, DOB, postcode redacted before the LLM and logs; prompt never asks for them |
| Unauthorised access | Passcode -> 15-minute HS256 JWT; secrets from env, app refuses to start without them |
| Abuse / injection | zod validation, 500-char limit, 4kb body cap, rate limit, helmet headers, tool calls limited to a fixed allow-list |
| Data retention | No transcripts persisted; session memory in RAM, expires after 15 min; audit log holds hashed session id + outcome only |
| Info disclosure | Generic error messages; stack traces never returned |

## Hazard log (DCB0129-style, abbreviated)
| Hazard | Mitigation |
|---|---|
| Emergency not recognised | Deterministic red-flag list; eval requires 100% recall |
| LLM gives medical advice | Prompt rule + escalation tool + eval cases |
| LLM invents a booking | Bookings only via tool result; reply follows tool output |
| Caller data stored | Redaction + no persistence |

## Known limits 
- Browser speech recognition (Chrome) sends audio to the browser vendor. Production would use Azure Speech under a data-processing agreement.
- Keyword red flags are a floor, not a clinical triage tool. Needs clinical sign-off.
- Not built yet: real telephony (Twilio/SIP), persistent store, Azure deployment/IaC, GP-system integration.

## Demo (5 min)
1. Architecture and the safety-first design. 2. Ask opening hours and book a nurse slot. 3. Say "chest pain" and show the instant 999 response without the LLM. 4. Show `npm run eval` and the CI file. 5. Discuss limits above.
