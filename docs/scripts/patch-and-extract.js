#!/usr/bin/env node
/**
 * Patches all docs HTML files for i18n and extracts page content to id.json
 */
const fs = require('fs');
const path = require('path');

const DOCS = path.join(__dirname, '..');
const I18N_DIR = path.join(DOCS, 'assets', 'i18n');

const PAGES = [
  { file: 'index.html', id: 'home', section: null },
  { file: 'user/index.html', id: 'user-index', section: 'user' },
  { file: 'user/installation.html', id: 'user-installation', section: 'user' },
  { file: 'user/wizard-setup.html', id: 'user-wizard', section: 'user' },
  { file: 'user/login-register.html', id: 'user-login', section: 'user' },
  { file: 'user/tickets.html', id: 'user-tickets', section: 'user' },
  { file: 'user/notifications.html', id: 'user-notifications', section: 'user' },
  { file: 'user/profile.html', id: 'user-profile', section: 'user' },
  { file: 'user/reports.html', id: 'user-reports', section: 'user' },
  { file: 'user/admin-overview.html', id: 'user-admin-overview', section: 'user' },
  { file: 'user/admin-users.html', id: 'user-admin-users', section: 'user' },
  { file: 'user/admin-departments.html', id: 'user-admin-depts', section: 'user' },
  { file: 'user/admin-rbac.html', id: 'user-admin-rbac', section: 'user' },
  { file: 'user/admin-canned.html', id: 'user-admin-canned', section: 'user' },
  { file: 'user/admin-config.html', id: 'user-admin-config', section: 'user' },
  { file: 'user/admin-backup.html', id: 'user-admin-backup', section: 'user' },
  { file: 'user/admin-logs.html', id: 'user-admin-logs', section: 'user' },
  { file: 'user/troubleshooting.html', id: 'user-troubleshooting', section: 'user' },
  { file: 'developer/index.html', id: 'dev-index', section: 'developer' },
  { file: 'developer/installation.html', id: 'dev-installation', section: 'developer' },
  { file: 'developer/environment.html', id: 'dev-environment', section: 'developer' },
  { file: 'developer/running.html', id: 'dev-running', section: 'developer' },
  { file: 'developer/database.html', id: 'dev-database', section: 'developer' },
  { file: 'developer/backup-setup.html', id: 'dev-backup', section: 'developer' },
  { file: 'developer/seed-dummy.html', id: 'dev-seeder', section: 'developer' },
  { file: 'developer/permissions.html', id: 'dev-permissions', section: 'developer' },
  { file: 'developer/deployment.html', id: 'dev-deployment', section: 'developer' },
  { file: 'developer/api-overview.html', id: 'dev-api-overview', section: 'developer' },
  { file: 'developer/api-auth.html', id: 'dev-api-auth', section: 'developer' },
  { file: 'developer/api-tickets.html', id: 'dev-api-tickets', section: 'developer' },
  { file: 'developer/api-admin.html', id: 'dev-api-admin', section: 'developer' },
  { file: 'contributor/index.html', id: 'contrib-index', section: 'contributor' },
  { file: 'contributor/architecture.html', id: 'contrib-architecture', section: 'contributor' },
  { file: 'contributor/project-structure.html', id: 'contrib-structure', section: 'contributor' },
  { file: 'contributor/core-modules.html', id: 'contrib-core', section: 'contributor' },
  { file: 'contributor/creating-module.html', id: 'contrib-module', section: 'contributor' },
  { file: 'contributor/frontend-patterns.html', id: 'contrib-frontend', section: 'contributor' },
  { file: 'contributor/styling-theme.html', id: 'contrib-styling', section: 'contributor' },
  { file: 'contributor/database-models.html', id: 'contrib-models', section: 'contributor' },
  { file: 'contributor/auth-rbac-code.html', id: 'contrib-auth', section: 'contributor' },
  { file: 'contributor/testing-debugging.html', id: 'contrib-testing', section: 'contributor' },
  { file: 'contributor/contributing.html', id: 'contrib-contributing', section: 'contributor' }
];

function extractMain(html) {
  const wide = html.match(/<main class="vp-content-wide"[^>]*id="vp-i18n-content"[^>]*>([\s\S]*?)<\/main>/);
  if (wide) return wide[1].trim();
  const content = html.match(/<main class="vp-content"[^>]*id="vp-i18n-content"[^>]*>([\s\S]*?)<\/main>/);
  if (content) return content[1].trim();
  const wideOld = html.match(/<main class="vp-content-wide"[^>]*>([\s\S]*?)<\/main>/);
  if (wideOld) return wideOld[1].trim();
  const contentOld = html.match(/<main class="vp-content"[^>]*>([\s\S]*?)<\/main>/);
  if (contentOld) return contentOld[1].trim();
  return '';
}

function extractTitle(html) {
  const m = html.match(/<title>([^<]*)<\/title>/);
  return m ? m[1].trim() : '';
}

function patchHtml(html, pageId, section, assetPrefix) {
  let out = html;
  out = out.replace(/<html lang="[^"]*">/, '<html lang="en">');
  if (section) {
    out = out.replace(/<body data-section="[^"]*">/, `<body data-section="${section}" data-page-id="${pageId}">`);
    if (!out.includes('data-page-id')) {
      out = out.replace(/<body([^>]*)>/, `<body$1 data-page-id="${pageId}">`);
    }
  } else {
    out = out.replace(/<body>/, `<body data-page-id="${pageId}">`);
  }
  out = out.replace(
    /<a class="vp-nav-link" href="user\/index\.html">[^<]*<\/a>/,
    '<a class="vp-nav-link" href="user/index.html" data-i18n="nav.user">Users</a>'
  );
  out = out.replace(
    /<a class="vp-nav-link" href="\.\.\/user\/index\.html">[^<]*<\/a>/,
    '<a class="vp-nav-link" href="../user/index.html" data-i18n="nav.user">Users</a>'
  );
  out = out.replace(
    /<a class="vp-nav-link([^"]*)" href="developer\/index\.html">[^<]*<\/a>/,
    '<a class="vp-nav-link$1" href="developer/index.html" data-i18n="nav.developer">Developer</a>'
  );
  out = out.replace(
    /<a class="vp-nav-link([^"]*)" href="\.\.\/developer\/index\.html">[^<]*<\/a>/,
    '<a class="vp-nav-link$1" href="../developer/index.html" data-i18n="nav.developer">Developer</a>'
  );
  out = out.replace(
    /<a class="vp-nav-link([^"]*)" href="contributor\/index\.html">[^<]*<\/a>/,
    '<a class="vp-nav-link$1" href="contributor/index.html" data-i18n="nav.contributor">Contributor</a>'
  );
  out = out.replace(
    /<a class="vp-nav-link([^"]*)" href="\.\.\/contributor\/index\.html">[^<]*<\/a>/,
    '<a class="vp-nav-link$1" href="../contributor/index.html" data-i18n="nav.contributor">Contributor</a>'
  );
  if (!out.includes('id="vp-i18n-content"')) {
    out = out.replace(/<main class="vp-content-wide"/, '<main class="vp-content-wide" id="vp-i18n-content"');
    out = out.replace(/<main class="vp-content"/, '<main class="vp-content" id="vp-i18n-content"');
  }
  const i18nScripts = `<script src="${assetPrefix}js/i18n.js"></script>\n  <script src="${assetPrefix}js/docs.js"></script>`;
  if (!out.includes('i18n.js')) {
    out = out.replace(/<script src="[^"]*docs\.js"><\/script>/, i18nScripts);
    if (!out.includes('i18n.js')) {
      out = out.replace(/<\/body>/, `  ${i18nScripts}\n</body>`);
    }
  }
  return out;
}

const pages = {};
for (const p of PAGES) {
  const fp = path.join(DOCS, p.file);
  let html = fs.readFileSync(fp, 'utf8');
  const assetPrefix = p.section ? '../assets/' : 'assets/';
  html = patchHtml(html, p.id, p.section, assetPrefix);
  fs.writeFileSync(fp, html);
  pages[p.id] = {
    title: extractTitle(html),
    content: extractMain(html)
  };
  console.log('Patched:', p.file);
}

if (!fs.existsSync(I18N_DIR)) fs.mkdirSync(I18N_DIR, { recursive: true });

const commonId = {
  nav: { user: 'Pengguna', developer: 'Developer', contributor: 'Kontributor' },
  common: { toggleSidebar: 'Toggle sidebar', docsTitle: 'MiminDesk Docs' },
  sidebar: {
    user: {
      title: 'Panduan Pengguna',
      groups: {
        start: 'Memulai',
        daily: 'Penggunaan Harian',
        admin: 'Admin Console',
        help: 'Bantuan'
      },
      links: {
        'user-index': 'Pengenalan',
        'user-installation': 'Instalasi',
        'user-wizard': 'Setup Wizard',
        'user-login': 'Login & Registrasi',
        'user-tickets': 'Manajemen Tiket',
        'user-notifications': 'Notifikasi',
        'user-profile': 'Profil Akun',
        'user-reports': 'Laporan Tiket',
        'user-admin-overview': 'Gambaran Admin',
        'user-admin-users': 'Kelola Pengguna',
        'user-admin-depts': 'Departemen',
        'user-admin-rbac': 'Role & Hak Akses',
        'user-admin-canned': 'Canned Response',
        'user-admin-config': 'Konfigurasi Sistem',
        'user-admin-backup': 'Backup Database',
        'user-admin-logs': 'System Logs',
        'user-troubleshooting': 'Troubleshooting'
      }
    },
    developer: {
      title: 'Panduan Developer',
      groups: {
        setup: 'Setup Teknis',
        ops: 'Operasional',
        api: 'API Reference'
      },
      links: {
        'dev-index': 'Pengenalan',
        'dev-installation': 'Instalasi & Build',
        'dev-environment': 'Environment Variables',
        'dev-running': 'Menjalankan Server',
        'dev-database': 'Database & Schema',
        'dev-backup': 'Backup & pg_dump',
        'dev-seeder': 'Dummy Data Seeder',
        'dev-permissions': 'RBAC & Permissions',
        'dev-deployment': 'Deployment',
        'dev-api-overview': 'Gambaran API',
        'dev-api-auth': 'Auth & Users API',
        'dev-api-tickets': 'Tickets API',
        'dev-api-admin': 'Admin & Backup API'
      }
    },
    contributor: {
      title: 'Panduan Kontributor',
      groups: {
        arch: 'Arsitektur',
        dev: 'Pengembangan',
        contrib: 'Kontribusi'
      },
      links: {
        'contrib-index': 'Pengenalan',
        'contrib-architecture': 'Arsitektur Aplikasi',
        'contrib-structure': 'Struktur Proyek',
        'contrib-core': 'Core & Middleware',
        'contrib-module': 'Membuat Modul Baru',
        'contrib-frontend': 'Pola Frontend',
        'contrib-styling': 'Styling & Theme',
        'contrib-models': 'Model Database',
        'contrib-auth': 'Auth & RBAC di Kode',
        'contrib-testing': 'Testing & Debugging',
        'contrib-contributing': 'Cara Berkontribusi'
      }
    }
  }
};

fs.writeFileSync(path.join(I18N_DIR, 'id.json'), JSON.stringify({ ...commonId, pages }, null, 0));
console.log('Wrote id.json with', Object.keys(pages).length, 'pages');

module.exports = { pages, commonId, PAGES };
