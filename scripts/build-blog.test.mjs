import test from 'node:test';
import assert from 'node:assert/strict';
import { markdown, parsePost } from './build-blog.mjs';

test('blog markdown is a safe subset', () => {
  const html = markdown('## Hi <b>\n\nText with **bold**, *it* and [a link](/plans).\n\n- one\n- two\n\n1. first\n> quote');
  assert.match(html, /<h3>Hi &lt;b&gt;<\/h3>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>it<\/em>/);
  assert.match(html, /<a href="\/plans">a link<\/a>/);
  assert.match(html, /<ul>\n<li>one<\/li>\n<li>two<\/li>\n<\/ul>/);
  assert.match(html, /<ol>\n<li>first<\/li>\n<\/ol>/);
  assert.doesNotMatch(markdown('[x](javascript:alert(1))'), /href/);
});

test('blog front matter is checked', () => {
  const post = parsePost('---\ntitle: T\ndescription: D\nslug: a-b\nlang: he\ndate: 2026-12-14\ndraft: true\n---\nBody');
  assert.equal(post.draft, true);
  assert.throws(() => parsePost('---\ntitle: T\ndescription: D\nslug: Bad Slug\nlang: he\ndate: 2026-12-14\n---\n'), /slug/);
  assert.throws(() => parsePost('no front matter'), /front matter/);
});
