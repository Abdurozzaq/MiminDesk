#!/usr/bin/env node
/**
 * Builds locale-data/phrase-maps.js from id.json using Google Translate API.
 * Run once: node docs/scripts/build-phrase-maps.js
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

const ID_PATH = path.join(__dirname, '..', 'assets', 'i18n', 'id.json');
const OUT_PATH = path.join(__dirname, 'locale-data', 'phrase-maps.js');
const LOCALES = ['en', 'fr', 'ja', 'zh', 'ru'];
const BATCH = 20;
const DELAY_MS = 200;

const ID_MARKERS = /\b(adalah|untuk|dengan|yang|dari|pada|akan|jika|saat|halaman|tiket|pengguna|departemen|konfigurasi|instalasi|menjalankan|membuat|bisa|harus|tidak|sudah|belum|wizard|notifikasi|balas|kategori|wajib|opsional|contoh|setiap|punya|menampilkan|langkah|perusahaan|akun|ikuti|berikut|panduan|pengenalan|tentang|sistem|manajemen|pilih|jalur|dokumentasi|sesuai|peran|anda|fitur|laporan|komponen|kredensial|jalankan|buka|kembali|lanjut|lihat|kelola|masuk|daftar|riwayat|otomatis|lampiran|pesan|detail|singkat|filter|urutkan|cari|berdasarkan|ditutup|diselesaikan|ditangani|dikerjakan|penting|catat|buat|edit|hapus|ganti|pantau|tandai|centang|klik|tulis|kunjungi|diarahkan|selesai|selesaikan|periksa|terjadi|muncul|fokus|staff|internal|eksternal|publik|registrasi|profil|lonceng|pojok|sidebar|topbar|browser|folder|modul|arsitektur|struktur|proyek|pola|berkontribusi|integrasi|operasional|teknis|bantuan|gambaran|persyaratan|versi|minimum|keterangan|termasuk|kosong|baru|extract|clone|download|installer|dependencies|compile|template|default|setelah|sebelum|semua|hanya|juga|namanya|cocok|fallback|pertama|spesifik|tujuan|tercatat|dinotifikasi|berubah|menandai|insert|siap|pakai|dikelola|ukuran|maksimum|mengikuti|mengkonfigurasi|menginstall|memverifikasi|melanjutkan|menolak|menentukan|disimpan|digunakan|klasifikasi|dihapus|dibuat|dikirim|dibuka|diterapkan|ditampilkan|diakses|diassign|dicek|jangan|ingin|memakai|menulis|kode|sehari|non|developer|komputer|langkah|instalasi|setup|login|logout|customer|agent|admin|super|dept|head|backup|logs|reports|notifications|tickets|profile|dashboard|audit|trail|flag|delegate|reply|status|priority|category|attachment|upload|canned|routing|escalation|resolution|acknowledgment|confirmation|demo|users|seeder|dummy|rollback|registry|batch|portable|async|polling|progress|scheduled|manual|automatic|deployment|environment|variables|middleware|controller|service|endpoint|request|multipart|protected|licensed|integrity|tamper|mechanism|override|migration|startup|patch|missing|pattern|future|permissions|migrations|statis|initialized|redirect|asset|reset|total|replace|database|postgresql|sequelize|sync|force|tables|target|benar|membuat|menolak|di|ke|via|dan|atau|ini|sebagai|untuk)\b/i;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function translateBatch(texts, targetLang) {
  return new Promise((resolve, reject) => {
    const params = texts.map((t) => 'q=' + encodeURIComponent(t)).join('&');
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=id&tl=${targetLang}&dt=t&${params}`;
    https.get(url, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          // Multiple q: array of sentence arrays
          if (Array.isArray(parsed[0]) && Array.isArray(parsed[0][0])) {
            const results = parsed[0].map((sentences) => sentences.map((x) => x[0]).join(''));
            resolve(results);
          } else {
            resolve([parsed[0].map((x) => x[0]).join('')]);
          }
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

function extractPhrases(html) {
  let h = html.replace(/<(pre|code)[^>]*>[\s\S]*?<\/\1>/gi, '');
  h = h.replace(/<code[^>]*>[\s\S]*?<\/code>/gi, '');
  const texts = new Set();
  const re = />([^<]+)</g;
  let m;
  while ((m = re.exec(h)) !== null) {
    const t = m[1].trim();
    if (t && t.length > 0 && !/^[\d\s\W]+$/.test(t)) texts.add(t);
  }
  return texts;
}

function needsTranslation(phrase) {
  return ID_MARKERS.test(phrase);
}

async function main() {
  const idJson = JSON.parse(fs.readFileSync(ID_PATH, 'utf8'));
  const allPhrases = new Set();
  for (const page of Object.values(idJson.pages)) {
    extractPhrases(page.content).forEach((p) => allPhrases.add(p));
  }
  const phrases = [...allPhrases].sort((a, b) => b.length - a.length);
  const toTranslate = phrases.filter(needsTranslation);
  const passthrough = phrases.filter((p) => !needsTranslation(p));
  console.log('Total phrases:', phrases.length, '| translate:', toTranslate.length, '| passthrough:', passthrough.length);

  const maps = {};
  for (const lang of LOCALES) {
    maps[lang] = {};
    for (const p of passthrough) maps[lang][p] = p;

    for (let i = 0; i < toTranslate.length; i += BATCH) {
      const batch = toTranslate.slice(i, i + BATCH);
      try {
        const results = await translateBatch(batch, lang);
        batch.forEach((phrase, j) => {
          maps[lang][phrase] = results[j] || phrase;
        });
      } catch (e) {
        console.warn('Batch failed at', i, 'for', lang, '- falling back to single');
        for (const phrase of batch) {
          try {
            const [r] = await translateBatch([phrase], lang);
            maps[lang][phrase] = r;
          } catch {
            maps[lang][phrase] = phrase;
          }
          await sleep(100);
        }
      }
      if ((i + BATCH) % 100 === 0 || i + BATCH >= toTranslate.length) {
        console.log('  ' + lang + ': ' + Math.min(i + BATCH, toTranslate.length) + '/' + toTranslate.length);
      }
      await sleep(DELAY_MS);
    }
  }

  const out = '/** Auto-generated phrase maps — Indonesian → target language */\nmodule.exports = ' + JSON.stringify(maps) + ';\n';
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, out);
  console.log('Wrote', OUT_PATH, '(' + formatBytes(Buffer.byteLength(out)) + ')');
}

function formatBytes(n) {
  if (n < 1024) return n + ' B';
  return (n / 1024).toFixed(1) + ' KB';
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
