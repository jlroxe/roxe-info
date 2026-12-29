// Run with: node --test
import { afterEach, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { handleContact } from "../src/contact.js";

const realFetch = globalThis.fetch;
let env, saved, sent, human;

beforeEach(() => {
  saved = [];
  sent = [];
  human = true;
  globalThis.fetch = async () => Response.json({ success: human });
  env = {
    SITE_NAME: "example.com",
    TURNSTILE_SITEKEY: "site-key",
    TURNSTILE_SECRET: "secret",
    CONTACT_TO: "owner@example.com",
    CONTACT_FROM: "contact@example.workers.dev",
    CONTACT_LIMIT: { limit: async () => ({ success: true }) },
    EMAIL: { send: async (mail) => sent.push(mail) },
    DB: {
      prepare: (sql) => ({
        bind: (...values) => ({ run: async () => { if (sql.startsWith("INSERT")) saved.push(values); } }),
      }),
    },
  };
});
afterEach(() => { globalThis.fetch = realFetch; });

const good = { name: "Ada", email: "ada@example.com", message: "Hello\nthere", token: "t" };
const post = (body, headers = {}) =>
  handleContact(
    new Request("https://example.com/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env,
  );

test("saves a message and emails an alert that replies to the visitor", async () => {
  assert.equal((await post(good)).status, 200);
  assert.deepEqual(saved[0].slice(1), ["Ada", "ada@example.com", "Hello\nthere"]);
  assert.equal(sent[0].to, "owner@example.com");
  assert.equal(sent[0].replyTo, "ada@example.com");
});

test("never sends private settings to the page", async () => {
  const response = await handleContact(new Request("https://example.com/api/contact"), env);
  assert.deepEqual(await response.json(), { sitekey: "site-key" });
});

test("reports every field that needs fixing", async () => {
  const response = await post({ token: "t" });
  assert.equal(response.status, 422);
  assert.deepEqual(Object.keys((await response.json()).fields), ["name", "email", "message"]);
});

test("refuses unsafe or incomplete email addresses", async () => {
  for (const email of ["ada", "ada@example", "a@b.com,c@d.com", "a@b.com\nBcc: c@d.com", "<a@b.com>"]) {
    assert.equal((await post({ ...good, email })).status, 422, email);
  }
});

test("keeps line breaks in a name out of the subject", async () => {
  await post({ ...good, name: "Ada\r\nBcc: c@d.com" });
  assert.equal(sent[0].subject, "example.com: message from Ada Bcc: c@d.com");
});

test("refuses messages that fail or skip the spam check", async () => {
  assert.equal((await post({ ...good, token: "" })).status, 403);
  human = false;
  assert.equal((await post(good)).status, 403);
  assert.equal(saved.length + sent.length, 0);
});

test("refuses when the spam check can't be reached", async () => {
  globalThis.fetch = async () => { throw new Error("down"); };
  assert.equal((await post(good)).status, 403);
});

test("quietly drops messages from bots that fill the hidden field", async () => {
  assert.equal((await post({ ...good, website: "x" })).status, 200);
  assert.equal(saved.length + sent.length, 0);
});

test("refuses too many, too large, and non-JSON requests", async () => {
  assert.equal((await post("x".repeat(40000))).status, 413);
  assert.equal((await post("{")).status, 400);
  assert.equal((await post("null")).status, 400);
  assert.equal((await post(good, { "Content-Type": "text/plain" })).status, 415);
  env.CONTACT_LIMIT.limit = async () => ({ success: false });
  assert.equal((await post(good)).status, 429);
});

test("succeeds if either the database or the email works, and fails if neither does", async () => {
  const broken = async () => { throw new Error("down"); };
  env.EMAIL.send = broken;
  assert.equal((await post(good)).status, 200);
  assert.equal(saved.length, 1);
  env.DB.prepare = () => { throw new Error("down"); };
  assert.equal((await post(good)).status, 503);
});

test("is off until every setting is in place", async () => {
  delete env.CONTACT_TO;
  assert.equal((await post(good)).status, 503);
});
