// Builds the home page in each language from content/home/pages.mjs:
// public/home.html (Hebrew, served at /), public/home-en.html (/en),
// public/home-yi.html (/yi), public/home-fr.html (/fr).
//   node scripts/build-home.mjs      (build-blog.mjs runs this too)
// The game part of the page is drawn by home.js; this writes what search engines
// read: <html lang>, title, description, hreflang links, structured data and the
// about + FAQ section in the page's language.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME_PAGES, X_DEFAULT } from '../content/home/pages.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SITE = 'https://kavpop.com';
export const LANGS = Object.keys(HOME_PAGES);
export const homeUrl = lang => `${SITE}${HOME_PAGES[lang].path}`;
export const homeFile = lang => lang === 'he' ? 'home.html' : `home-${lang}.html`;
// hreflang links for every language version plus x-default (for the sitemap too).
export const homeAlternates = () => [...LANGS.map(lang => ({ lang, url: homeUrl(lang) })), { lang: 'x-default', url: homeUrl(X_DEFAULT) }];

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const json = v => JSON.stringify(v).replace(/</g, '\\u003c');
// Mixed Hebrew + English titles: an invisible direction mark after each name keeps
// its "!" on the right side in any reader (Google's results, a browser tab, a share
// card). RLM after the Hebrew name, LRM after the English one.
export const fixBidi = text => text.replace(/קו פופ!(?!‏)/g, 'קו פופ!‏').replace(/KavPop!(?!‎)/g, 'KavPop!‎');
const hasHebrew = text => /[֐-׿]/.test(text);
const meta = text => hasHebrew(text) ? fixBidi(text) : text;

function structuredData(lang) {
  const p = HOME_PAGES[lang], url = homeUrl(lang);
  const graph = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': `${SITE}/#org`, name: 'KavPop!', legalName: 'Kav LLC', email: 'support@kavpop.com', alternateName: ['קו פופ!', 'KavPop'], url: `${SITE}/`, logo: `${SITE}/icon-192.png` },
    { '@type': 'WebSite', '@id': `${SITE}/#site`, name: 'KavPop!', alternateName: 'קו פופ!', url: `${SITE}/`, inLanguage: LANGS, publisher: { '@id': `${SITE}/#org` } },
    { '@type': 'WebApplication', name: 'KavPop!', alternateName: 'קו פופ!', url, inLanguage: lang, applicationCategory: 'GameApplication', operatingSystem: 'Any (web browser) or any phone by call', description: p.description,
      featureList: ['Join by smartphone with a 6-digit game code', 'Join by a regular phone call, no smartphone needed', 'Up to 200 players per game', '200 animal characters', 'Hebrew, English, Yiddish and French', 'Picture questions', 'Free games for up to 200 players'],
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'ILS', description: 'Free for up to 200 web players' }, publisher: { '@id': `${SITE}/#org` } },
  ] };
  const faq = { '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang, url, mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  return [graph, faq];
}

// The about + FAQ section. The Hebrew page keeps an English line under each Hebrew
// one (as the site always showed); the other pages are in their language only.
function aboutSection(lang) {
  const p = HOME_PAGES[lang], en = lang === 'he' ? HOME_PAGES.en : null;
  const second = (key, i, j) => { if (!en) return ''; const v = i === undefined ? en[key] : j === undefined ? en[key][i] : en[key][i][j]; return v; };
  const enSpan = text => text ? `<span class="en" lang="en" dir="ltr">${esc(text)}</span>` : '';
  const langs = LANGS.map(l => l === lang ? `<b lang="${l}">${esc(HOME_PAGES[l].name)}</b>` : `<a href="${HOME_PAGES[l].path}" hreflang="${l}" lang="${l}">${esc(HOME_PAGES[l].name)}</a>`).join('');
  return `  <section id="about" class="kp-about" aria-labelledby="about-title">
    <nav class="kp-langs" aria-label="Language · שפה">${langs}</nav>
    <div class="card">
      <h1 id="about-title"><span lang="${lang}">${esc(p.aboutTitle)}</span>${enSpan(second('aboutTitle'))}</h1>
      <p lang="${lang}">${esc(p.about)}</p>
${en ? `      <p class="en" lang="en" dir="ltr">${esc(en.about)}</p>\n` : ''}      <ol class="kp-steps">
${p.steps.map(([title, text], i) => `        <li><b lang="${lang}">${esc(title)}</b>${enSpan(second('steps', i, 0))}<span lang="${lang}">${esc(text)}</span></li>`).join('\n')}
      </ol>
    </div>
    <div class="card">
      <h2><span lang="${lang}">${esc(p.faqTitle)}</span>${enSpan(second('faqTitle'))}</h2>
${p.faq.map(([q, a], i) => `      <details class="kp-faq"><summary><span lang="${lang}">${esc(q)}</span>${enSpan(second('faq', i, 0))}</summary><p lang="${lang}">${esc(a)}</p>${en ? `<p class="en" lang="en" dir="ltr">${esc(en.faq[i][1])}</p>` : ''}</details>`).join('\n')}
      <p class="kp-more"><a href="${p.guide[1]}"><span lang="${lang}">${esc(p.guide[0])}</span>${enSpan(second('guide', 0))}</a> · <a href="/blog/"><span lang="${lang}">${esc(p.blog)}</span>${enSpan(second('blog'))}</a> · <a href="/plans"><span lang="${lang}">${esc(p.prices)}</span>${enSpan(second('prices'))}</a></p>
    </div>
  </section>`;
}

export function homePage(lang) {
  const p = HOME_PAGES[lang], url = homeUrl(lang);
  const title = meta(p.title), description = meta(p.description);
  const locales = LANGS.map(l => HOME_PAGES[l].ogLocale).filter(Boolean);
  return `<!doctype html>
<html lang="${lang}" dir="${p.dir}" data-home-lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#1b0e4d">
  <meta name="referrer" content="no-referrer">
  <script src="/lang.js"></script>
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${url}">
${homeAlternates().map(a => `  <link rel="alternate" hreflang="${a.lang}" href="${a.url}">`).join('\n')}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="KavPop!">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
${p.ogLocale ? `  <meta property="og:locale" content="${p.ogLocale}">\n${locales.filter(l => l !== p.ogLocale).map(l => `  <meta property="og:locale:alternate" content="${l}">`).join('\n')}\n` : ''}  <meta name="twitter:card" content="summary_large_image">
${structuredData(lang).map(d => `  <script type="application/ld+json">${json(d)}</script>`).join('\n')}
  <script src="/theme.js"></script>
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/icon-192.png">
  <link rel="stylesheet" href="/brand.css">
  <script src="/kp-select.js" defer></script>
  <link rel="stylesheet" href="/site.css">
  <script src="/stats.js" defer></script>
  <script src="/site.js" defer></script>
  <script src="/home.js" defer></script>
</head>
<body>
  <div id="page"></div>
${aboutSection(lang)}
  <noscript><p>${esc(p.noscript)}</p></noscript>
</body>
</html>
`;
}

export function buildHome() {
  for (const lang of LANGS) writeFileSync(join(ROOT, 'public', homeFile(lang)), homePage(lang));
  return LANGS;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(`Built the home page in ${buildHome().join(', ')}.`);
