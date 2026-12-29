# roxe.info
Preview locally: `npx wrangler dev`
Deploy: push to `main`.
Test the contact form: `node --test`

## Contact form
`/contact` posts to a small Worker (`src/contact.js`), which checks for spam, saves the message in D1 and emails an alert.
The page is `public/contact.html`, with its script in `public/contact.js`.

To reuse it on another site, copy those files plus `src/index.js` and `migrations/`, then set up:

| Setting | Where | What it is |
| --- | --- | --- |
| `DB` | `d1_databases` in `wrangler.jsonc` | The site's own D1 database, with `migrations/` applied |
| `EMAIL` | `send_email` in `wrangler.jsonc` | Lets the Worker send the alert |
| `CONTACT_LIMIT` | `ratelimits` in `wrangler.jsonc` | Slows down repeat sends. Use a new `namespace_id` for each site |
| `SITE_NAME`, `CONTACT_FROM` | `vars` in `wrangler.jsonc` | Name shown in alerts, and the sender at `<account>.workers.dev` |
| `TURNSTILE_SITEKEY` | `vars` in `wrangler.jsonc` | Public key of the site's Turnstile widget |
| `TURNSTILE_SECRET` | Cloudflare secret | Private key of the same widget |
| `CONTACT_TO` | Cloudflare secret | Where alerts go. Must be a verified destination address in Cloudflare |

Until all of these are set, the form refuses messages instead of losing them.
