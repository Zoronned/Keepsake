// Collects the drawings of the emoji that src/data/stickers.ts and src/data/layouts.ts use, from Noto Emoji (Google, Apache 2.0).
// usage: npm i --prefix /tmp/em @iconify-json/noto && node tools/make_emoji.mjs /tmp/em
import { readFileSync, writeFileSync } from 'fs'; const D = `${process.argv[2]}/node_modules/@iconify-json/noto/`; const N = JSON.parse(readFileSync(D + 'icons.json')), C = JSON.parse(readFileSync(D + 'chars.json'));
const src = ['stickers', 'layouts', 'titles'].map(f => readFileSync(`src/data/${f}.ts`, 'utf8')).join('\n') + readFileSync('src/photo-ops.ts', 'utf8'); const all = [...new Set([...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(src)].map(s => s.segment).filter(s => /\p{Extended_Pictographic}/u.test(s)))]; const out = {}, miss = [], tags = {}, attrs = {};
for (const e of all) {
  const cp = [...e].map(c => c.codePointAt(0).toString(16)), ways = [cp, cp.filter(c => c !== 'fe0f'), [...cp, 'fe0f']].map(a => a.join('-')); let n = ways.map(w => C[w]).find(Boolean); if (!n) { miss.push(e + ' ' + ways[1]); continue; } while (N.aliases?.[n]) n = N.aliases[n].parent; const x = N.icons[n]; if (!x) { miss.push(e + ' ' + n); continue; }
  if ((x.width || N.width) !== 128 || (x.height || N.height) !== 128) miss.push(e + ' size'); const b = x.body.replace(/\d+\.\d{3,}/g, m => String(+(+m).toFixed(2))); out[e.replace(/\ufe0f/g, '')] = b; for (const t of b.matchAll(/<([a-zA-Z]+)/g)) tags[t[1]] = (tags[t[1]] || 0) + 1; for (const t of b.matchAll(/ ([a-zA-Z:-]+)="/g)) attrs[t[1]] = (attrs[t[1]] || 0) + 1;
}
writeFileSync('src/data/emoji.json', JSON.stringify(out)); console.log(Object.keys(out).length, 'drawings', JSON.stringify(out).length, 'bytes; missing:', miss.join(', ') || 'none', tags, attrs);
