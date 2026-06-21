(function () {
  const NAV = {
    user: {
      title: 'Panduan Pengguna',
      groups: [
        {
          title: 'Memulai',
          links: [
            { href: 'index.html', label: 'Pengenalan' },
            { href: 'installation.html', label: 'Instalasi' },
            { href: 'wizard-setup.html', label: 'Setup Wizard' },
            { href: 'login-register.html', label: 'Login & Registrasi' }
          ]
        },
        {
          title: 'Penggunaan Harian',
          links: [
            { href: 'tickets.html', label: 'Manajemen Tiket' },
            { href: 'notifications.html', label: 'Notifikasi' },
            { href: 'profile.html', label: 'Profil Akun' },
            { href: 'reports.html', label: 'Laporan Tiket' }
          ]
        },
        {
          title: 'Admin Console',
          links: [
            { href: 'admin-overview.html', label: 'Gambaran Admin' },
            { href: 'admin-users.html', label: 'Kelola Pengguna' },
            { href: 'admin-departments.html', label: 'Departemen' },
            { href: 'admin-rbac.html', label: 'Role & Hak Akses' },
            { href: 'admin-canned.html', label: 'Canned Response' },
            { href: 'admin-config.html', label: 'Konfigurasi Sistem' },
            { href: 'admin-backup.html', label: 'Backup Database' },
            { href: 'admin-logs.html', label: 'System Logs' }
          ]
        },
        {
          title: 'Bantuan',
          links: [
            { href: 'troubleshooting.html', label: 'Troubleshooting' }
          ]
        }
      ]
    },
    developer: {
      title: 'Panduan Developer',
      groups: [
        {
          title: 'Setup Teknis',
          links: [
            { href: 'index.html', label: 'Pengenalan' },
            { href: 'installation.html', label: 'Instalasi & Build' },
            { href: 'environment.html', label: 'Environment Variables' },
            { href: 'running.html', label: 'Menjalankan Server' },
            { href: 'database.html', label: 'Database & Schema' }
          ]
        },
        {
          title: 'Operasional',
          links: [
            { href: 'backup-setup.html', label: 'Backup & pg_dump' },
            { href: 'seed-dummy.html', label: 'Dummy Data Seeder' },
            { href: 'permissions.html', label: 'RBAC & Permissions' },
            { href: 'deployment.html', label: 'Deployment' }
          ]
        },
        {
          title: 'API Reference',
          links: [
            { href: 'api-overview.html', label: 'Gambaran API' },
            { href: 'api-auth.html', label: 'Auth & Users API' },
            { href: 'api-tickets.html', label: 'Tickets API' },
            { href: 'api-admin.html', label: 'Admin & Backup API' }
          ]
        }
      ]
    },
    contributor: {
      title: 'Panduan Kontributor',
      groups: [
        {
          title: 'Arsitektur',
          links: [
            { href: 'index.html', label: 'Pengenalan' },
            { href: 'architecture.html', label: 'Arsitektur Aplikasi' },
            { href: 'project-structure.html', label: 'Struktur Proyek' },
            { href: 'core-modules.html', label: 'Core & Middleware' }
          ]
        },
        {
          title: 'Pengembangan',
          links: [
            { href: 'creating-module.html', label: 'Membuat Modul Baru' },
            { href: 'frontend-patterns.html', label: 'Pola Frontend' },
            { href: 'styling-theme.html', label: 'Styling & Theme' },
            { href: 'database-models.html', label: 'Model Database' },
            { href: 'auth-rbac-code.html', label: 'Auth & RBAC di Kode' }
          ]
        },
        {
          title: 'Kontribusi',
          links: [
            { href: 'testing-debugging.html', label: 'Testing & Debugging' },
            { href: 'contributing.html', label: 'Cara Berkontribusi' }
          ]
        }
      ]
    }
  };

  function resolvePath(section, href) {
    const depth = (window.location.pathname.match(/\//g) || []).length;
    const inSubfolder = window.location.pathname.includes('/docs/' + section + '/');
    if (inSubfolder) return href;
    return section + '/' + href;
  }

  function buildSidebar(section) {
    const config = NAV[section];
    if (!config) return;
    const el = document.getElementById('vp-sidebar-nav');
    if (!el) return;

    const current = window.location.pathname.split('/').pop() || 'index.html';
    let html = '';

    config.groups.forEach(function (group) {
      html += '<div class="vp-sidebar-group">';
      html += '<div class="vp-sidebar-group-title">' + group.title + '</div>';
      group.links.forEach(function (link) {
        const href = resolvePath(section, link.href);
        const active = current === link.href ? ' active' : '';
        html += '<a class="vp-sidebar-link' + active + '" href="' + href + '">' + link.label + '</a>';
      });
      html += '</div>';
    });

    el.innerHTML = html;
  }

  function initNav() {
    const section = document.body.dataset.section;
    if (section) buildSidebar(section);

    document.querySelectorAll('.vp-nav-link').forEach(function (link) {
      const href = link.getAttribute('href');
      if (href && window.location.pathname.includes(href.replace('../', '').replace('index.html', ''))) {
        link.classList.add('active');
      }
    });

    const toggle = document.getElementById('vp-sidebar-toggle');
    const sidebar = document.getElementById('vp-sidebar');
    if (toggle && sidebar) {
      toggle.addEventListener('click', function () {
        sidebar.classList.toggle('open');
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNav);
  } else {
    initNav();
  }
})();
