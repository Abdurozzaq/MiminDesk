#!/usr/bin/env node
/** Converts JSON locale files to .js for file:// fallback */
const fs = require('fs');
const path = require('path');

const I18N_DIR = path.join(__dirname, '../assets/i18n');
for (const lang of ['id', 'en', 'fr', 'ja', 'zh', 'ru']) {
  const jsonPath = path.join(I18N_DIR, lang + '.json');
  if (!fs.existsSync(jsonPath)) continue;
  const data = fs.readFileSync(jsonPath, 'utf8');
  const js = 'window.__LOCALE_' + lang + ' = ' + data + ';';
  fs.writeFileSync(path.join(I18N_DIR, lang + '.js'), js);
  console.log('Wrote', lang + '.js');
}
