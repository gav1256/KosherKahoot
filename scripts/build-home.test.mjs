import test from 'node:test';
import assert from 'node:assert/strict';
import { homePage, homeAlternates, fixBidi, LANGS } from './build-home.mjs';
import { HOME_PAGES } from '../content/home/pages.mjs';

test('every home page has its own language, title, canonical address and all hreflang links', () => {
  for (const lang of LANGS) {
    const html = homePage(lang), p = HOME_PAGES[lang];
    assert.match(html, new RegExp(`<html lang="${lang}" dir="${p.dir}"`));
    assert.match(html, new RegExp(`<link rel="canonical" href="https://kavpop.com${p.path}">`));
    for (const a of homeAlternates()) assert.ok(html.includes(`<link rel="alternate" hreflang="${a.lang}" href="${a.url}">`), `${lang}: ${a.lang}`);
    assert.equal(p.faq.length, HOME_PAGES.he.faq.length, `${lang}: same FAQ as Hebrew`);
    assert.equal((html.match(/class="kp-faq"/g) || []).length, p.faq.length);
  }
  assert.ok(homeAlternates().some(a => a.lang === 'x-default'));
});

test('English and French pages are in their language only', () => {
  for (const lang of ['en', 'fr']) {
    const html = homePage(lang);
    assert.ok(html.includes(`<title>${HOME_PAGES[lang].title}</title>`));
    const about = html.slice(html.indexOf('<section'), html.indexOf('</section>'));
    assert.doesNotMatch(about.replace(/<nav[\s\S]*?<\/nav>/, ''), /[֐-׿]/, `${lang} about has no Hebrew letters`);
  }
});

test('mixed Hebrew/English titles get direction marks so the "!" stays in place', () => {
  assert.equal(fixBidi('קו פופ! · KavPop! – x'), 'קו פופ!‏ · KavPop!‎ – x');
  assert.equal(fixBidi(fixBidi('קו פופ! · KavPop!')), fixBidi('קו פופ! · KavPop!'));
  assert.ok(homePage('he').includes('<title>קו פופ!‏ · KavPop!‎'));
  assert.ok(homePage('en').includes('<title>KavPop! – '), 'Latin-only titles stay plain');
});
