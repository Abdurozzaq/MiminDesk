#!/usr/bin/env node
/**
 * Rebuild locale files — translates EVERY text node from Indonesian source.
 * Usage: node docs/scripts/rebuild-all-i18n.js [id|en|fr|ja|zh|ru|all]
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const I18N_DIR = path.join(__dirname, '../assets/i18n');
const COMMON = require('./locale-common');
const CACHE = path.join(__dirname, '.translation-cache.json');
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};

const id = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'id.json'), 'utf8'));

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function translateOne(text, from, to, retries = 6) {
  if (!text.trim()) return Promise.resolve(text);
  const key = from + '>' + to + ':' + text;
  if (cache[key]) return Promise.resolve(cache[key]);

  return new Promise(resolve => {
    const attempt = (n) => {
      const q = encodeURIComponent(text.slice(0, 4500));
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${q}`;
      https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
        let body = '';
        res.on('data', c => body += c);
        res.on('end', async () => {
          if (body.trimStart().startsWith('<') || res.statusCode === 429) {
            if (n < retries) { await sleep(1000 * (n + 1)); return attempt(n + 1); }
            console.warn('  rate limit, keeping original for:', text.slice(0, 40));
            return resolve(text);
          }
          try {
            const tr = JSON.parse(body)[0].map(x => x[0]).join('');
            cache[key] = tr;
            fs.writeFileSync(CACHE, JSON.stringify(cache));
            resolve(tr);
          } catch {
            if (n < retries) { await sleep(1000 * (n + 1)); return attempt(n + 1); }
            resolve(text);
          }
        });
      }).on('error', async () => {
        if (n < retries) { await sleep(1000 * (n + 1)); return attempt(n + 1); }
        resolve(text);
      });
    };
    attempt(0);
  });
}

function protectCode(html) {
  const blocks = [];
  let i = 0;
  const out = html.replace(/<(pre|code)[^>]*>[\s\S]*?<\/\1>/gi, m => {
    const t = `\x00C${i++}\x00`;
    blocks.push({ t, m });
    return t;
  });
  return { html: out, blocks };
}

function restoreCode(html, blocks) {
  let o = html;
  blocks.forEach(b => { o = o.split(b.t).join(b.m); });
  return o;
}

function isSkip(text) {
  const t = text.trim();
  if (!t) return true;
  if (t.startsWith('http') || /^[A-Z_]+=/.test(t)) return true;
  if (/^[\/\w.-]+\.(js|json|html|css|ejs|sql|env|md)$/.test(t)) return true;
  // Skip tiny pure-code tokens only (<code> blocks are already protected)
  if (t.length <= 80 && /^[\x00-\x7F]+$/.test(t) && /[{;=]/.test(t) && !/\s[a-z]{4,}/i.test(t)) return true;
  return false;
}

async function translateShellComments(block, from, to) {
  const re = /#[^\n<]+/g;
  const matches = [...block.matchAll(re)];
  if (!matches.length) return block;

  let out = block;
  for (let i = matches.length - 1; i >= 0; i--) {
    const full = matches[i][0];
    const body = full.slice(1).trim();
    if (!body || isSkip(body)) continue;
    const tr = await translateOne(body, from, to);
    await sleep(120);
    out = out.slice(0, matches[i].index) + '# ' + tr + out.slice(matches[i].index + full.length);
  }

  const idSlugs = ['nama-fitur', 'deskripsi-bug'];
  for (const slug of idSlugs) {
    if (!out.includes(slug)) continue;
    const tr = await translateOne(slug.replace(/-/g, ' '), from, to);
    await sleep(120);
    const slugTr = tr.toLowerCase().replace(/\s+/g, '-').replace(/[^\w-]/g, '');
    if (slugTr) out = out.split(slug).join(slugTr);
  }
  return out;
}

async function translateCommentsInHtml(html, from, to) {
  const re = /(<(?:pre|code)[^>]*>)([\s\S]*?)(<\/(?:pre|code)>)/gi;
  const parts = html.split(/(<(?:pre|code)[^>]*>[\s\S]*?<\/(?:pre|code)>)/gi);
  const out = [];
  for (const part of parts) {
    const m = part.match(/^<((?:pre|code)[^>]*)>([\s\S]*?)<\/(?:pre|code)>$/i);
    if (!m) {
      out.push(part);
      continue;
    }
    const inner = await translateShellComments(m[2], from, to);
    out.push('<' + m[1] + '>' + inner + '</' + m[1].split(/\s/)[0] + '>');
  }
  return out.join('');
}

async function translateHtml(html, from, to) {
  const { html: ph, blocks } = protectCode(html);
  // Split on HTML tags AND protected code placeholders
  const parts = ph.split(/(\x00C\d+\x00|<[^>]+>)/g);

  const out = [];
  for (const part of parts) {
    if (!part) continue;
    if (part.startsWith('<') || /^\x00C\d+\x00$/.test(part)) {
      out.push(part);
      continue;
    }
    if (isSkip(part)) {
      out.push(part);
      continue;
    }
    const tr = await translateOne(part, from, to);
    await sleep(120);
    out.push(tr);
  }
  return translateCommentsInHtml(restoreCode(out.join(''), blocks), from, to);
}

async function buildLocale(lang, from, sourcePages) {
  console.log('\n=== ' + lang + ' (from ' + from + ') ===');
  const pages = {};
  const ids = Object.keys(sourcePages);
  for (let i = 0; i < ids.length; i++) {
    const pid = ids[i];
    const src = sourcePages[pid];
    process.stdout.write('  [' + (i + 1) + '/' + ids.length + '] ' + pid + '...');
    const title = from === lang ? src.title : await translateOne(src.title, from, lang);
    await sleep(120);
    const content = from === lang ? src.content : await translateHtml(src.content, from, lang);
    pages[pid] = { title, content };
    console.log(' ok');
  }
  const locale = { nav: COMMON[lang].nav, common: COMMON[lang].common, sidebar: COMMON[lang].sidebar, pages };
  fs.writeFileSync(path.join(I18N_DIR, lang + '.json'), JSON.stringify(locale));
  console.log('  Saved ' + lang + '.json');
  return pages;
}

async function main() {
  const arg = process.argv[2] || 'all';
  const chain = [
    { lang: 'en', from: 'id' },
    { lang: 'fr', from: 'en' },
    { lang: 'ja', from: 'en' },
    { lang: 'zh', from: 'en' },
    { lang: 'ru', from: 'en' }
  ];

  const built = { id: id.pages };

  // Refresh id metadata
  fs.writeFileSync(path.join(I18N_DIR, 'id.json'), JSON.stringify({
    nav: COMMON.id.nav, common: COMMON.id.common, sidebar: COMMON.id.sidebar, pages: id.pages
  }));

  function loadBuiltPages(lang) {
    if (built[lang]) return built[lang];
    const file = path.join(I18N_DIR, lang + '.json');
    if (!fs.existsSync(file)) return null;
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    built[lang] = data.pages;
    return built[lang];
  }

  const todo = arg === 'all' ? chain : chain.filter(c => c.lang === arg);
  for (const { lang, from } of todo) {
    const source = from === 'id' ? id.pages : loadBuiltPages(from);
    if (!source) throw new Error('Need ' + from + ' first — run: node scripts/rebuild-all-i18n.js ' + from);
    built[lang] = await buildLocale(lang, from, source);
  }

  require('./json-to-js-locales');
  console.log('\nRebuild complete.');
}

main().catch(e => { console.error(e); process.exit(1); });
