// Tells the IndexNow search engines (Bing, Yandex and others) which pages to read again, so new pages are found
// sooner. Google does not use IndexNow; it reads the sitemap. Run it by hand after a deploy:
//   node scripts/indexnow.mjs          sends every address in public/sitemap.xml
//   node scripts/indexnow.mjs --dry    only prints them
// The key is public by design: the engines check that kavpop.com serves the same key at /<key>.txt.
import { readFileSync } from 'node:fs';
const KEY = 'c928161ea7d1d1bc78c230707b787404';
const HOST = 'kavpop.com';
const xml = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
if (process.argv.includes('--dry')) { console.log(urlList.join('\n')); process.exit(0); }
const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }),
});
console.log(`IndexNow: ${res.status} for ${urlList.length} pages`);
if (!res.ok) process.exit(1);
