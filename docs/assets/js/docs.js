(function () {
  var SIDEBAR_CONFIG = {
    user: {
      titleKey: 'sidebar.user.title',
      groups: [
        { titleKey: 'sidebar.user.groups.start', links: [
          { href: 'index.html', id: 'user-index' },
          { href: 'installation.html', id: 'user-installation' },
          { href: 'wizard-setup.html', id: 'user-wizard' },
          { href: 'login-register.html', id: 'user-login' }
        ]},
        { titleKey: 'sidebar.user.groups.daily', links: [
          { href: 'tickets.html', id: 'user-tickets' },
          { href: 'notifications.html', id: 'user-notifications' },
          { href: 'profile.html', id: 'user-profile' },
          { href: 'reports.html', id: 'user-reports' }
        ]},
        { titleKey: 'sidebar.user.groups.admin', links: [
          { href: 'admin-overview.html', id: 'user-admin-overview' },
          { href: 'admin-users.html', id: 'user-admin-users' },
          { href: 'admin-departments.html', id: 'user-admin-depts' },
          { href: 'admin-rbac.html', id: 'user-admin-rbac' },
          { href: 'admin-canned.html', id: 'user-admin-canned' },
          { href: 'admin-config.html', id: 'user-admin-config' },
          { href: 'admin-update.html', id: 'user-admin-update' },
          { href: 'admin-backup.html', id: 'user-admin-backup' },
          { href: 'admin-logs.html', id: 'user-admin-logs' }
        ]},
        { titleKey: 'sidebar.user.groups.help', links: [
          { href: 'troubleshooting.html', id: 'user-troubleshooting' }
        ]}
      ]
    },
    developer: {
      titleKey: 'sidebar.developer.title',
      groups: [
        { titleKey: 'sidebar.developer.groups.setup', links: [
          { href: 'index.html', id: 'dev-index' },
          { href: 'installation.html', id: 'dev-installation' },
          { href: 'environment.html', id: 'dev-environment' },
          { href: 'running.html', id: 'dev-running' },
          { href: 'database.html', id: 'dev-database' }
        ]},
        { titleKey: 'sidebar.developer.groups.ops', links: [
          { href: 'backup-setup.html', id: 'dev-backup' },
          { href: 'seed-dummy.html', id: 'dev-seeder' },
          { href: 'permissions.html', id: 'dev-permissions' },
          { href: 'deployment.html', id: 'dev-deployment' }
        ]},
        { titleKey: 'sidebar.developer.groups.api', links: [
          { href: 'api-overview.html', id: 'dev-api-overview' },
          { href: 'api-auth.html', id: 'dev-api-auth' },
          { href: 'api-tickets.html', id: 'dev-api-tickets' },
          { href: 'api-admin.html', id: 'dev-api-admin' }
        ]}
      ]
    },
    contributor: {
      titleKey: 'sidebar.contributor.title',
      groups: [
        { titleKey: 'sidebar.contributor.groups.arch', links: [
          { href: 'index.html', id: 'contrib-index' },
          { href: 'architecture.html', id: 'contrib-architecture' },
          { href: 'project-structure.html', id: 'contrib-structure' },
          { href: 'core-modules.html', id: 'contrib-core' }
        ]},
        { titleKey: 'sidebar.contributor.groups.dev', links: [
          { href: 'creating-module.html', id: 'contrib-module' },
          { href: 'frontend-patterns.html', id: 'contrib-frontend' },
          { href: 'styling-theme.html', id: 'contrib-styling' },
          { href: 'database-models.html', id: 'contrib-models' },
          { href: 'auth-rbac-code.html', id: 'contrib-auth' }
        ]},
        { titleKey: 'sidebar.contributor.groups.contrib', links: [
          { href: 'testing-debugging.html', id: 'contrib-testing' },
          { href: 'contributing.html', id: 'contrib-contributing' }
        ]}
      ]
    }
  };

  function t(key, fallback) {
    if (window.MiminDocsI18n) return window.MiminDocsI18n.t(key, fallback);
    return fallback || key;
  }

  function linkLabel(section, linkId) {
    return t('sidebar.' + section + '.links.' + linkId, linkId);
  }

  function resolvePath(section, href) {
    var path = window.location.pathname.replace(/\\/g, '/');
    if (path.includes('/docs/' + section + '/')) return href;
    return section + '/' + href;
  }

  function buildSidebar(section) {
    var config = SIDEBAR_CONFIG[section];
    if (!config) return;
    var el = document.getElementById('vp-sidebar-nav');
    if (!el) return;

    var current = window.location.pathname.split('/').pop() || 'index.html';
    var html = '';

    config.groups.forEach(function (group) {
      html += '<div class="vp-sidebar-group">';
      html += '<div class="vp-sidebar-group-title">' + t(group.titleKey, group.titleKey) + '</div>';
      group.links.forEach(function (link) {
        var href = resolvePath(section, link.href);
        var active = current === link.href ? ' active' : '';
        html += '<a class="vp-sidebar-link' + active + '" href="' + href + '">' +
          linkLabel(section, link.id) + '</a>';
      });
      html += '</div>';
    });

    el.innerHTML = html;
  }

  function initNav() {
    var section = document.body.dataset.section;
    if (section) buildSidebar(section);

    document.querySelectorAll('.vp-nav-link').forEach(function (link) {
      var href = link.getAttribute('href');
      if (href && window.location.pathname.includes(href.replace('../', '').replace('index.html', ''))) {
        link.classList.add('active');
      }
    });

    var toggle = document.getElementById('vp-sidebar-toggle');
    var sidebar = document.getElementById('vp-sidebar');
    if (toggle && sidebar) {
      toggle.addEventListener('click', function () {
        sidebar.classList.toggle('open');
      });
    }
  }

  document.addEventListener('docs:locale-changed', function () {
    var section = document.body.dataset.section;
    if (section) buildSidebar(section);
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNav);
  } else {
    initNav();
  }
})();
