# roxe.info

Personal website for Jay Roxe. Also the template for later sites.

## Stack
- Plain HTML and CSS in `public/`. No framework or build step until a feature needs one.
- Hosted on Cloudflare Workers static assets. Config is `wrangler.jsonc`.
- Pushing to `main` deploys. Do new work on a branch and check it before merging.

## Design
- Follow the jlr design system: https://claude.ai/artifact/BVD7wbS84p9DErEc8P9ERr
- Colors, fonts and spacing are variables in `public/tokens.css`. Use them in `styles.css` instead of raw values.
- Fonts are served from `public/fonts/`, both under the SIL Open Font License.

## Rules
- This is a public site. No family details, home address or phone number.
- No employer confidential information, code or data.
- Verify or flag proper nouns and facts before publishing them.
- Writing is tight and story-first. No filler. Go easy on em-dashes.
- Secrets never go in the repo. Use Cloudflare secrets.
- Ask before changing DNS or adding a paid service.

## Contact form
See `README.md`. Settings differ between the live site and branch previews in `wrangler.jsonc`.
Security headers are in `public/_headers`. A new outside script or frame must be allowed there.
