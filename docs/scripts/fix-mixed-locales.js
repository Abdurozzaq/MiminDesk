#!/usr/bin/env node
/**
 * Fix mixed locales by comparing each text node with Indonesian source.
 * Re-translates any EN (or downstream) node that still matches ID source or contains ID markers.
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const I18N_DIR = path.join(__dirname, '../assets/i18n');
const COMMON = require('./locale-common');
const CACHE_FILE = path.join(__dirname, '.translation-cache.json');
const cache = fs.existsSync(CACHE_FILE) ? JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) : {};

const ID_HINT = /\b(yang|dan|atau|untuk|dengan|dari|pada|adalah|akan|tidak|sudah|belum|jika|saat|hanya|juga|bisa|harus|selesai|gagal|akun|kategori|lampiran|notifikasi|delegasi|perusahaan|konfigurasi|instalasi|departemen|pengguna|tiket|laporan|profil|balas|kelola|masuk|buka|klik|langkah|halaman|panduan|wajib|lihat|contoh|keterangan|persyaratan|setelah|sebelum|membuat|menginstall|direktori|lanjutkan|pantau|centang|pilih|masukkan|verifikasi|melanjutkan|menolak|berisi|kosong|diarahkan|memungkinkan|menampilkan|mengakses|digunakan|disimpan|tercatat|otomatis|riwayat|tandai|daftar|urutkan|navigasi|ditujukan|menggunakan|semua|tabel|pastikan|benar|fitur|kecil|perlu|diketahui|siapa|cocok|membaca|kemampuan|utama|penuh|milik|sendiri|alur|pasang|gambaran|penyebab|solusi|gejala|prasyarat|operasi|isi|fungsi|deskripsi|penting|perhatian|keamanan|memulai|penggunaan|harian|bantuan|berguna|catat|kunjungi|compile|template|opsional|registrasi|unik|valid|minimal|karakter|konfirmasi|mendaftar|mendapat|perbedaan|dibuat|manual|pagination|hubungan|organisir|routing|notifies|historis|reference|tambah|rename|punya|match|mengubah|dikirim|matrix|checkbox|simpan|menambahkan|migration|mengelola|siap|pakai|judul|hapus|pengaturan|global|branding|permintaan|labels|klasifikasi|mendukung|terjadwal|prasyarat|membutuhkan|didownload|sesuai|jadwal|deskripsi|mingguan|bulanan|destinasi|arsip|retention|opsional|operasi|segera|batalkan|sedang|berjalan|password|sensitif|troubleshooting|masalah|umum|jalan|host|salah|running|verifikasi|kredensial|terjadi|periksa|muncul|minta|ukuran|didukung|writable|rusak|ulang|dipakai|lanjut|detail|dijalankan|membuka|issue|repository|dijalankan|diinisialisasi|kecuali|statis|redirect|digunakan|mulai|diakses|lagi|reset|total|gunakan|replace|label|tipe|demo|users|via|browser|seed|database|wizard|selesai|login|mulai|buka|admin|console|hanya|asset|halaman|pertama|kali|target|recreate|dihapus|dibuat|ulang|centang|demo|local|password|acknowledgment|escalation|resolution|confirmation|dll|read|only|keys|lain|real|time|update|company|name|text|case|types|json|array|request|type|labels|stored|system|config|used|classify|ui|optional|automatic|page|start|manage|tickets|workspace|open|cannot|accessed|full|empty|new|delete|file|env|tip|completed|already|finished)\b/i;

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function translateOne(text, from, to, retries = 5) {
  const key = 'sync:' + from + '>' + to + ':' + text;
  if (cache[key]) return Promise.resolve(cache[key]);

  const attempt = (n) => new Promise((resolve, reject) => {
    const q = encodeURIComponent(text.slice(0, 4500));
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${from}&tl=${to}&dt=t&q=${q}`;
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', async () => {
        if (body.trimStart().startsWith('<') || res.statusCode === 429) {
          if (n < retries) {
            await sleep(800 * (n + 1));
            return resolve(attempt(n + 1));
          }
          return reject(new Error('Rate limited'));
        }
        try {
          const tr = JSON.parse(body)[0].map(x => x[0]).join('');
          cache[key] = tr;
          resolve(tr);
        } catch (e) {
          if (n < retries) {
            await sleep(800 * (n + 1));
            return resolve(attempt(n + 1));
          }
          reject(e);
        }
      });
    }).on('error', async err => {
      if (n < retries) { await sleep(800 * (n + 1)); return resolve(attempt(n + 1)); }
      reject(err);
    });
  });
  return attempt(0);
}

function extractTextNodes(html) {
  const nodes = [];
  const re = />([^<]+)</g;
  let m;
  while ((m = re.exec(html)) !== null) {
    nodes.push({ full: m[0], text: m[1], index: m.index });
  }
  return nodes;
}

function isCodeLike(text) {
  const t = text.trim();
  if (!t) return true;
  if (t.startsWith('http') || /^[A-Z_]+=/.test(t)) return true;
  if (/[{}();=>\[\]`$\\]/.test(t) && /^[\x00-\x7F\s]+$/.test(t) && t.length > 12) return true;
  return false;
}

function replaceTextNode(html, oldFull, newText) {
  const idx = html.indexOf(oldFull);
  if (idx === -1) return html;
  return html.slice(0, idx) + '>' + newText + '<' + html.slice(idx + oldFull.length);
}

async function syncPage(targetHtml, sourceHtml, from, to) {
  const srcNodes = extractTextNodes(sourceHtml);
  const tgtNodes = extractTextNodes(targetHtml);
  let html = targetHtml;
  let fixes = 0;

  const len = Math.min(srcNodes.length, tgtNodes.length);
  for (let i = 0; i < len; i++) {
    const src = srcNodes[i].text;
    const tgt = tgtNodes[i].text;
    if (isCodeLike(src) || isCodeLike(tgt)) continue;

    const unchanged = tgt.trim() === src.trim();
    const hasIdHint = ID_HINT.test(tgt);
    const needsWork = from === 'id' && (unchanged || hasIdHint);

    if (!needsWork) continue;

    try {
      const tr = await translateOne(src.trim() ? src : tgt, from, to);
      await sleep(100);
      // Preserve leading/trailing whitespace from target
      const lead = tgt.match(/^\s*/)[0];
      const trail = tgt.match(/\s*$/)[0];
      const newText = lead + tr.trim() + trail;
      html = replaceTextNode(html, tgtNodes[i].full, newText);
      fixes++;
    } catch (e) {
      console.warn('    skip:', e.message);
    }
  }
  return { html, fixes };
}

async function buildLangFromSource(lang, from, sourceLang) {
  const srcFile = path.join(I18N_DIR, sourceLang + '.json');
  const srcLocale = JSON.parse(fs.readFileSync(srcFile, 'utf8'));
  let tgtLocale;
  const tgtFile = path.join(I18N_DIR, lang + '.json');
  if (fs.existsSync(tgtFile) && from !== 'id') {
    tgtLocale = JSON.parse(fs.readFileSync(tgtFile, 'utf8'));
  } else {
    tgtLocale = { pages: {} };
  }

  console.log('\n=== Sync ' + lang + ' from ' + sourceLang + ' ===');
  let total = 0;
  for (const [pid, srcPage] of Object.entries(srcLocale.pages)) {
    process.stdout.write('  ' + pid + '...');
    let content;
    if (from === 'id' && lang === 'en') {
      const r = await syncPage(tgtLocale.pages[pid]?.content || srcPage.content, srcPage.content, 'id', 'en');
      content = r.html;
      total += r.fixes;
    } else {
      // Full translate from source
      const r = await syncPage(srcPage.content, srcPage.content, from, lang);
      content = r.html;
      total += r.fixes;
    }
    const title = from === 'id'
      ? await translateOne(srcPage.title, 'id', lang)
      : await translateOne(srcPage.title, from, lang);
    await sleep(100);
    tgtLocale.pages[pid] = { title, content };
    console.log(' ok');
  }

  tgtLocale.nav = COMMON[lang].nav;
  tgtLocale.common = COMMON[lang].common;
  tgtLocale.sidebar = COMMON[lang].sidebar;
  fs.writeFileSync(tgtFile, JSON.stringify(tgtLocale));
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
  console.log('  Wrote ' + lang + '.json, fixes/segments: ' + total);
}

async function fixEnFromId() {
  const idLocale = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'id.json'), 'utf8'));
  const enLocale = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'en.json'), 'utf8'));
  console.log('\n=== Fix EN by comparing with ID ===');
  let total = 0;
  for (const [pid, idPage] of Object.entries(idLocale.pages)) {
    const enPage = enLocale.pages[pid];
    if (!enPage) continue;
    const { html, fixes } = await syncPage(enPage.content, idPage.content, 'id', 'en');
    enPage.content = html;
    if (ID_HINT.test(enPage.title) || enPage.title === idPage.title) {
      enPage.title = await translateOne(idPage.title, 'id', 'en');
      await sleep(100);
    }
    if (fixes) { console.log('  ' + pid + ': ' + fixes); total += fixes; }
  }
  enLocale.nav = COMMON.en.nav;
  enLocale.common = COMMON.en.common;
  enLocale.sidebar = COMMON.en.sidebar;
  fs.writeFileSync(path.join(I18N_DIR, 'en.json'), JSON.stringify(enLocale));
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
  console.log('  Total fixes: ' + total);
}

async function translateAllNodes(html, from, to) {
  const nodes = extractTextNodes(html);
  let out = html;
  for (const node of nodes) {
    if (isCodeLike(node.text)) continue;
    const tr = await translateOne(node.text, from, to);
    await sleep(150);
    out = replaceTextNode(out, node.full, tr);
  }
  return out;
}

async function buildDownstream(lang, fromLang) {
  const src = JSON.parse(fs.readFileSync(path.join(I18N_DIR, fromLang + '.json'), 'utf8'));
  console.log('\n=== Build ' + lang + ' from ' + fromLang + ' ===');
  const pages = {};
  const ids = Object.keys(src.pages);
  for (let i = 0; i < ids.length; i++) {
    const pid = ids[i];
    const p = src.pages[pid];
    process.stdout.write('  [' + (i + 1) + '/' + ids.length + '] ' + pid + '...');
    const title = await translateOne(p.title, fromLang, lang);
    await sleep(100);
    const content = await translateAllNodes(p.content, fromLang, lang);
    pages[pid] = { title, content };
    fs.writeFileSync(CACHE_FILE, JSON.stringify(cache));
    console.log(' ok');
  }
  const locale = { nav: COMMON[lang].nav, common: COMMON[lang].common, sidebar: COMMON[lang].sidebar, pages };
  fs.writeFileSync(path.join(I18N_DIR, lang + '.json'), JSON.stringify(locale));
  console.log('  Wrote ' + lang + '.json');
}

function saveCache() { fs.writeFileSync(CACHE_FILE, JSON.stringify(cache)); }

async function main() {
  const cmd = process.argv[2] || 'all';

  if (cmd === 'en' || cmd === 'all') {
    await fixEnFromId();
  }
  if (cmd === 'rest' || cmd === 'all') {
    for (const lang of ['fr', 'ja', 'zh', 'ru']) {
      await buildDownstream(lang, 'en');
    }
  }
  if (['fr', 'ja', 'zh', 'ru'].includes(cmd)) {
    await buildDownstream(cmd, 'en');
  }

  require('./json-to-js-locales');
  console.log('\nAll done.');
}

main().catch(e => { console.error(e); process.exit(1); });
