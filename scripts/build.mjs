// Builds the deployable site in src/ from the sources in site/.
//   site/pages/      page bodies (Spanish text, with data-i18n keys)
//   site/partials/   header, mobile menu and footer shared by every page
//   site/config.json settings, such as the Formspree form ID for the contact form
//   site/i18n/       translations: common.json (menu, footer), pages/*.json, meta.json (titles, descriptions)
// Output: Spanish at /, English at /en/, Portuguese at /pt/, plus sitemap.xml.
// Run `npm run build` after editing anything in site/, then commit the changes in src/.
// `npm run check` fails if src/ is out of date with site/.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import * as cheerio from 'cheerio';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SITE = path.join(ROOT, 'site');
const SITE_URL = 'https://www.geminoadvisory.com';
const OG_IMAGE = SITE_URL + '/assets/img/og-image.png';
const LANGS = {
  es: { prefix: '',    html: 'es',    hreflang: 'es',    og: 'es_GT' },
  en: { prefix: '/en', html: 'en',    hreflang: 'en',    og: 'en_US' },
  pt: { prefix: '/pt', html: 'pt-BR', hreflang: 'pt-BR', og: 'pt_BR' },
};
const SUFFIX = ' — Gemino Advisory';

const check = process.argv.includes('--check');
const OUT = check ? fs.mkdtempSync(path.join(os.tmpdir(), 'gemino-build-')) : path.join(ROOT, 'src');

const readJSON = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const walk = d => fs.readdirSync(d, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

const common = readJSON(path.join(SITE, 'i18n/common.json'));
const meta = readJSON(path.join(SITE, 'i18n/meta.json'));
const config = readJSON(path.join(SITE, 'config.json'));
const partials = Object.fromEntries(
  fs.readdirSync(path.join(SITE, 'partials')).map(f => [f.replace(/\.html$/, ''), fs.readFileSync(path.join(SITE, 'partials', f), 'utf8').trimEnd()])
);
partials.scripts = '<script src="/assets/js/nav.js" defer></script>';
// The contact form appears only once a Formspree form ID is set in site/config.json.
const formId = (config.formspreeId || '').trim();
if (formId && !/^[A-Za-z0-9]+$/.test(formId)) throw new Error('site/config.json: formspreeId should be letters and digits only');
partials['contact-form'] = formId ? partials['contact-form'].replace('{{formspreeId}}', formId) : '';

const pages = walk(path.join(SITE, 'pages')).filter(f => f.endsWith('.html')).sort().map(file => {
  const rel = path.relative(path.join(SITE, 'pages'), file).split(path.sep).join('/');
  const is404 = rel === '404.html';
  const slug = rel === 'index.html' ? 'home' : is404 ? '404' : path.posix.dirname(rel).replace(/\//g, '__');
  const urlPath = is404 ? null : '/' + rel.replace(/index\.html$/, '');
  return { file, rel, slug, urlPath, is404 };
});

const localHref = h => h.startsWith('/') && !h.startsWith('//') && !/^\/(assets|insights)\//.test(h) && !/\.[a-z0-9]{2,4}$/i.test(h.split(/[?#]/)[0]);

const written = [];
for (const page of pages) {
  const src = fs.readFileSync(page.file, 'utf8').replace(/([ \t]*)<!-- include:([\w-]+) -->(\n?)/g, (m, indent, name, nl) => {
    if (!(name in partials)) throw new Error(`${page.rel}: unknown include ${name}`);
    return partials[name] ? indent + partials[name] + nl : '';
  });
  const pageDict = readJSON(path.join(SITE, 'i18n/pages', page.slug + '.json'));
  const isHome = page.slug === 'home';

  for (const [lang, L] of Object.entries(LANGS)) {
    const dict = { ...common[lang], ...(pageDict[lang] || {}) };
    const $ = cheerio.load(src.replace(/\{\{lang\}\}/g, lang));
    const missing = [];

    $('[data-i18n]').each((_, el) => {
      const key = $(el).attr('data-i18n');
      if (!(key in dict)) { missing.push(key); return; }
      const attr = $(el).attr('data-i18n-attr');
      if (attr) $(el).attr(attr, dict[key]); else $(el).text(dict[key]);
    });
    $('[data-i18n-html]').each((_, el) => {
      const key = $(el).attr('data-i18n-html');
      if (key in dict) $(el).html(dict[key]); else missing.push(key);
    });
    if (missing.length && lang !== 'es') throw new Error(`${page.rel} [${lang}] missing keys: ${missing.join(', ')}`);

    // Internal links point to the same language.
    $('a[href]').each((_, el) => {
      let h = $(el).attr('href');
      if (!localHref(h)) return;
      if (isHome && (h === '/' || h.startsWith('/#'))) { $(el).attr('href', h === '/' ? '#inicio' : h.slice(1)); return; }
      $(el).attr('href', L.prefix + h);
    });

    // Language switcher: real links to the same page in each language.
    $('button[data-lang-btn]').each((_, el) => {
      const target = $(el).attr('data-lang-btn');
      const T = LANGS[target];
      const href = T.prefix + (page.urlPath || '/');
      const a = $('<a></a>').attr('class', target === lang ? 'lang-btn active' : 'lang-btn')
        .attr('href', href).attr('hreflang', T.hreflang).attr('lang', T.hreflang).text($(el).text());
      if (target === lang) a.attr('aria-current', 'true');
      $(el).replaceWith(a);
    });

    // <head>
    const m = (meta[page.slug] || {})[lang] || {};
    $('html').attr('lang', L.html).removeAttr('id');
    if (m.title) $('title').text(isHome ? m.title : m.title + SUFFIX);
    const setMeta = (sel, attrs) => { let e = $(sel); if (!e.length) { e = $('<meta>'); $('head').append('\n', e); } e.attr(attrs); };
    if (m.description) {
      setMeta('meta[name="description"]', { name: 'description', content: m.description });
      setMeta('meta[property="og:description"]', { property: 'og:description', content: m.description });
    }
    if (m.title) setMeta('meta[property="og:title"]', { property: 'og:title', content: m.og || (isHome ? m.title : m.title + SUFFIX) });
    $('link[rel="alternate"][hreflang]').remove();
    if (!page.is404) {
      const url = SITE_URL + L.prefix + page.urlPath;
      setMeta('meta[property="og:locale"]', { property: 'og:locale', content: L.og });
      setMeta('meta[property="og:url"]', { property: 'og:url', content: url });
      setMeta('meta[property="og:image"]', { property: 'og:image', content: OG_IMAGE });
      setMeta('meta[property="og:image:width"]', { property: 'og:image:width', content: '1200' });
      setMeta('meta[property="og:image:height"]', { property: 'og:image:height', content: '630' });
      setMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary_large_image' });
      $('link[rel="canonical"]').attr('href', url);
      const alts = Object.values(LANGS).map(T => `<link rel="alternate" hreflang="${T.hreflang}" href="${SITE_URL + T.prefix + page.urlPath}">`);
      alts.push(`<link rel="alternate" hreflang="x-default" href="${SITE_URL + page.urlPath}">`);
      $('link[rel="canonical"]').after('\n' + alts.join('\n'));
    }

    // Translation keys are only needed in the sources.
    $('[data-i18n],[data-i18n-attr],[data-i18n-html]').removeAttr('data-i18n data-i18n-attr data-i18n-html');

    const out = path.join(OUT, L.prefix, page.rel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, $.html().replace(/\n{3,}/g, '\n\n'));
    written.push(path.relative(OUT, out));
  }
}

// sitemap.xml
const urls = pages.filter(p => !p.is404).map(p => Object.values(LANGS).map(L => {
  const alts = Object.values(LANGS).map(T => `    <xhtml:link rel="alternate" hreflang="${T.hreflang}" href="${SITE_URL + T.prefix + p.urlPath}"/>`).join('\n');
  return `  <url>\n    <loc>${SITE_URL + L.prefix + p.urlPath}</loc>\n${alts}\n  </url>`;
}).join('\n')).join('\n');
fs.writeFileSync(path.join(OUT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`);
written.push('sitemap.xml');

if (check) {
  const stale = written.filter(f => {
    const live = path.join(ROOT, 'src', f);
    return !fs.existsSync(live) || fs.readFileSync(live, 'utf8') !== fs.readFileSync(path.join(OUT, f), 'utf8');
  });
  fs.rmSync(OUT, { recursive: true, force: true });
  if (stale.length) { console.error('src/ is out of date. Run `npm run build` and commit. Changed:\n  ' + stale.join('\n  ')); process.exit(1); }
  console.log(`src/ is up to date (${written.length} files).`);
} else {
  console.log(`Built ${written.length} files into src/.`);
}
