/** Shared nav/sidebar translations for all locales */
module.exports = {
  id: {
    nav: { user: 'Pengguna', developer: 'Developer', contributor: 'Kontributor' },
    common: { toggleSidebar: 'Buka/tutup sidebar', docsTitle: 'Dokumentasi MiminDesk' },
    sidebar: {
      user: {
        title: 'Panduan Pengguna',
        groups: { start: 'Memulai', daily: 'Penggunaan Harian', admin: 'Konsol Admin', help: 'Bantuan' },
        links: {
          'user-index': 'Pengenalan', 'user-installation': 'Instalasi', 'user-wizard': 'Wizard Setup',
          'user-login': 'Login & Registrasi', 'user-tickets': 'Manajemen Tiket', 'user-notifications': 'Notifikasi',
          'user-profile': 'Profil Akun', 'user-reports': 'Laporan Tiket', 'user-admin-overview': 'Gambaran Admin',
          'user-admin-users': 'Kelola Pengguna', 'user-admin-depts': 'Departemen', 'user-admin-rbac': 'Role & Hak Akses',
          'user-admin-canned': 'Balasan Cepat', 'user-admin-config': 'Konfigurasi Sistem', 'user-admin-update': 'Pembaruan Aplikasi', 'user-admin-backup': 'Backup Database',
          'user-admin-logs': 'Log Sistem', 'user-troubleshooting': 'Pemecahan Masalah'
        }
      },
      developer: {
        title: 'Panduan Developer',
        groups: { setup: 'Setup Teknis', ops: 'Operasional', api: 'Referensi API' },
        links: {
          'dev-index': 'Pengenalan', 'dev-installation': 'Instalasi & Build', 'dev-environment': 'Variabel Environment',
          'dev-running': 'Menjalankan Server', 'dev-database': 'Database & Skema', 'dev-backup': 'Backup & pg_dump',
          'dev-seeder': 'Seeder Data Dummy', 'dev-permissions': 'RBAC & Permission', 'dev-deployment': 'Deployment',
          'dev-api-overview': 'Gambaran API', 'dev-api-auth': 'API Auth & Pengguna', 'dev-api-tickets': 'API Tiket',
          'dev-api-admin': 'API Admin & Backup'
        }
      },
      contributor: {
        title: 'Panduan Kontributor',
        groups: { arch: 'Arsitektur', dev: 'Pengembangan', contrib: 'Kontribusi' },
        links: {
          'contrib-index': 'Pengenalan', 'contrib-architecture': 'Arsitektur Aplikasi', 'contrib-structure': 'Struktur Proyek',
          'contrib-core': 'Core & Middleware', 'contrib-module': 'Membuat Modul Baru', 'contrib-frontend': 'Pola Frontend',
          'contrib-styling': 'Styling & Theme', 'contrib-models': 'Model Database', 'contrib-auth': 'Auth & RBAC di Kode',
          'contrib-testing': 'Testing & Debugging', 'contrib-contributing': 'Cara Berkontribusi'
        }
      }
    }
  },
  en: {
    nav: { user: 'Users', developer: 'Developer', contributor: 'Contributor' },
    common: { toggleSidebar: 'Toggle sidebar', docsTitle: 'MiminDesk Docs' },
    sidebar: {
      user: {
        title: 'User Guide',
        groups: { start: 'Getting Started', daily: 'Daily Use', admin: 'Admin Console', help: 'Help' },
        links: {
          'user-index': 'Introduction', 'user-installation': 'Installation', 'user-wizard': 'Setup Wizard',
          'user-login': 'Login & Registration', 'user-tickets': 'Ticket Management', 'user-notifications': 'Notifications',
          'user-profile': 'Account Profile', 'user-reports': 'Ticket Reports', 'user-admin-overview': 'Admin Overview',
          'user-admin-users': 'Manage Users', 'user-admin-depts': 'Departments', 'user-admin-rbac': 'Roles & Permissions',
          'user-admin-canned': 'Canned Responses', 'user-admin-config': 'System Config', 'user-admin-update': 'App Update', 'user-admin-backup': 'Database Backup',
          'user-admin-logs': 'System Logs', 'user-troubleshooting': 'Troubleshooting'
        }
      },
      developer: {
        title: 'Developer Guide',
        groups: { setup: 'Technical Setup', ops: 'Operations', api: 'API Reference' },
        links: {
          'dev-index': 'Introduction', 'dev-installation': 'Installation & Build', 'dev-environment': 'Environment Variables',
          'dev-running': 'Running the Server', 'dev-database': 'Database & Schema', 'dev-backup': 'Backup & pg_dump',
          'dev-seeder': 'Dummy Data Seeder', 'dev-permissions': 'RBAC & Permissions', 'dev-deployment': 'Deployment',
          'dev-api-overview': 'API Overview', 'dev-api-auth': 'Auth & Users API', 'dev-api-tickets': 'Tickets API',
          'dev-api-admin': 'Admin & Backup API'
        }
      },
      contributor: {
        title: 'Contributor Guide',
        groups: { arch: 'Architecture', dev: 'Development', contrib: 'Contribution' },
        links: {
          'contrib-index': 'Introduction', 'contrib-architecture': 'Application Architecture', 'contrib-structure': 'Project Structure',
          'contrib-core': 'Core & Middleware', 'contrib-module': 'Creating a Module', 'contrib-frontend': 'Frontend Patterns',
          'contrib-styling': 'Styling & Theme', 'contrib-models': 'Database Models', 'contrib-auth': 'Auth & RBAC in Code',
          'contrib-testing': 'Testing & Debugging', 'contrib-contributing': 'How to Contribute'
        }
      }
    }
  },
  fr: {
    nav: { user: 'Utilisateurs', developer: 'Développeur', contributor: 'Contributeur' },
    common: { toggleSidebar: 'Basculer la barre latérale', docsTitle: 'Docs MiminDesk' },
    sidebar: {
      user: {
        title: 'Guide Utilisateur',
        groups: { start: 'Premiers pas', daily: 'Usage quotidien', admin: 'Console Admin', help: 'Aide' },
        links: {
          'user-index': 'Introduction', 'user-installation': 'Installation', 'user-wizard': 'Assistant de configuration',
          'user-login': 'Connexion & Inscription', 'user-tickets': 'Gestion des tickets', 'user-notifications': 'Notifications',
          'user-profile': 'Profil du compte', 'user-reports': 'Rapports de tickets', 'user-admin-overview': 'Vue Admin',
          'user-admin-users': 'Gérer les utilisateurs', 'user-admin-depts': 'Départements', 'user-admin-rbac': 'Rôles & Permissions',
          'user-admin-canned': 'Réponses prédéfinies', 'user-admin-config': 'Config système', 'user-admin-update': 'Mise à jour', 'user-admin-backup': 'Sauvegarde BDD',
          'user-admin-logs': 'Journaux système', 'user-troubleshooting': 'Dépannage'
        }
      },
      developer: {
        title: 'Guide Développeur',
        groups: { setup: 'Configuration technique', ops: 'Opérations', api: 'Référence API' },
        links: {
          'dev-index': 'Introduction', 'dev-installation': 'Installation & Build', 'dev-environment': 'Variables d\'environnement',
          'dev-running': 'Démarrer le serveur', 'dev-database': 'Base de données & Schéma', 'dev-backup': 'Sauvegarde & pg_dump',
          'dev-seeder': 'Générateur de données demo', 'dev-permissions': 'RBAC & Permissions', 'dev-deployment': 'Déploiement',
          'dev-api-overview': 'Vue d\'ensemble API', 'dev-api-auth': 'API Auth & Users', 'dev-api-tickets': 'API Tickets',
          'dev-api-admin': 'API Admin & Backup'
        }
      },
      contributor: {
        title: 'Guide Contributeur',
        groups: { arch: 'Architecture', dev: 'Développement', contrib: 'Contribution' },
        links: {
          'contrib-index': 'Introduction', 'contrib-architecture': 'Architecture applicative', 'contrib-structure': 'Structure du projet',
          'contrib-core': 'Core & Middleware', 'contrib-module': 'Créer un module', 'contrib-frontend': 'Patterns Frontend',
          'contrib-styling': 'Style & Thème', 'contrib-models': 'Modèles de base de données', 'contrib-auth': 'Auth & RBAC dans le code',
          'contrib-testing': 'Tests & Débogage', 'contrib-contributing': 'Comment contribuer'
        }
      }
    }
  },
  ja: {
    nav: { user: 'ユーザー', developer: '開発者', contributor: 'コントリビューター' },
    common: { toggleSidebar: 'サイドバーを切り替え', docsTitle: 'MiminDesk ドキュメント' },
    sidebar: {
      user: {
        title: 'ユーザーガイド',
        groups: { start: 'はじめに', daily: '日常使用', admin: '管理コンソール', help: 'ヘルプ' },
        links: {
          'user-index': '概要', 'user-installation': 'インストール', 'user-wizard': 'セットアップウィザード',
          'user-login': 'ログイン & 登録', 'user-tickets': 'チケット管理', 'user-notifications': '通知',
          'user-profile': 'アカウントプロフィール', 'user-reports': 'チケットレポート', 'user-admin-overview': '管理概要',
          'user-admin-users': 'ユーザー管理', 'user-admin-depts': '部門', 'user-admin-rbac': 'ロール & 権限',
          'user-admin-canned': '定型返信', 'user-admin-config': 'システム設定', 'user-admin-update': 'アプリ更新', 'user-admin-backup': 'DBバックアップ',
          'user-admin-logs': 'システムログ', 'user-troubleshooting': 'トラブルシューティング'
        }
      },
      developer: {
        title: '開発者ガイド',
        groups: { setup: '技術セットアップ', ops: '運用', api: 'APIリファレンス' },
        links: {
          'dev-index': '概要', 'dev-installation': 'インストール & ビルド', 'dev-environment': '環境変数',
          'dev-running': 'サーバー起動', 'dev-database': 'データベース & スキーマ', 'dev-backup': 'バックアップ & pg_dump',
          'dev-seeder': 'ダミーデータシーダー', 'dev-permissions': 'RBAC & 権限', 'dev-deployment': 'デプロイメント',
          'dev-api-overview': 'API概要', 'dev-api-auth': 'Auth & Users API', 'dev-api-tickets': 'Tickets API',
          'dev-api-admin': 'Admin & Backup API'
        }
      },
      contributor: {
        title: 'コントリビューターガイド',
        groups: { arch: 'アーキテクチャ', dev: '開発', contrib: '貢献' },
        links: {
          'contrib-index': '概要', 'contrib-architecture': 'アプリケーションアーキテクチャ', 'contrib-structure': 'プロジェクト構造',
          'contrib-core': 'Core & Middleware', 'contrib-module': 'モジュール作成', 'contrib-frontend': 'フロントエンドパターン',
          'contrib-styling': 'スタイリング & テーマ', 'contrib-models': 'データベースモデル', 'contrib-auth': 'コード内 Auth & RBAC',
          'contrib-testing': 'テスト & デバッグ', 'contrib-contributing': '貢献方法'
        }
      }
    }
  },
  zh: {
    nav: { user: '用户', developer: '开发者', contributor: '贡献者' },
    common: { toggleSidebar: '切换侧边栏', docsTitle: 'MiminDesk 文档' },
    sidebar: {
      user: {
        title: '用户指南',
        groups: { start: '入门', daily: '日常使用', admin: '管理控制台', help: '帮助' },
        links: {
          'user-index': '介绍', 'user-installation': '安装', 'user-wizard': '设置向导',
          'user-login': '登录 & 注册', 'user-tickets': '工单管理', 'user-notifications': '通知',
          'user-profile': '账户资料', 'user-reports': '工单报告', 'user-admin-overview': '管理概览',
          'user-admin-users': '用户管理', 'user-admin-depts': '部门', 'user-admin-rbac': '角色 & 权限',
          'user-admin-canned': '预设回复', 'user-admin-config': '系统配置', 'user-admin-update': '应用更新', 'user-admin-backup': '数据库备份',
          'user-admin-logs': '系统日志', 'user-troubleshooting': '故障排除'
        }
      },
      developer: {
        title: '开发者指南',
        groups: { setup: '技术设置', ops: '运维', api: 'API 参考' },
        links: {
          'dev-index': '介绍', 'dev-installation': '安装 & 构建', 'dev-environment': '环境变量',
          'dev-running': '运行服务器', 'dev-database': '数据库 & 架构', 'dev-backup': '备份 & pg_dump',
          'dev-seeder': '虚拟数据生成器', 'dev-permissions': 'RBAC & 权限', 'dev-deployment': '部署',
          'dev-api-overview': 'API 概览', 'dev-api-auth': 'Auth & Users API', 'dev-api-tickets': 'Tickets API',
          'dev-api-admin': 'Admin & Backup API'
        }
      },
      contributor: {
        title: '贡献者指南',
        groups: { arch: '架构', dev: '开发', contrib: '贡献' },
        links: {
          'contrib-index': '介绍', 'contrib-architecture': '应用架构', 'contrib-structure': '项目结构',
          'contrib-core': 'Core & Middleware', 'contrib-module': '创建模块', 'contrib-frontend': '前端模式',
          'contrib-styling': '样式 & 主题', 'contrib-models': '数据库模型', 'contrib-auth': '代码中的 Auth & RBAC',
          'contrib-testing': '测试 & 调试', 'contrib-contributing': '如何贡献'
        }
      }
    }
  },
  ru: {
    nav: { user: 'Пользователи', developer: 'Разработчик', contributor: 'Участник' },
    common: { toggleSidebar: 'Переключить боковую панель', docsTitle: 'Документация MiminDesk' },
    sidebar: {
      user: {
        title: 'Руководство пользователя',
        groups: { start: 'Начало работы', daily: 'Ежедневное использование', admin: 'Консоль администратора', help: 'Помощь' },
        links: {
          'user-index': 'Введение', 'user-installation': 'Установка', 'user-wizard': 'Мастер настройки',
          'user-login': 'Вход & Регистрация', 'user-tickets': 'Управление тикетами', 'user-notifications': 'Уведомления',
          'user-profile': 'Профиль аккаунта', 'user-reports': 'Отчёты по тикетам', 'user-admin-overview': 'Обзор админки',
          'user-admin-users': 'Управление пользователями', 'user-admin-depts': 'Отделы', 'user-admin-rbac': 'Роли & Права',
          'user-admin-canned': 'Шаблоны ответов', 'user-admin-config': 'Конфигурация системы', 'user-admin-update': 'Обновление приложения', 'user-admin-backup': 'Резервное копирование БД',
          'user-admin-logs': 'Системные логи', 'user-troubleshooting': 'Устранение неполадок'
        }
      },
      developer: {
        title: 'Руководство разработчика',
        groups: { setup: 'Техническая настройка', ops: 'Эксплуатация', api: 'Справочник API' },
        links: {
          'dev-index': 'Введение', 'dev-installation': 'Установка & Сборка', 'dev-environment': 'Переменные окружения',
          'dev-running': 'Запуск сервера', 'dev-database': 'База данных & Схема', 'dev-backup': 'Резервное копирование & pg_dump',
          'dev-seeder': 'Генератор тестовых данных', 'dev-permissions': 'RBAC & Права', 'dev-deployment': 'Развёртывание',
          'dev-api-overview': 'Обзор API', 'dev-api-auth': 'Auth & Users API', 'dev-api-tickets': 'Tickets API',
          'dev-api-admin': 'Admin & Backup API'
        }
      },
      contributor: {
        title: 'Руководство участника',
        groups: { arch: 'Архитектура', dev: 'Разработка', contrib: 'Участие' },
        links: {
          'contrib-index': 'Введение', 'contrib-architecture': 'Архитектура приложения', 'contrib-structure': 'Структура проекта',
          'contrib-core': 'Core & Middleware', 'contrib-module': 'Создание модуля', 'contrib-frontend': 'Паттерны Frontend',
          'contrib-styling': 'Стили & Тема', 'contrib-models': 'Модели базы данных', 'contrib-auth': 'Auth & RBAC в коде',
          'contrib-testing': 'Тестирование & Отладка', 'contrib-contributing': 'Как внести вклад'
        }
      }
    }
  }
};
