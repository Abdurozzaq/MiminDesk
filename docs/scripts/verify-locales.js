#!/usr/bin/env node
/** Check locale files for Indonesian remnants (when lang !== id) */
const fs = require('fs');
const path = require('path');

const I18N = path.join(__dirname, '../assets/i18n');
const ID_MARKERS = [
  'menggunakan', 'semua tabel', 'dijalankan', 'diinisialisasi', 'dihapus', 'Pastikan',
  'Saat server', 'Mengakses', 'Perhatian', 'kecuali asset', 'permintaan', 'disimpan',
  'Digunakan', 'klasifikasi', 'diakses', 'menampilkan', 'deskripsi', 'daftar',
  'direktori', 'diarahkan', 'membuat', 'pengaturan', 'kata sandi', 'unduh', 'unggah',
  'simpan', 'hapus', 'tambah', 'Manajemen Tiket', 'Pengenalan', 'Instalasi',
  'Konfigurasi', 'Departemen', 'Notifikasi', 'Laporan', 'Silakan', 'Masukkan',
  'Berhasil', 'Gagal', 'Pilih', 'Halaman admin', 'Panduan Pengguna'
];

const langs = process.argv.slice(2);
const targets = langs.length ? langs : ['en', 'fr', 'ja', 'zh', 'ru'];

let totalBad = 0;
for (const lang of targets) {
  const file = path.join(I18N, lang + '.json');
  if (!fs.existsSync(file)) { console.log(lang + ': missing'); continue; }
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  let bad = 0;
  const samples = [];
  for (const [pid, page] of Object.entries(data.pages || {})) {
    const hay = (page.title || '') + page.content;
    const found = ID_MARKERS.filter(w => hay.includes(w));
    if (found.length) {
      bad++;
      if (samples.length < 5) samples.push({ pid, found: found.slice(0, 4) });
    }
  }
  totalBad += bad;
  console.log(lang + ': ' + bad + '/42 pages with ID remnants');
  samples.forEach(s => console.log('  ' + s.pid + ': ' + s.found.join(', ')));
}
console.log('\nTotal bad pages:', totalBad);
process.exit(totalBad > 0 ? 1 : 0);
