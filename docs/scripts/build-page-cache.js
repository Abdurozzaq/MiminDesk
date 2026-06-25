#!/usr/bin/env node
/**
 * Translates full page HTML per locale → locale-data/page-cache/{lang}.json
 * Run: node docs/scripts/build-page-cache.js
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const ID_PATH = path.join(__dirname, '..', 'assets', 'i18n', 'id.json');
const CACHE_DIR = path.join(__dirname, 'locale-data', 'page-cache');
const LOCALES = ['en', 'fr', 'ja', 'zh', 'ru'];
const DELAY_MS = 250;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function protectBlocks(html) {
  const blocks = [];
  let out = html.replace(/<(pre|code)[^>]*>[\s\S]*?<\/\1>/gi, (m) => {
    blocks.push(m);
    return `\x00B${blocks.length - 1}\x00`;
  });
  return { html: out, blocks };
}

function restoreBlocks(html, blocks) {
  return html.replace(/\x00B(\d+)\x00/g, (_, i) => blocks[Number(i)]);
}

function translateText(text, targetLang) {
  return new Promise((resolve, reject) => {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=id&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data)[0].map((x) => x[0]).join(''));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

async function translatePageContent(html, lang) {
  const { html: protectedHtml, blocks } = protectBlocks(html);
  const translated = await translateText(protectedHtml, lang);
  return restoreBlocks(translated, blocks);
}

async function main() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const idJson = JSON.parse(fs.readFileSync(ID_PATH, 'utf8'));
  const pageIds = Object.keys(idJson.pages);

  for (const lang of LOCALES) {
    const cachePath = path.join(CACHE_DIR, lang + '.json');
    const pages = fs.existsSync(cachePath) ? JSON.parse(fs.readFileSync(cachePath, 'utf8')) : {};

    for (let i = 0; i < pageIds.length; i++) {
      const id = pageIds[i];
      if (pages[id]) continue;
      process.stdout.write(`  ${lang}: [${i + 1}/${pageIds.length}] ${id}... `);
      pages[id] = await translatePageContent(idJson.pages[id].content, lang);
      fs.writeFileSync(cachePath, JSON.stringify(pages));
      console.log('ok');
      await sleep(DELAY_MS);
    }
    console.log('Wrote', cachePath, '(' + Object.keys(pages).length + ' pages)');
  }
  console.log('Done.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
