const bearer = [{ bearerAuth: [] }];
const json = (schema: object) => ({ content: { "application/json": { schema } } });
export const spec = {
  openapi: "3.0.3",
  info: { title: "Demo Surgery voice assistant API", version: "0.1.0", description: "Prototype. Synthetic data only." },
  components: { securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } },
  paths: {
    "/api/token": { post: { summary: "Exchange a passcode for a 15-minute token",
      requestBody: { required: true, ...json({ type: "object", required: ["passcode"], properties: { passcode: { type: "string", maxLength: 100 } } }) },
      responses: { "200": { description: "Token issued" }, "401": { description: "Invalid passcode" } } } },
    "/api/chat": { post: { summary: "Send one caller message, get the assistant's reply", security: bearer,
      requestBody: { required: true, ...json({ type: "object", required: ["message"], properties: { message: { type: "string", minLength: 1, maxLength: 500 } } }) },
      responses: { "200": { description: "Reply and outcome (info, booked, escalated or emergency)" }, "400": { description: "Invalid message" }, "401": { description: "Unauthorised" } } } },
    "/api/end": { post: { summary: "End the call and save the call record", security: bearer,
      responses: { "200": { description: "{ logged: boolean }" }, "401": { description: "Unauthorised" } } } },
    "/api/calls": { get: { summary: "List recent call records (admin only)", security: bearer,
      responses: { "200": { description: "Call records, newest first" }, "401": { description: "Unauthorised" }, "403": { description: "Not an admin" } } } },
  },
};