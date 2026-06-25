#!/usr/bin/env node
/**
 * Full i18n builder — translates ALL text nodes per page, preserves HTML/code.
 * Usage: node docs/scripts/build-full-i18n.js [lang]
 *   lang optional: en | fr | ja | zh | ru | all (default: all)
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const I18N_DIR = path.join(__dirname, '../assets/i18n');
const SPLIT = '\n\u241E\u241E\u241E\n';
const COMMON = require('./locale-common');

const id = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'id.json'), 'utf8'));

const LANGS = [
  { code: 'en', from: 'id' },
  { code: 'fr', from: 'en' },
  { code: 'ja', from: 'en' },
  { code: 'zh', from: 'en' },
  { code: 'ru', from: 'en' }
];

const CACHE_FILE = path.join(__dirname, '.translation-cache.json');
const cache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) : {};

function saveCache() {
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function isCodeLike(text) {
  const t = text.trim();
  if (!t) return true;
  if (t.startsWith('http') || t.startsWith('/') || t.startsWith('npm ') || t.startsWith('git ')) return true;
  if (/^(GET|POST|PUT|PATCH|DELETE|HEAD)\s/.test(t)) return true;
  if (/^[A-Z_]+=/.test(t)) return true;
  if (/[{}();=>\[\]`$]/.test(t) && /^[\x00-\x7F\s]+$/.test(t) && t.length > 20) return true;
  return false;
}

function translateBatch(texts, from, to) {
  const key = from + '>' + to + '::' + texts.join(SPLIT);
  if (cache[key]) return Promise.resolve(cache[key]);

  const payload = texts.join(SPLIT);
  const q = encodeURIComponent(payload.slice(0, 4800));
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${q}`;

  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => {
        try {
          const data = JSON.parse(body);
          const translated = data[0].map(x => x[0]).join('');
          const parts = translated.split(SPLIT.trim()).map(s => s.trim());
          // Pad if split count mismatch
          while (parts.length < texts.length) parts.push(texts[parts.length] || '');
          cache[key] = parts.slice(0, texts.length);
          resolve(cache[key]);
        } catch (e) {
          reject(new Error('Translate batch failed (' + from + '→' + to + '): ' + e.message));
        }
      });
    }).on('error', reject);
  });
}

function protectBlocks(html) {
  const blocks = [];
  let i = 0;
  const out = html.replace(/<(pre|code)[^>]*>[\s\S]*?<\/\1>/gi, match => {
    const token = `\x00B${i++}\x00`;
    blocks.push({ token, content: match });
    return token;
  });
  return { html: out, blocks };
}

function restoreBlocks(html, blocks) {
  let out = html;
  for (const b of blocks) out = out.split(b.token).join(b.content);
  return out;
}

async function translateHtml(html, from, to) {
  if (from === to) return html;
  const { html: protectedHtml, blocks } = protectBlocks(html);

  const segments = [];
  const placeholders = [];
  let segIdx = 0;

  const assembled = protectedHtml.replace(/>([^<]+)</g, (full, text) => {
    if (!text.trim() || text.includes('\x00B')) return full;
    if (isCodeLike(text)) return full;
    const ph = `\x00T${segIdx++}\x00`;
    placeholders.push({ ph, prefix: '>', suffix: '<' });
    segments.push(text);
    return '>' + ph + '<';
  });

  if (segments.length === 0) return html;

  // Batch in chunks of 25 segments to stay under URL limit
  const translatedAll = [];
  const CHUNK = 25;
  for (let i = 0; i < segments.length; i += CHUNK) {
    const chunk = segments.slice(i, i + CHUNK);
    const tr = await translateBatch(chunk, from, to);
    translatedAll.push(...tr);
    saveCache();
    await sleep(300);
  }

  let result = assembled;
  placeholders.forEach((p, i) => {
    result = result.split(p.ph).join(translatedAll[i] || segments[i]);
  });

  return restoreBlocks(result, blocks);
}

async function translateTitle(title, from, to) {
  if (from === to) return title;
  const key = from + '>' + to + ':title:' + title;
  if (cache[key]) return cache[key];
  const [tr] = await translateBatch([title], from, to);
  cache[key] = tr;
  return tr;
}

async function buildLang(code, from, sourcePages) {
  console.log('\n=== Building ' + code + ' (from ' + from + ') ===');
  const pages = {};
  const ids = Object.keys(sourcePages);
  for (let i = 0; i < ids.length; i++) {
    const pageId = ids[i];
    const src = sourcePages[pageId];
    process.stdout.write('  [' + (i + 1) + '/' + ids.length + '] ' + pageId + '...');
    try {
      const title = await translateTitle(src.title, from, code);
      await sleep(200);
      const content = await translateHtml(src.content, from, code);
      pages[pageId] = { title, content };
      saveCache();
      console.log(' ok');
    } catch (e) {
      console.log(' FAIL:', e.message);
      pages[pageId] = { ...src };
    }
  }
  return pages;
}

function writeLocale(lang, pages) {
  const locale = {
    nav: COMMON[lang].nav,
    common: COMMON[lang].common,
    sidebar: COMMON[lang].sidebar,
    pages
  };
  fs.writeFileSync(path.join(I18N_DIR, lang + '.json'), JSON.stringify(locale));
  console.log('Wrote ' + lang + '.json (' + Math.round(fs.statSync(path.join(I18N_DIR, lang + '.json')).size / 1024) + ' KB)');
}

async function main() {
  const arg = process.argv[2] || 'all';
  const toBuild = arg === 'all' ? LANGS.map(l => l.code) : [arg];

  const built = {};
  built.id = id.pages;

  // Load existing en if building only downstream langs
  for (const lang of toBuild) {
    const cfg = LANGS.find(l => l.code === lang);
    if (!cfg) { console.error('Unknown lang:', lang); process.exit(1); }

    let sourcePages;
    if (cfg.from === 'id') {
      sourcePages = id.pages;
    } else {
      const srcFile = path.join(I18N_DIR, cfg.from + '.json');
      if (built[cfg.from]) {
        sourcePages = built[cfg.from];
      } else if (fs.existsSync(srcFile)) {
        sourcePages = JSON.parse(fs.readFileSync(srcFile, 'utf8')).pages;
      } else {
        throw new Error('Need ' + cfg.from + '.json first. Run: node build-full-i18n.js ' + cfg.from);
      }
    }

    built[lang] = await buildLang(lang, cfg.from, sourcePages);
    writeLocale(lang, built[lang]);
  }

  // Always refresh id with common metadata
  if (toBuild.includes('all') || toBuild.includes('id')) {
    writeLocale('id', id.pages);
  } else if (!toBuild.includes('id')) {
    // still update id common keys only
    const idLocale = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'id.json'), 'utf8'));
    idLocale.nav = COMMON.id.nav;
    idLocale.common = COMMON.id.common;
    idLocale.sidebar = COMMON.id.sidebar;
    fs.writeFileSync(path.join(I18N_DIR, 'id.json'), JSON.stringify(idLocale));
  }

  saveCache();
  require('./json-to-js-locales');
  console.log('\nDone!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
