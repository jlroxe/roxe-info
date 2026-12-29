const form = document.getElementById("contact");
const status = document.getElementById("status");
const button = form.querySelector("button");
const fields = ["name", "email", "message"];

const problems = {
  limit: "Error: that's a lot of messages at once. Wait a minute, then send again.",
  spam: "Error: the spam check didn't go through. Wait for it to finish, then send again.",
  unavailable: "Error: the form isn't working right now. Your message wasn't sent. Please try again later.",
  offline: "Error: your message didn't go through. Check your connection, then send again.",
};

let widget;
let token = "";

function say(text, kind = "") {
  status.textContent = text;
  status.dataset.kind = kind;
}

function showFieldError(name, text) {
  const input = form.elements[name];
  const error = document.getElementById(`${name}-error`);
  error.textContent = text ? `Error: ${text}` : "";
  error.hidden = !text;
  if (text) input.setAttribute("aria-invalid", "true");
  else input.removeAttribute("aria-invalid");
}

function showFieldErrors(errors) {
  for (const name of fields) showFieldError(name, errors[name]);
  const first = fields.find((name) => errors[name]);
  if (first) form.elements[first].focus();
}

function findErrors() {
  const errors = {};
  if (!form.elements.name.value.trim()) errors.name = "add your name.";
  if (!form.elements.email.value.trim()) errors.email = "add your email address.";
  else if (!form.elements.email.validity.valid) {
    errors.email = "enter one full email address, such as name@example.com.";
  }
  if (!form.elements.message.value.trim()) errors.message = "write a message.";
  return errors;
}

function loadSpamCheck(sitekey) {
  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.onload = () => {
    widget = window.turnstile.render("#spam-check", {
      sitekey,
      theme: "auto",
      size: "flexible",
      callback: (value) => { token = value; },
      "expired-callback": () => { token = ""; },
      "error-callback": () => { token = ""; },
    });
  };
  script.onerror = () => say("Error: the spam check couldn't load. Turn off any blocker for this page, then reload.", "error");
  document.head.append(script);
}

function newSpamCheck() {
  token = "";
  if (widget !== undefined) window.turnstile.reset(widget);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (button.disabled) return;
  say("");
  const errors = findErrors();
  showFieldErrors(errors);
  if (Object.keys(errors).length) return;
  if (!token) return say(problems.spam, "error");

  button.disabled = true;
  button.textContent = "Sending…";
  let result = {};
  try {
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...Object.fromEntries(new FormData(form)), token }),
    });
    result = await response.json();
  } catch {
    result = { error: "offline" };
  }
  button.disabled = false;
  button.textContent = "Send message";

  if (result.ok) {
    form.reset();
    form.hidden = true;
    say("Thanks. Your message is on its way to me.", "success");
    status.focus();
    return;
  }
  newSpamCheck();
  if (result.fields) showFieldErrors(result.fields);
  else say(problems[result.error] || problems.unavailable, "error");
});

for (const name of fields) {
  form.elements[name].addEventListener("input", () => showFieldError(name, ""));
}

try {
  const response = await fetch("/api/contact");
  if (!response.ok) throw new Error();
  const { sitekey } = await response.json();
  form.hidden = false;
  loadSpamCheck(sitekey);
} catch {
  say("The contact form isn't available right now. Please try again later.", "error");
}
