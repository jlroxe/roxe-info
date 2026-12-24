# roxe.info

Personal website for Jay Roxe. Also the template for later sites.

## Stack
- Plain HTML and CSS in `public/`. No framework or build step until a feature needs one.
- Hosted on Cloudflare Workers static assets. Config is `wrangler.jsonc`.
- Pushing to `main` deploys. Do new work on a branch and check it before merging.

## Rules
- This is a public site. No family details, home address or phone number.
- No employer confidential information, code or data.
- Verify or flag proper nouns and facts before publishing them.
- Writing is tight and story-first. No filler. Go easy on em-dashes.
- Secrets never go in the repo. Use Cloudflare secrets.
- Ask before changing DNS or adding a paid service.

## Later: contact form
Worker endpoint, D1 for storage, Turnstile checked on the server, email alert to a verified address.
