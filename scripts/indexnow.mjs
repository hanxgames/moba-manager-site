/**
 * Tell IndexNow (Bing, Yandex, Seznam, Naver and others) which pages exist or changed.
 *
 *   node scripts/indexnow.mjs            every URL in the live sitemap
 *   node scripts/indexnow.mjs /news/ /tr/news/     only these paths
 *
 * Run it after a deploy has finished: the search engines fetch the pages right away. The key is public by design;
 * it is the name and the content of public/<key>.txt, which proves the request comes from the site's owner.
 */
const SITE = 'https://mobamanager.tr';
const KEY = '849170c2a866895d7eb867e1c9db8603';
const ENDPOINT = 'https://api.indexnow.org/indexnow';

const paths = process.argv.slice(2);
let urls;
if (paths.length) {
  urls = paths.map((p) => new URL(p, SITE).href);
} else {
  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}
if (!urls.length) {
  console.error('No URLs to send.');
  process.exit(1);
}

const keyFile = await fetch(`${SITE}/${KEY}.txt`);
if (!keyFile.ok || (await keyFile.text()).trim() !== KEY) {
  console.error(`Key file ${SITE}/${KEY}.txt is missing or wrong; deploy first.`);
  process.exit(1);
}

const res = await fetch(ENDPOINT, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls }),
});
console.log(`IndexNow: ${urls.length} URLs sent, HTTP ${res.status} ${res.statusText}`);
// 200 = accepted, 202 = accepted, key check pending. Anything else is an error (403 key, 422 URL/host, 429 too many).
// The very first call for a new key can answer 403 although the key file is right; run the script once more.
process.exit(res.status === 200 || res.status === 202 ? 0 : 1);
