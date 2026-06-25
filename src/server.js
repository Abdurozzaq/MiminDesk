const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const dotenv = require('dotenv');
const expressLayouts = require('express-ejs-layouts');

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const { renderPage } = require('./core/pageRenderer');
const { authMiddleware, checkPermission } = require('./core/authMiddleware');

// 1. Bootstrapping Check (Anti-Override Rule - validated once at startup)
const validateCoreModules = require('./core/fileValidator');
validateCoreModules([
    'src/config/database.js',
    'src/modules/products/productService.js'
]);

// Database state
const { dbState } = require('./config/database');

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(expressLayouts);
app.set('layout', false);

// Middlewares
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Serve static assets before wizard gate (otherwise /js/*.js gets HTML redirect)
app.use(express.static(path.join(__dirname, 'public')));

// Global Wizard Redirection Middleware
const wizardMiddleware = require('./core/wizardMiddleware');
app.use(wizardMiddleware);

// 2. Register Module API Routes
const wizardRoutes = require('./modules/wizard/wizardRoutes');
const authRoutes = require('./modules/auth/authRoutes');
const productRoutes = require('./modules/products/productRoutes');
const ticketsRoutes = require('./modules/tickets/ticketsRoutes');
const cannedRoutes = require('./modules/canned/cannedRoutes');
const backupRoutes = require('./modules/backup/backupRoutes');
const adminLogsRoutes = require('./modules/adminLogs/adminLogsRoutes');
const updateRoutes = require('./modules/update/updateRoutes');
const { initBackupScheduler } = require('./modules/backup/backupScheduler');
const systemLogService = require('./modules/adminLogs/systemLogService');

app.use('/api/wizard', wizardRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/canned-responses', cannedRoutes);
app.use('/api/backup', backupRoutes);
app.use('/api/admin/logs', adminLogsRoutes);
app.use('/api/update', updateRoutes);

// 3. Frontend EJS Pages
app.get('/wizard', (req, res) => {
    if (dbState.isConnected && dbState.isInitialized) {
        return res.redirect('/login');
    }
    renderPage(res, 'wizard', {
        layout: 'layouts/minimal',
        title: 'MiminDesk | First-Time Setup',
        bodyClass: 'min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950',
        pageScripts: ['/js/pages/wizard.js']
    });
});

app.get('/login', (req, res) => {
    renderPage(res, 'login', {
        layout: 'layouts/minimal',
        title: 'MiminDesk | Sign In',
        extraCss: ['/css/auth.css'],
        pageScripts: ['/js/pages/login.js']
    });
});

app.get('/register', (req, res) => {
    renderPage(res, 'register', {
        layout: 'layouts/minimal',
        title: 'MiminDesk | Create Account',
        extraCss: ['/css/auth.css'],
        pageScripts: ['/js/pages/register.js']
    });
});

app.get('/tickets', (req, res) => {
    renderPage(res, 'tickets', {
        layout: 'layouts/workspace',
        title: 'Enterprise Helpdesk | Workspace',
        workspaceMode: 'tabs',
        showNotifications: true,
        pageScripts: ['/js/pages/tickets.js']
    });
});

app.get('/reports', authMiddleware, checkPermission('view_ticket_reports'), (req, res) => {
    renderPage(res, 'reports', {
        layout: 'layouts/workspace',
        title: 'Enterprise Helpdesk | Ticket Reports',
        workspaceMode: 'links',
        activeNav: 'reports',
        topbarLabel: 'Ticket Reports',
        pageScripts: ['/js/pages/reports.js']
    });
});

app.get('/tickets/:id', (req, res) => {
    renderPage(res, 'ticket-detail', {
        layout: 'layouts/workspace',
        title: 'Enterprise Helpdesk | Ticket Details',
        workspaceMode: 'links',
        topbarPartial: 'ticket-detail-topbar',
        mainClass: 'flex-grow p-4 md:p-6 space-y-6 overflow-y-auto w-full max-w-4xl mx-auto flex flex-col min-h-0',
        pageScripts: ['/js/pages/ticket-detail.js']
    });
});

app.get('/admin/users', (req, res) => {
    renderPage(res, 'admin-users', {
        layout: 'layouts/admin',
        title: 'Enterprise Helpdesk | Admin - Users',
        activeTab: 'users',
        pageScripts: ['/js/pages/admin-users.js']
    });
});

app.get('/admin/rbac', (req, res) => {
    renderPage(res, 'admin-rbac', {
        layout: 'layouts/admin',
        title: 'Enterprise Helpdesk | Admin - RBAC Config',
        activeTab: 'rbac',
        pageScripts: ['/js/pages/admin-rbac.js']
    });
});

app.get('/admin/departments', (req, res) => {
    renderPage(res, 'admin-departments', {
        layout: 'layouts/admin',
        title: 'Enterprise Helpdesk | Admin - Departments',
        activeTab: 'departments',
        pageScripts: ['/js/pages/admin-departments.js']
    });
});

app.get('/admin/canned', (req, res) => {
    renderPage(res, 'admin-canned', {
        layout: 'layouts/admin',
        title: 'Enterprise Helpdesk | Admin - Canned Reply',
        activeTab: 'canned',
        pageScripts: ['/js/pages/admin-canned.js']
    });
});

app.get('/admin/config', (req, res) => {
    renderPage(res, 'admin-config', {
        layout: 'layouts/admin',
        title: 'Enterprise Helpdesk | Admin - System Config',
        activeTab: 'config',
        pageScripts: ['/js/pages/admin-config.js']
    });
});

app.get('/admin/update', (req, res) => {
    renderPage(res, 'admin-update', {
        layout: 'layouts/admin',
        title: 'Enterprise Helpdesk | Admin - App Update',
        activeTab: 'update',
        pageScripts: ['/js/pages/admin-update.js']
    });
});

app.get('/admin/backup', (req, res) => {
    renderPage(res, 'admin-backup', {
        layout: 'layouts/admin',
        title: 'Enterprise Helpdesk | Admin - Backup',
        activeTab: 'backup',
        pageScripts: ['/js/pages/admin-backup.js']
    });
});

app.get('/admin/logs', (req, res) => {
    renderPage(res, 'admin-logs', {
        layout: 'layouts/admin',
        title: 'Enterprise Helpdesk | Admin - System Logs',
        activeTab: 'logs',
        pageScripts: ['/js/pages/admin-logs.js']
    });
});

app.get('/admin', (req, res) => {
    res.redirect('/admin/users');
});

app.get('/profile', (req, res) => {
    renderPage(res, 'profile', {
        layout: 'layouts/workspace',
        title: 'Enterprise Helpdesk | Profile',
        workspaceMode: 'links',
        activeNav: 'profile',
        topbarLabel: 'My Account Clearance',
        mainClass: 'flex-grow p-4 md:p-6 space-y-6 overflow-y-auto w-full max-w-5xl mx-auto',
        extraCss: ['https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.5.13/cropper.min.css'],
        headScripts: ['https://cdnjs.cloudflare.com/ajax/libs/cropperjs/1.5.13/cropper.min.js'],
        pageScripts: ['/js/pages/profile.js']
    });
});

app.get('/', (req, res) => {
    if (req.cookies.token) {
        return res.redirect('/tickets');
    }
    res.redirect('/login');
});

// Start Server
app.listen(PORT, () => {
    initBackupScheduler();
    systemLogService.logRuntime(`MiminDesk server started on port ${PORT}`, {
        node: process.version,
        env: process.env.NODE_ENV || 'development'
    });
    console.log(`
\x1b[36m==================================================
  MIMINTICKET SERVER STARTED ON PORT ${PORT}
  Mode: http://localhost:${PORT}
==================================================\x1b[0m
`);
});

process.on('unhandledRejection', (reason) => {
    const message = reason instanceof Error ? reason.message : String(reason);
    systemLogService.logError(`Unhandled rejection: ${message}`, {
        stack: reason instanceof Error ? reason.stack : undefined
    });
});

process.on('uncaughtException', (err) => {
    systemLogService.logError(`Uncaught exception: ${err.message}`, { stack: err.stack });
});
