// Compare every translated namespace file with its English source.
// Reports: missing / extra keys, different array lengths, placeholders ({name}) that differ, values left in English.
// usage: node scripts/check-i18n.mjs [lang ...]      (no argument = every language folder except en)
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'i18n');
const langs = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'en').map((d) => d.name);
const namespaces = readdirSync(join(root, 'en')).filter((f) => f.endsWith('.json'));

const placeholders = (s) => (s.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(' ');
const tags = (s) => (s.match(/<\/?[a-z][^>]*>/gi) ?? []).map((t) => t.replace(/\s.*?(?=\/?>)/, '')).sort().join(' ');
// Inline markers used by the content pages: [text](key) links and **bold**.
const linkKeys = (s) => [...s.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]).sort().join(' ');
const boldCount = (s) => (s.match(/\*\*/g) ?? []).length;

function walk(en, tr, path, out) {
  if (Array.isArray(en)) {
    if (!Array.isArray(tr)) return out.push(`${path}: expected an array`);
    if (en.length !== tr.length) out.push(`${path}: array length ${tr.length}, English has ${en.length}`);
    en.forEach((v, i) => i < tr.length && walk(v, tr[i], `${path}[${i}]`, out));
  } else if (en && typeof en === 'object') {
    if (!tr || typeof tr !== 'object' || Array.isArray(tr)) return out.push(`${path}: expected an object`);
    for (const k of Object.keys(en)) {
      if (!(k in tr)) out.push(`${path}.${k}: missing`);
      else walk(en[k], tr[k], `${path}.${k}`, out);
    }
    for (const k of Object.keys(tr)) if (!(k in en)) out.push(`${path}.${k}: not in English`);
  } else if (typeof en === 'string') {
    if (typeof tr !== 'string') return out.push(`${path}: expected a string`);
    if (placeholders(en) !== placeholders(tr)) out.push(`${path}: placeholders differ (${placeholders(en)} | ${placeholders(tr)})`);
    if (tags(en) !== tags(tr)) out.push(`${path}: markup differs`);
    if (linkKeys(en) !== linkKeys(tr)) out.push(`${path}: link keys differ (${linkKeys(en)} | ${linkKeys(tr)})`);
    if (boldCount(en) !== boldCount(tr)) out.push(`${path}: number of ** markers differs`);
    if (en.trim() && !tr.trim()) out.push(`${path}: empty`);
  } else if (typeof en !== typeof tr) {
    out.push(`${path}: type differs`);
  }
}

let failed = false;
for (const lang of langs) {
  for (const file of namespaces) {
    const target = join(root, lang, file);
    if (!existsSync(target)) { console.log(`${lang}/${file}: file missing`); failed = true; continue; }
    let en, tr;
    try { en = JSON.parse(readFileSync(join(root, 'en', file), 'utf8')); tr = JSON.parse(readFileSync(target, 'utf8')); }
    catch (e) { console.log(`${lang}/${file}: ${e.message}`); failed = true; continue; }
    const out = [];
    walk(en, tr, file.replace('.json', ''), out);
    if (out.length) { failed = true; console.log(`${lang}/${file}: ${out.length} problem(s)\n  ` + out.slice(0, 40).join('\n  ')); }
  }
  console.log(`${lang}: checked ${namespaces.length} file(s)`);
}
process.exit(failed ? 1 : 0);
