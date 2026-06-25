(function () {
  var STORAGE_KEY = 'mimindesk-docs-lang';
  var DEFAULT_LANG = 'en';

  var LANGUAGES = [
    { code: 'en', label: 'English', flag: '🇬🇧' },
    { code: 'fr', label: 'Français', flag: '🇫🇷' },
    { code: 'ja', label: '日本語', flag: '🇯🇵' },
    { code: 'zh', label: '中文', flag: '🇨🇳' },
    { code: 'ru', label: 'Русский', flag: '🇷🇺' },
    { code: 'id', label: 'Indonesia', flag: '🇮🇩' }
  ];

  var PAGE_MAP = {
    'index.html': 'home',
    'user/index.html': 'user-index',
    'user/installation.html': 'user-installation',
    'user/wizard-setup.html': 'user-wizard',
    'user/login-register.html': 'user-login',
    'user/tickets.html': 'user-tickets',
    'user/notifications.html': 'user-notifications',
    'user/profile.html': 'user-profile',
    'user/reports.html': 'user-reports',
    'user/admin-overview.html': 'user-admin-overview',
    'user/admin-users.html': 'user-admin-users',
    'user/admin-departments.html': 'user-admin-depts',
    'user/admin-rbac.html': 'user-admin-rbac',
    'user/admin-canned.html': 'user-admin-canned',
    'user/admin-config.html': 'user-admin-config',
    'user/admin-update.html': 'user-admin-update',
    'user/admin-backup.html': 'user-admin-backup',
    'user/admin-logs.html': 'user-admin-logs',
    'user/troubleshooting.html': 'user-troubleshooting',
    'developer/index.html': 'dev-index',
    'developer/installation.html': 'dev-installation',
    'developer/environment.html': 'dev-environment',
    'developer/running.html': 'dev-running',
    'developer/database.html': 'dev-database',
    'developer/backup-setup.html': 'dev-backup',
    'developer/seed-dummy.html': 'dev-seeder',
    'developer/permissions.html': 'dev-permissions',
    'developer/deployment.html': 'dev-deployment',
    'developer/api-overview.html': 'dev-api-overview',
    'developer/api-auth.html': 'dev-api-auth',
    'developer/api-tickets.html': 'dev-api-tickets',
    'developer/api-admin.html': 'dev-api-admin',
    'contributor/index.html': 'contrib-index',
    'contributor/architecture.html': 'contrib-architecture',
    'contributor/project-structure.html': 'contrib-structure',
    'contributor/core-modules.html': 'contrib-core',
    'contributor/creating-module.html': 'contrib-module',
    'contributor/frontend-patterns.html': 'contrib-frontend',
    'contributor/styling-theme.html': 'contrib-styling',
    'contributor/database-models.html': 'contrib-models',
    'contributor/auth-rbac-code.html': 'contrib-auth',
    'contributor/testing-debugging.html': 'contrib-testing',
    'contributor/contributing.html': 'contrib-contributing'
  };

  var cache = {};
  var currentLang = localStorage.getItem(STORAGE_KEY) || DEFAULT_LANG;

  function assetBase() {
    var path = window.location.pathname.replace(/\\/g, '/');
    if (path.includes('/user/') || path.includes('/developer/') || path.includes('/contributor/')) {
      return '../assets/';
    }
    return 'assets/';
  }

  function getPageId() {
    if (document.body.dataset.pageId) return document.body.dataset.pageId;
    var path = window.location.pathname.replace(/\\/g, '/');
    var docsIdx = path.indexOf('/docs/');
    var rel = docsIdx >= 0 ? path.slice(docsIdx + 6) : path.split('/').slice(-2).join('/');
    if (rel === '' || rel.endsWith('/')) rel = 'index.html';
    if (rel === 'index.html' || rel.endsWith('/index.html') && !rel.includes('/user/') && !rel.includes('/developer/') && !rel.includes('/contributor/')) {
      if (path.includes('/user/')) return PAGE_MAP['user/index.html'];
      if (path.includes('/developer/')) return PAGE_MAP['developer/index.html'];
      if (path.includes('/contributor/')) return PAGE_MAP['contributor/index.html'];
      return 'home';
    }
    for (var key in PAGE_MAP) {
      if (path.endsWith(key) || path.endsWith('/' + key.split('/').pop())) {
        if (key.includes('/')) {
          var section = key.split('/')[0];
          if (path.includes('/' + section + '/')) return PAGE_MAP[key];
        }
      }
    }
    var file = path.split('/').pop() || 'index.html';
    var section = 'user';
    if (path.includes('/developer/')) section = 'developer';
    else if (path.includes('/contributor/')) section = 'contributor';
    else if (!path.includes('/user/') && file === 'index.html') return 'home';
    var lookup = section + '/' + file;
    return PAGE_MAP[lookup] || 'home';
  }

  function t(key, fallback) {
    if (!cache[currentLang]) return fallback || key;
    var parts = key.split('.');
    var val = cache[currentLang];
    for (var i = 0; i < parts.length; i++) {
      if (val == null) return fallback || key;
      val = val[parts[i]];
    }
    return val != null ? val : (fallback || key);
  }

  function loadLocale(lang) {
    if (cache[lang]) return Promise.resolve(cache[lang]);

    var url = assetBase() + 'i18n/' + lang + '.json';

    return fetch(url)
      .then(function (r) {
        if (!r.ok) throw new Error('Locale not found: ' + lang);
        return r.json();
      })
      .then(function (data) {
        cache[lang] = data;
        return data;
      })
      .catch(function () {
        return loadLocaleScript(lang);
      });
  }

  function loadLocaleScript(lang) {
    return new Promise(function (resolve, reject) {
      if (cache[lang]) return resolve(cache[lang]);
      var existing = document.getElementById('locale-script-' + lang);
      if (existing) {
        existing.addEventListener('load', function () {
          resolve(cache[lang] || window['__LOCALE_' + lang]);
        });
        return;
      }
      var script = document.createElement('script');
      script.id = 'locale-script-' + lang;
      script.src = assetBase() + 'i18n/' + lang + '.js';
      script.onload = function () {
        var data = window['__LOCALE_' + lang];
        if (data) {
          cache[lang] = data;
          delete window['__LOCALE_' + lang];
          resolve(data);
        } else {
          reject(new Error('Locale script empty: ' + lang));
        }
      };
      script.onerror = function () { reject(new Error('Locale load failed: ' + lang)); };
      document.head.appendChild(script);
    });
  }

  function applyCommon(locale) {
    document.documentElement.lang = currentLang;

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      var val = t(key, null);
      if (val == null) return;
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
        el.placeholder = val;
      } else {
        el.textContent = val;
      }
    });

    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-html');
      var val = t(key, null);
      if (val != null) el.innerHTML = val;
    });

    document.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      var key = el.getAttribute('data-i18n-title');
      var val = t(key, null);
      if (val != null) el.setAttribute('title', val);
    });

    if (locale.pages) {
      var pageId = getPageId();
      var page = locale.pages[pageId];
      if (page) {
        if (page.title) document.title = page.title;
        var main = document.getElementById('vp-i18n-content');
        if (main && page.content) main.innerHTML = page.content;
      }
    }

    var toggle = document.getElementById('vp-sidebar-toggle');
    if (toggle) toggle.setAttribute('aria-label', t('common.toggleSidebar', 'Toggle sidebar'));

    updateLangSwitcher();
    document.dispatchEvent(new CustomEvent('docs:locale-changed', { detail: { lang: currentLang } }));
  }

  function updateLangSwitcher() {
    var btn = document.getElementById('vp-lang-btn');
    var menu = document.getElementById('vp-lang-menu');
    if (!btn || !menu) return;
    var cur = LANGUAGES.find(function (l) { return l.code === currentLang; }) || LANGUAGES[0];
    btn.innerHTML = cur.flag + ' ' + cur.label + ' <span class="vp-lang-caret">▾</span>';
    menu.innerHTML = LANGUAGES.map(function (l) {
      return '<button type="button" class="vp-lang-option' + (l.code === currentLang ? ' active' : '') +
        '" data-lang="' + l.code + '">' + l.flag + ' ' + l.label + '</button>';
    }).join('');
  }

  function injectLangSwitcher() {
    var navInner = document.querySelector('.vp-nav-inner');
    if (!navInner || document.getElementById('vp-lang-switcher')) return;

    var wrap = document.createElement('div');
    wrap.className = 'vp-lang-switcher';
    wrap.id = 'vp-lang-switcher';
    wrap.innerHTML =
      '<button type="button" class="vp-lang-btn" id="vp-lang-btn" aria-haspopup="listbox" aria-expanded="false"></button>' +
      '<div class="vp-lang-menu" id="vp-lang-menu" role="listbox"></div>';

    var navLinks = navInner.querySelector('.vp-nav-links');
    if (navLinks) navInner.insertBefore(wrap, navLinks);
    else navInner.appendChild(wrap);

    var btn = document.getElementById('vp-lang-btn');
    var menu = document.getElementById('vp-lang-menu');

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = menu.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    menu.addEventListener('click', function (e) {
      var opt = e.target.closest('[data-lang]');
      if (!opt) return;
      setLanguage(opt.getAttribute('data-lang'));
      menu.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    });

    document.addEventListener('click', function () {
      menu.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    });
  }

  function setLanguage(lang) {
    if (!LANGUAGES.some(function (l) { return l.code === lang; })) return;
    currentLang = lang;
    localStorage.setItem(STORAGE_KEY, lang);
    loadLocale(lang).then(function (locale) {
      applyCommon(locale);
    }).catch(function () {
      if (lang !== DEFAULT_LANG) setLanguage(DEFAULT_LANG);
    });
  }

  function init() {
    injectLangSwitcher();
    setLanguage(currentLang);
  }

  window.MiminDocsI18n = {
    t: t,
    getLang: function () { return currentLang; },
    setLanguage: setLanguage,
    LANGUAGES: LANGUAGES
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
