#!/usr/bin/env node
/**
 * Generates en, fr, ja, zh, ru locale files from id.json
 * Run: node docs/scripts/generate-locales.js
 */
const fs = require('fs');
const path = require('path');

const I18N_DIR = path.join(__dirname, '../assets/i18n');
const id = JSON.parse(fs.readFileSync(path.join(I18N_DIR, 'id.json'), 'utf8'));

const COMMON = {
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
          'user-admin-canned': 'Canned Responses', 'user-admin-config': 'System Config', 'user-admin-backup': 'Database Backup',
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
          'user-admin-canned': 'Réponses prédéfinies', 'user-admin-config': 'Config système', 'user-admin-backup': 'Sauvegarde BDD',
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
          'user-admin-canned': '定型返信', 'user-admin-config': 'システム設定', 'user-admin-backup': 'DBバックアップ',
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
          'user-admin-canned': '预设回复', 'user-admin-config': '系统配置', 'user-admin-backup': '数据库备份',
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
          'user-admin-canned': 'Шаблоны ответов', 'user-admin-config': 'Конфигурация системы', 'user-admin-backup': 'Резервное копирование БД',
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

// Page title translations
const TITLES = {
  en: {
    home: 'MiminDesk Documentation',
    'user-index': 'Introduction — MiminDesk Docs', 'user-installation': 'Installation — MiminDesk Docs',
    'user-wizard': 'Setup Wizard — MiminDesk Docs', 'user-login': 'Login & Registration — MiminDesk Docs',
    'user-tickets': 'Ticket Management — MiminDesk Docs', 'user-notifications': 'Notifications — MiminDesk Docs',
    'user-profile': 'Account Profile — MiminDesk Docs', 'user-reports': 'Ticket Reports — MiminDesk Docs',
    'user-admin-overview': 'Admin Overview — MiminDesk Docs', 'user-admin-users': 'Manage Users — MiminDesk Docs',
    'user-admin-depts': 'Departments — MiminDesk Docs', 'user-admin-rbac': 'Roles & Permissions — MiminDesk Docs',
    'user-admin-canned': 'Canned Responses — MiminDesk Docs', 'user-admin-config': 'System Config — MiminDesk Docs',
    'user-admin-backup': 'Database Backup — MiminDesk Docs', 'user-admin-logs': 'System Logs — MiminDesk Docs',
    'user-troubleshooting': 'Troubleshooting — MiminDesk Docs',
    'dev-index': 'Developer Introduction — MiminDesk Docs', 'dev-installation': 'Installation & Build — MiminDesk Docs',
    'dev-environment': 'Environment Variables — MiminDesk Docs', 'dev-running': 'Running the Server — MiminDesk Docs',
    'dev-database': 'Database & Schema — MiminDesk Docs', 'dev-backup': 'Backup & pg_dump — MiminDesk Docs',
    'dev-seeder': 'Dummy Data Seeder — MiminDesk Docs', 'dev-permissions': 'RBAC & Permissions — MiminDesk Docs',
    'dev-deployment': 'Deployment — MiminDesk Docs', 'dev-api-overview': 'API Overview — MiminDesk Docs',
    'dev-api-auth': 'Auth & Users API — MiminDesk Docs', 'dev-api-tickets': 'Tickets API — MiminDesk Docs',
    'dev-api-admin': 'Admin & Backup API — MiminDesk Docs',
    'contrib-index': 'Contributor Introduction — MiminDesk Docs', 'contrib-architecture': 'Application Architecture — MiminDesk Docs',
    'contrib-structure': 'Project Structure — MiminDesk Docs', 'contrib-core': 'Core & Middleware — MiminDesk Docs',
    'contrib-module': 'Creating a Module — MiminDesk Docs', 'contrib-frontend': 'Frontend Patterns — MiminDesk Docs',
    'contrib-styling': 'Styling & Theme — MiminDesk Docs', 'contrib-models': 'Database Models — MiminDesk Docs',
    'contrib-auth': 'Auth & RBAC in Code — MiminDesk Docs', 'contrib-testing': 'Testing & Debugging — MiminDesk Docs',
    'contrib-contributing': 'How to Contribute — MiminDesk Docs'
  },
  fr: {
    home: 'Documentation MiminDesk',
    'user-index': 'Introduction — Docs MiminDesk', 'user-installation': 'Installation — Docs MiminDesk',
    'user-wizard': 'Assistant de configuration — Docs MiminDesk', 'user-login': 'Connexion & Inscription — Docs MiminDesk',
    'user-tickets': 'Gestion des tickets — Docs MiminDesk', 'user-notifications': 'Notifications — Docs MiminDesk',
    'user-profile': 'Profil du compte — Docs MiminDesk', 'user-reports': 'Rapports de tickets — Docs MiminDesk',
    'user-admin-overview': 'Vue Admin — Docs MiminDesk', 'user-admin-users': 'Gérer les utilisateurs — Docs MiminDesk',
    'user-admin-depts': 'Départements — Docs MiminDesk', 'user-admin-rbac': 'Rôles & Permissions — Docs MiminDesk',
    'user-admin-canned': 'Réponses prédéfinies — Docs MiminDesk', 'user-admin-config': 'Config système — Docs MiminDesk',
    'user-admin-backup': 'Sauvegarde BDD — Docs MiminDesk', 'user-admin-logs': 'Journaux système — Docs MiminDesk',
    'user-troubleshooting': 'Dépannage — Docs MiminDesk',
    'dev-index': 'Introduction Développeur — Docs MiminDesk', 'dev-installation': 'Installation & Build — Docs MiminDesk',
    'dev-environment': 'Variables d\'environnement — Docs MiminDesk', 'dev-running': 'Démarrer le serveur — Docs MiminDesk',
    'dev-database': 'Base de données & Schéma — Docs MiminDesk', 'dev-backup': 'Sauvegarde & pg_dump — Docs MiminDesk',
    'dev-seeder': 'Générateur de données demo — Docs MiminDesk', 'dev-permissions': 'RBAC & Permissions — Docs MiminDesk',
    'dev-deployment': 'Déploiement — Docs MiminDesk', 'dev-api-overview': 'Vue d\'ensemble API — Docs MiminDesk',
    'dev-api-auth': 'API Auth & Users — Docs MiminDesk', 'dev-api-tickets': 'API Tickets — Docs MiminDesk',
    'dev-api-admin': 'API Admin & Backup — Docs MiminDesk',
    'contrib-index': 'Introduction Contributeur — Docs MiminDesk', 'contrib-architecture': 'Architecture applicative — Docs MiminDesk',
    'contrib-structure': 'Structure du projet — Docs MiminDesk', 'contrib-core': 'Core & Middleware — Docs MiminDesk',
    'contrib-module': 'Créer un module — Docs MiminDesk', 'contrib-frontend': 'Patterns Frontend — Docs MiminDesk',
    'contrib-styling': 'Style & Thème — Docs MiminDesk', 'contrib-models': 'Modèles de base de données — Docs MiminDesk',
    'contrib-auth': 'Auth & RBAC dans le code — Docs MiminDesk', 'contrib-testing': 'Tests & Débogage — Docs MiminDesk',
    'contrib-contributing': 'Comment contribuer — Docs MiminDesk'
  },
  ja: {
    home: 'MiminDesk ドキュメント',
    'user-index': '概要 — MiminDesk ドキュメント', 'user-installation': 'インストール — MiminDesk ドキュメント',
    'user-wizard': 'セットアップウィザード — MiminDesk ドキュメント', 'user-login': 'ログイン & 登録 — MiminDesk ドキュメント',
    'user-tickets': 'チケット管理 — MiminDesk ドキュメント', 'user-notifications': '通知 — MiminDesk ドキュメント',
    'user-profile': 'アカウントプロフィール — MiminDesk ドキュメント', 'user-reports': 'チケットレポート — MiminDesk ドキュメント',
    'user-admin-overview': '管理概要 — MiminDesk ドキュメント', 'user-admin-users': 'ユーザー管理 — MiminDesk ドキュメント',
    'user-admin-depts': '部門 — MiminDesk ドキュメント', 'user-admin-rbac': 'ロール & 権限 — MiminDesk ドキュメント',
    'user-admin-canned': '定型返信 — MiminDesk ドキュメント', 'user-admin-config': 'システム設定 — MiminDesk ドキュメント',
    'user-admin-backup': 'DBバックアップ — MiminDesk ドキュメント', 'user-admin-logs': 'システムログ — MiminDesk ドキュメント',
    'user-troubleshooting': 'トラブルシューティング — MiminDesk ドキュメント',
    'dev-index': '開発者概要 — MiminDesk ドキュメント', 'dev-installation': 'インストール & ビルド — MiminDesk ドキュメント',
    'dev-environment': '環境変数 — MiminDesk ドキュメント', 'dev-running': 'サーバー起動 — MiminDesk ドキュメント',
    'dev-database': 'データベース & スキーマ — MiminDesk ドキュメント', 'dev-backup': 'バックアップ & pg_dump — MiminDesk ドキュメント',
    'dev-seeder': 'ダミーデータシーダー — MiminDesk ドキュメント', 'dev-permissions': 'RBAC & 権限 — MiminDesk ドキュメント',
    'dev-deployment': 'デプロイメント — MiminDesk ドキュメント', 'dev-api-overview': 'API概要 — MiminDesk ドキュメント',
    'dev-api-auth': 'Auth & Users API — MiminDesk ドキュメント', 'dev-api-tickets': 'Tickets API — MiminDesk ドキュメント',
    'dev-api-admin': 'Admin & Backup API — MiminDesk ドキュメント',
    'contrib-index': 'コントリビューター概要 — MiminDesk ドキュメント', 'contrib-architecture': 'アプリケーションアーキテクチャ — MiminDesk ドキュメント',
    'contrib-structure': 'プロジェクト構造 — MiminDesk ドキュメント', 'contrib-core': 'Core & Middleware — MiminDesk ドキュメント',
    'contrib-module': 'モジュール作成 — MiminDesk ドキュメント', 'contrib-frontend': 'フロントエンドパターン — MiminDesk ドキュメント',
    'contrib-styling': 'スタイリング & テーマ — MiminDesk ドキュメント', 'contrib-models': 'データベースモデル — MiminDesk ドキュメント',
    'contrib-auth': 'コード内 Auth & RBAC — MiminDesk ドキュメント', 'contrib-testing': 'テスト & デバッグ — MiminDesk ドキュメント',
    'contrib-contributing': '貢献方法 — MiminDesk ドキュメント'
  },
  zh: {
    home: 'MiminDesk 文档',
    'user-index': '介绍 — MiminDesk 文档', 'user-installation': '安装 — MiminDesk 文档',
    'user-wizard': '设置向导 — MiminDesk 文档', 'user-login': '登录 & 注册 — MiminDesk 文档',
    'user-tickets': '工单管理 — MiminDesk 文档', 'user-notifications': '通知 — MiminDesk 文档',
    'user-profile': '账户资料 — MiminDesk 文档', 'user-reports': '工单报告 — MiminDesk 文档',
    'user-admin-overview': '管理概览 — MiminDesk 文档', 'user-admin-users': '用户管理 — MiminDesk 文档',
    'user-admin-depts': '部门 — MiminDesk 文档', 'user-admin-rbac': '角色 & 权限 — MiminDesk 文档',
    'user-admin-canned': '预设回复 — MiminDesk 文档', 'user-admin-config': '系统配置 — MiminDesk 文档',
    'user-admin-backup': '数据库备份 — MiminDesk 文档', 'user-admin-logs': '系统日志 — MiminDesk 文档',
    'user-troubleshooting': '故障排除 — MiminDesk 文档',
    'dev-index': '开发者介绍 — MiminDesk 文档', 'dev-installation': '安装 & 构建 — MiminDesk 文档',
    'dev-environment': '环境变量 — MiminDesk 文档', 'dev-running': '运行服务器 — MiminDesk 文档',
    'dev-database': '数据库 & 架构 — MiminDesk 文档', 'dev-backup': '备份 & pg_dump — MiminDesk 文档',
    'dev-seeder': '虚拟数据生成器 — MiminDesk 文档', 'dev-permissions': 'RBAC & 权限 — MiminDesk 文档',
    'dev-deployment': '部署 — MiminDesk 文档', 'dev-api-overview': 'API 概览 — MiminDesk 文档',
    'dev-api-auth': 'Auth & Users API — MiminDesk 文档', 'dev-api-tickets': 'Tickets API — MiminDesk 文档',
    'dev-api-admin': 'Admin & Backup API — MiminDesk 文档',
    'contrib-index': '贡献者介绍 — MiminDesk 文档', 'contrib-architecture': '应用架构 — MiminDesk 文档',
    'contrib-structure': '项目结构 — MiminDesk 文档', 'contrib-core': 'Core & Middleware — MiminDesk 文档',
    'contrib-module': '创建模块 — MiminDesk 文档', 'contrib-frontend': '前端模式 — MiminDesk 文档',
    'contrib-styling': '样式 & 主题 — MiminDesk 文档', 'contrib-models': '数据库模型 — MiminDesk 文档',
    'contrib-auth': '代码中的 Auth & RBAC — MiminDesk 文档', 'contrib-testing': '测试 & 调试 — MiminDesk 文档',
    'contrib-contributing': '如何贡献 — MiminDesk 文档'
  },
  ru: {
    home: 'Документация MiminDesk',
    'user-index': 'Введение — Документация MiminDesk', 'user-installation': 'Установка — Документация MiminDesk',
    'user-wizard': 'Мастер настройки — Документация MiminDesk', 'user-login': 'Вход & Регистрация — Документация MiminDesk',
    'user-tickets': 'Управление тикетами — Документация MiminDesk', 'user-notifications': 'Уведомления — Документация MiminDesk',
    'user-profile': 'Профиль аккаунта — Документация MiminDesk', 'user-reports': 'Отчёты по тикетам — Документация MiminDesk',
    'user-admin-overview': 'Обзор админки — Документация MiminDesk', 'user-admin-users': 'Управление пользователями — Документация MiminDesk',
    'user-admin-depts': 'Отделы — Документация MiminDesk', 'user-admin-rbac': 'Роли & Права — Документация MiminDesk',
    'user-admin-canned': 'Шаблоны ответов — Документация MiminDesk', 'user-admin-config': 'Конфигурация системы — Документация MiminDesk',
    'user-admin-backup': 'Резервное копирование БД — Документация MiminDesk', 'user-admin-logs': 'Системные логи — Документация MiminDesk',
    'user-troubleshooting': 'Устранение неполадок — Документация MiminDesk',
    'dev-index': 'Введение для разработчиков — Документация MiminDesk', 'dev-installation': 'Установка & Сборка — Документация MiminDesk',
    'dev-environment': 'Переменные окружения — Документация MiminDesk', 'dev-running': 'Запуск сервера — Документация MiminDesk',
    'dev-database': 'База данных & Схема — Документация MiminDesk', 'dev-backup': 'Резервное копирование & pg_dump — Документация MiminDesk',
    'dev-seeder': 'Генератор тестовых данных — Документация MiminDesk', 'dev-permissions': 'RBAC & Права — Документация MiminDesk',
    'dev-deployment': 'Развёртывание — Документация MiminDesk', 'dev-api-overview': 'Обзор API — Документация MiminDesk',
    'dev-api-auth': 'Auth & Users API — Документация MiminDesk', 'dev-api-tickets': 'Tickets API — Документация MiminDesk',
    'dev-api-admin': 'Admin & Backup API — Документация MiminDesk',
    'contrib-index': 'Введение для участников — Документация MiminDesk', 'contrib-architecture': 'Архитектура приложения — Документация MiminDesk',
    'contrib-structure': 'Структура проекта — Документация MiminDesk', 'contrib-core': 'Core & Middleware — Документация MiminDesk',
    'contrib-module': 'Создание модуля — Документация MiminDesk', 'contrib-frontend': 'Паттерны Frontend — Документация MiminDesk',
    'contrib-styling': 'Стили & Тема — Документация MiminDesk', 'contrib-models': 'Модели базы данных — Документация MiminDesk',
    'contrib-auth': 'Auth & RBAC в коде — Документация MiminDesk', 'contrib-testing': 'Тестирование & Отладка — Документация MiminDesk',
    'contrib-contributing': 'Как внести вклад — Документация MiminDesk'
  }
};

// Load phrase maps from external file
const maps = require('./phrase-maps');

function applyMap(text, map) {
  let result = text;
  for (const [from, to] of map) {
    if (from && to !== undefined) result = result.split(from).join(to);
  }
  return result;
}

/** Translate only human-readable text nodes, preserve HTML tags/attributes/code */
function translateHtml(html, map) {
  return html.replace(/>([^<]+)</g, function (match, text) {
    if (!text.trim()) return match;
    return '>' + applyMap(text, map) + '<';
  });
}

function translateContent(html, lang) {
  let text = translateHtml(html, maps.idToEn);
  if (lang === 'en') return text;
  const langMap = maps.enToLang[lang];
  if (langMap) text = translateHtml(text, langMap);
  return text;
}

function buildLocale(lang) {
  const locale = {
    nav: COMMON[lang].nav,
    common: COMMON[lang].common,
    sidebar: COMMON[lang].sidebar,
    pages: {}
  };
  for (const [pageId, page] of Object.entries(id.pages)) {
    locale.pages[pageId] = {
      title: TITLES[lang][pageId] || page.title,
      content: translateContent(page.content, lang)
    };
  }
  return locale;
}

for (const lang of ['en', 'fr', 'ja', 'zh', 'ru']) {
  const locale = buildLocale(lang);
  const outPath = path.join(I18N_DIR, lang + '.json');
  fs.writeFileSync(outPath, JSON.stringify(locale));
  const size = fs.statSync(outPath).size;
  console.log('Wrote', lang + '.json', '(' + Math.round(size / 1024) + ' KB)');
}

console.log('Done. 5 locale files generated.');

// Also write .js fallbacks for file:// protocol
require('./json-to-js-locales');
