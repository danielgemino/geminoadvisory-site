# geminoadvisory.com

Static site for Gemino Advisory, deployed on Cloudflare (Workers static assets, `wrangler.jsonc`). Cloudflare deploys `main` automatically and builds a preview for every pull request.

## Where things live

| Folder | What it is |
| --- | --- |
| `site/pages/` | The pages. Edit text and layout here (Spanish, with `data-i18n` keys). |
| `site/partials/` | Menu, mobile menu and footer, shared by every page. |
| `site/i18n/common.json` | Translations for the menu and footer. |
| `site/i18n/pages/*.json` | Translations for each page (es, en, pt). |
| `site/i18n/meta.json` | Page titles and descriptions per language. |
| `src/` | What Cloudflare serves. HTML pages and `sitemap.xml` here are **generated**; images, fonts, CSS, JS, `_headers` and `robots.txt` are edited directly. |
| `assets-source/` | Original files that are not published (for example the QR code). |

## Making a change

1. Edit the files in `site/` (or assets in `src/assets/`).
2. Run `npm install` once, then `npm run build`. This writes Spanish pages at `/`, English at `/en/` and Portuguese at `/pt/`, and refreshes `sitemap.xml`.
3. Commit both `site/` and `src/`.

`npm run check` (also run on every pull request) fails if `src/` was not rebuilt after a change in `site/`.

A new text needs a `data-i18n="some.key"` attribute in the page and that key in all three languages in the page's JSON file; the build stops if a translation is missing.

## Contact form

The form on the home page sends messages through [Formspree](https://formspree.io). It stays hidden until `formspreeId` in `site/config.json` holds the form's ID (the part after `/f/` in the Formspree endpoint). Set it, run `npm run build`, and commit.

## Local preview

`npx wrangler dev` serves `src/` with the same headers and 404 handling as production.
