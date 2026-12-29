import { handleContact } from "./contact.js";

// Cloudflare serves the files in public/ itself. Only /api/* reaches this code.
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/contact") return handleContact(request, env);
    return env.ASSETS.fetch(request);
  },
};
