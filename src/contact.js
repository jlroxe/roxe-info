// Contact form. Reusable: everything specific to a site comes from its settings (see README).

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const MAX_BODY = 32 * 1024;
const LIMITS = { name: 100, email: 254, message: 5000 };

const reply = (status, body) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });

const isReady = (env) =>
  Boolean(env.DB && env.EMAIL && env.CONTACT_TO && env.CONTACT_FROM && env.TURNSTILE_SECRET);

export async function handleContact(request, env) {
  // The page asks for the public spam-check key before it shows the check.
  if (request.method === "GET") {
    if (!env.TURNSTILE_SITEKEY) return reply(503, { error: "unavailable" });
    return reply(200, { sitekey: env.TURNSTILE_SITEKEY });
  }
  if (request.method !== "POST") return reply(405, { error: "method" });

  // Requiring JSON stops other websites from posting to this form.
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) {
    return reply(415, { error: "type" });
  }

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (env.CONTACT_LIMIT) {
    const { success } = await env.CONTACT_LIMIT.limit({ key: ip });
    if (!success) return reply(429, { error: "limit" });
  }

  if (Number(request.headers.get("Content-Length")) > MAX_BODY) return reply(413, { error: "size" });
  let data;
  try {
    const body = await request.text();
    if (body.length > MAX_BODY) return reply(413, { error: "size" });
    data = JSON.parse(body);
  } catch {
    return reply(400, { error: "json" });
  }
  if (!data || typeof data !== "object") return reply(400, { error: "json" });

  // People never see the "website" field, so only a bot fills it in. Pretend it worked.
  if (data.website) return reply(200, { ok: true });

  const { entry, errors } = check(data);
  if (Object.keys(errors).length) return reply(422, { error: "fields", fields: errors });

  if (!isReady(env)) {
    console.error("Contact form is not set up: a database, email or spam-check setting is missing");
    return reply(503, { error: "unavailable" });
  }
  if (!(await passesSpamCheck(data.token, ip, env))) return reply(403, { error: "spam" });

  // Save first, then email. The visitor sees an error only if both fail.
  const id = crypto.randomUUID();
  const saved = await attempt("save", () =>
    env.DB.prepare("INSERT INTO messages (id, name, email, message) VALUES (?, ?, ?, ?)")
      .bind(id, entry.name, entry.email, entry.message)
      .run(),
  );
  const emailed = await attempt("email", () => sendAlert(entry, env));
  if (saved && emailed) {
    await attempt("mark as emailed", () =>
      env.DB.prepare("UPDATE messages SET emailed = 1 WHERE id = ?").bind(id).run(),
    );
  }
  return saved || emailed ? reply(200, { ok: true }) : reply(503, { error: "unavailable" });
}

export function check(data) {
  const text = (value) => (typeof value === "string" ? value.trim() : "");
  const entry = {
    // One line only, so a name can't add extra lines to the alert's subject.
    name: text(data.name).replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ").trim(),
    email: text(data.email),
    message: text(data.message).replace(/\r\n?/g, "\n"),
  };
  const errors = {};
  if (!entry.name) errors.name = "add your name.";
  else if (entry.name.length > LIMITS.name) errors.name = `use ${LIMITS.name} characters or fewer.`;

  if (!entry.email) errors.email = "add your email address.";
  else if (entry.email.length > LIMITS.email || !/^[^\s@<>(),;:"\\[\]]+@[^\s@<>(),;:"\\[\]]+\.[^\s@<>(),;:"\\[\].]{2,}$/.test(entry.email)) {
    errors.email = "enter one full email address, such as name@example.com.";
  }

  if (!entry.message) errors.message = "write a message.";
  else if (entry.message.length > LIMITS.message) {
    errors.message = `use ${LIMITS.message.toLocaleString("en-US")} characters or fewer.`;
  }
  return { entry, errors };
}

async function passesSpamCheck(token, ip, env) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
    });
    const result = await response.json();
    if (!result.success) console.warn("Spam check refused a message:", result["error-codes"]);
    return result.success === true;
  } catch (error) {
    console.error("Spam check could not be reached:", error.message);
    return false;
  }
}

function sendAlert({ name, email, message }, env) {
  const site = env.SITE_NAME || "your site";
  return env.EMAIL.send({
    from: { email: env.CONTACT_FROM, name: `${site} contact form` },
    to: env.CONTACT_TO,
    replyTo: email,
    subject: `${site}: message from ${name}`,
    text: `From: ${name} <${email}>\n\n${message}\n\n--\nSent with the contact form on ${site}. Reply to this email to answer ${name}.`,
  });
}

// Logs what failed, never what the visitor wrote.
async function attempt(step, run) {
  try {
    await run();
    return true;
  } catch (error) {
    console.error(`Contact form could not ${step}:`, error.code || error.message);
    return false;
  }
}
