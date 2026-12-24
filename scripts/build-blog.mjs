// Builds the KavPop! blog: content/blog/*.md -> public/blog/<slug>.html, the
// blog index (public/blog/index.html) and public/sitemap.xml, and the home page in
// each language (scripts/build-home.mjs).
//   node scripts/build-blog.mjs            published posts only
//   node scripts/build-blog.mjs --drafts   also posts marked "draft: true" (preview only, don't deploy)
// Post format (see content/blog/README.md): a front-matter block, then Markdown.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildHome, homeAlternates } from './build-home.mjs';
import { HOME_PAGES } from '../content/home/pages.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SITE = 'https://kavpop.com';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function parsePost(text, file = 'post') {
  const m = text.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: missing the --- front matter --- block`);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/); if (!kv) continue;
    meta[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, '');
  }
  for (const key of ['title', 'description', 'slug', 'lang', 'date']) if (!meta[key]) throw new Error(`${file}: "${key}" is missing`);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(meta.slug)) throw new Error(`${file}: slug must be lowercase English letters, digits and dashes`);
  if (!['he', 'en', 'yi', 'fr'].includes(meta.lang)) throw new Error(`${file}: lang must be he, en, yi or fr`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(meta.date)) throw new Error(`${file}: date must look like 2026-12-14`);
  return { ...meta, draft: meta.draft === 'true', body: m[2] };
}

// A small, safe Markdown subset: # ## ### headings, paragraphs, - and 1. lists,
// > quotes, **bold**, *italic*, [links](https://...). Raw HTML is shown as text.
function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g, (_, t, u) => `<a href="${u}"${u.startsWith('/') || u.startsWith(SITE) ? '' : ' rel="noopener" target="_blank"'}>${t}</a>`);
}
export function markdown(md) {
  const out = []; let list = null, para = [];
  const flush = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    let m;
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { flush(); const n = Math.min(4, m[1].length + 1); out.push(`<h${n}>${inline(m[2])}</h${n}>`); continue; }
    if ((m = line.match(/^>\s?(.*)$/))) { flush(); out.push(`<blockquote>${inline(m[1])}</blockquote>`); continue; }
    if ((m = line.match(/^(?:[-*]|(\d+)\.)\s+(.*)$/))) {
      const kind = m[1] ? 'ol' : 'ul';
      if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
      if (list !== kind) { if (list) out.push(`</${list}>`); out.push(`<${kind}>`); list = kind; }
      out.push(`<li>${inline(m[2])}</li>`); continue;
    }
    if (list) { out.push(`</${list}>`); list = null; }
    para.push(line);
  }
  flush();
  return out.join('\n');
}

const DIR = { he: 'rtl', yi: 'rtl', en: 'ltr', fr: 'ltr' };
const LANG_NAMES = { he: 'עברית', yi: 'יידיש', en: 'English', fr: 'Français' };
const UI = {
  he: { blog: 'הבלוג', home: 'דף הבית', prices: 'מחירים', play: 'לפתוח משחק בחינם', more: 'עוד בבלוג', read: 'לקריאה' },
  yi: { blog: 'בלאג', home: 'היים', prices: 'פרייזן', play: 'עפנט א שפיל אומזיסט', more: 'נאך אינעם בלאג', read: 'לייענט' },
  en: { blog: 'Blog', home: 'Home', prices: 'Prices', play: 'Start a free game', more: 'More from the blog', read: 'Read' },
  fr: { blog: 'Blog', home: 'Accueil', prices: 'Tarifs', play: 'Lancer une partie gratuite', more: 'Plus sur le blog', read: 'Lire' },
};
const fmtDate = (d, lang) => new Date(`${d}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : lang === 'fr' ? 'fr-FR' : 'he-IL', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

function head({ lang, title, description, url, alternates = [], ld }) {
  return `<!doctype html>
<html lang="${lang}" dir="${DIR[lang]}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#1b0e4d">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
${alternates.map(a => `  <link rel="alternate" hreflang="${a.lang}" href="${a.url}">`).join('\n')}
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="KavPop!">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}/og.png">
  <meta name="twitter:card" content="summary_large_image">
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
  <script src="/theme.js"></script>
  <script src="/stats.js" defer></script>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/icon-192.png">
  <link rel="stylesheet" href="/brand.css">
  <link rel="stylesheet" href="/site.css">
  <link rel="stylesheet" href="/blog.css">
</head>`;
}
// A post leads to the home page in its own language; the blog's list, in all of them, to the visitor's (/).
const homePath = lang => HOME_PAGES[lang]?.path ?? '/';
function header(lang, home = homePath(lang)) {
  const t = UI[lang];
  return `<header class="top"><a class="brand kp-brand" href="${home}" aria-label="KavPop!"><img class="kp-icon" src="/favicon.svg" alt=""><span class="kp-logo kp-small"><span class="kp-he" lang="he">קו <b>פופ<i>!</i></b></span><span class="kp-en" lang="en"><bdi>Kav<b>Pop<i>!</i></b></bdi></span></span></a><nav><a href="/blog/">${t.blog}</a><a href="/plans">${t.prices}</a><a href="${home}">${t.home}</a></nav></header>`;
}
const cta = lang => `<p class="blog-cta"><a class="btn" href="${homePath(lang)}" data-track="start_game" data-track-label="blog">${UI[lang].play}</a></p>`;

export function build({ drafts = false } = {}) {
  const dir = join(ROOT, 'content/blog');
  const posts = readdirSync(dir).filter(f => f.endsWith('.md') && f !== 'README.md')
    .map(f => parsePost(readFileSync(join(dir, f), 'utf8'), f))
    .filter(p => drafts || !p.draft)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  const seen = new Set(); for (const p of posts) { if (seen.has(p.slug)) throw new Error(`Two posts use the slug ${p.slug}`); seen.add(p.slug); }
  const url = p => `${SITE}/blog/${p.slug}`;
  const twins = p => p.pair ? posts.filter(o => o.pair === p.pair) : [p];
  const out = join(ROOT, 'public/blog'); rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
  for (const p of posts) {
    const alts = twins(p).map(o => ({ lang: o.lang, url: url(o) }));
    const others = twins(p).filter(o => o !== p);
    const more = posts.filter(o => o.lang === p.lang && o !== p).slice(0, 3);
    const ld = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, description: p.description, inLanguage: p.lang, datePublished: p.date, dateModified: p.updated || p.date, url: url(p), image: `${SITE}/og.png`, author: { '@type': 'Organization', name: 'KavPop!', url: `${SITE}/` }, publisher: { '@type': 'Organization', name: 'KavPop!', logo: { '@type': 'ImageObject', url: `${SITE}/icon-192.png` } }, ...(p.keywords ? { keywords: p.keywords } : {}) };
    writeFileSync(join(out, `${p.slug}.html`), `${head({ lang: p.lang, title: `${p.title} · KavPop!`, description: p.description, url: url(p), alternates: alts.length > 1 ? alts : [], ld })}
<body>
${header(p.lang)}
<main class="blog">
  <article class="card blog-post">
    <p class="blog-meta"><a href="/blog/">${UI[p.lang].blog}</a> · <time datetime="${p.date}">${fmtDate(p.date, p.lang)}</time>${others.map(o => ` · <a href="/blog/${o.slug}" hreflang="${o.lang}" lang="${o.lang}">${LANG_NAMES[o.lang]}</a>`).join('')}</p>
    <h1>${esc(p.title)}</h1>
${markdown(p.body)}
${cta(p.lang)}
  </article>
${more.length ? `  <nav class="card blog-more"><h2>${UI[p.lang].more}</h2><ul>${more.map(o => `<li><a href="/blog/${o.slug}">${esc(o.title)}</a></li>`).join('')}</ul></nav>` : ''}
</main>
<footer class="site-foot"><a href="/terms">תנאי שימוש · Terms</a><a href="/privacy">פרטיות · Privacy</a><a href="mailto:support@kavpop.com" dir="ltr">support@kavpop.com</a><span dir="ltr">© ${new Date().getFullYear()} Kav LLC</span><a href="https://callkav.com"><span lang="he">גם שלנו</span> · <bdi dir="ltr" lang="en">Also by us: CallKav</bdi></a></footer>
</body>
</html>
`);
  }
  const card = p => `<li class="card blog-card" lang="${p.lang}" dir="${DIR[p.lang]}"><a href="/blog/${p.slug}"><h2>${esc(p.title)}</h2><p>${esc(p.description)}</p><span class="blog-meta"><time datetime="${p.date}">${fmtDate(p.date, p.lang)}</time> · ${UI[p.lang].read} ${DIR[p.lang] === 'rtl' ? '←' : '→'}</span></a></li>`;
  const group = (lang, title) => { const list = posts.filter(p => p.lang === lang); return list.length ? `<section><h2 class="blog-lang" lang="${lang}">${title}</h2><ul class="blog-list">${list.map(card).join('')}</ul></section>` : ''; };
  writeFileSync(join(out, 'index.html'), `${head({ lang: 'he', title: 'הבלוג של קו פופ! · KavPop! Blog', description: 'רעיונות, מדריכים וטיפים לחידונים באירועים, בכיתה ובמשפחה. Ideas and guides for party quizzes at events, in class and at home.', url: `${SITE}/blog/`, ld: { '@context': 'https://schema.org', '@type': 'Blog', name: 'KavPop! Blog', url: `${SITE}/blog/`, inLanguage: ['he', 'en'] } })}
<body>
${header('he', '/')}
<main class="blog">
  <h1 class="blog-title"><span lang="he">הבלוג</span> <span class="en" lang="en">Blog</span></h1>
  ${group('he', 'עברית')}${group('yi', 'יידיש')}${group('en', 'English')}${group('fr', 'Français')}
  ${posts.length ? '' : '<p class="card">בקרוב · Coming soon</p>'}
</main>
<footer class="site-foot"><a href="/terms">תנאי שימוש · Terms</a><a href="/privacy">פרטיות · Privacy</a><a href="mailto:support@kavpop.com" dir="ltr">support@kavpop.com</a><span dir="ltr">© ${new Date().getFullYear()} Kav LLC</span><a href="https://callkav.com"><span lang="he">גם שלנו</span> · <bdi dir="ltr" lang="en">Also by us: CallKav</bdi></a></footer>
</body>
</html>
`);
  // Sitemap: public pages plus every post, with language alternates.
  const today = new Date().toISOString().slice(0, 10);
  const entry = (loc, lastmod, alts = []) => `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod>${alts.map(a => `<xhtml:link rel="alternate" hreflang="${a.lang}" href="${a.url}"/>`).join('')}</url>`;
  const lastPost = posts[0]?.date || today;
  writeFileSync(join(ROOT, 'public/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[...homeAlternates().filter(a => a.lang !== 'x-default').map(a => entry(a.url, today, homeAlternates())), entry(`${SITE}/plans`, today), entry(`${SITE}/terms`, today), entry(`${SITE}/privacy`, today), ...(posts.length ? [entry(`${SITE}/blog/`, lastPost)] : []),
  ...posts.map(p => { const alts = twins(p).map(o => ({ lang: o.lang, url: url(o) })); return entry(url(p), p.updated || p.date, alts.length > 1 ? alts : []); })].join('\n')}
</urlset>
`);
  return posts;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  buildHome();
  const posts = build({ drafts: process.argv.includes('--drafts') });
  console.log(`Built ${posts.length} post(s)${process.argv.includes('--drafts') ? ' (drafts included: preview only, do not deploy)' : ''}.`);
}
