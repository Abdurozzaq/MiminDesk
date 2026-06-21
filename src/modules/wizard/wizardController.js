const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { dbState } = require('../../config/database');
const { inspectDatabase, ensureDatabaseReady } = require('./databaseInspect');
const { DEFAULT_CONFIG: DEFAULT_BACKUP_CONFIG } = require('../backup/backupService');

let isSettingUp = false;

const DEFAULT_CATEGORIES = [
    'General Support',
    'IT & Technical',
    'Account & Billing',
    'Facilities & Admin'
];

const DEFAULT_CASE_TYPES = [
    'General Inquiry',
    'Technical Issue',
    'Service Request',
    'Bug Report',
    'Feedback & Complaint'
];

const CANNED_RESPONSE_SEEDS = [
    {
        title: 'Ticket Received',
        content: 'Thank you for contacting us. Your ticket has been received and assigned to our support team. We will get back to you as soon as possible.'
    },
    {
        title: 'Need More Information',
        content: 'To help us resolve your request faster, could you please provide additional details, steps to reproduce, or relevant screenshots?'
    },
    {
        title: 'Work In Progress',
        content: 'Our team is currently investigating your request. We will update you once there is progress or if we need anything else from you.'
    },
    {
        title: 'Issue Resolved',
        content: 'We believe your issue has been resolved. Please reply to this ticket if you still need assistance — otherwise it may be closed shortly.'
    },
    {
        title: 'Escalated to Specialist',
        content: 'Your ticket has been escalated to a specialist team for further review. Thank you for your patience.'
    }
];

function updateEnvFile(config) {
    const envPath = path.join(__dirname, '../../../.env');
    const port = process.env.PORT || 3000;
    const jwt = process.env.JWT_SECRET || 'supersecretretrokey123';
    const backupTz = process.env.BACKUP_TZ || 'Asia/Jakarta';
    const pgDumpPath = process.env.PG_DUMP_PATH || '';

    const lines = [
        `PORT=${port}`,
        `JWT_SECRET=${jwt}`,
        `DB_HOST=${config.host}`,
        `DB_PORT=${config.port}`,
        `DB_USER=${config.username}`,
        `DB_PASSWORD=${config.password}`,
        `DB_NAME=${config.database}`,
        `BACKUP_TZ=${backupTz}`
    ];
    if (pgDumpPath) lines.push(`PG_DUMP_PATH=${pgDumpPath}`);

    fs.writeFileSync(envPath, `${lines.join('\n')}\n`, 'utf8');
}

async function seedInitialData(models, data) {
    const {
        companyName,
        categories,
        caseTypes,
        adminEmail,
        adminPassword,
        maxFileSizeMB,
        seedDemoUsers
    } = data;

    const ticketCategories = (categories && categories.length > 0) ? categories : DEFAULT_CATEGORIES;
    const requestTypes = (caseTypes && caseTypes.length > 0) ? caseTypes : DEFAULT_CASE_TYPES;
    const fileSizeMb = Math.min(Math.max(parseInt(maxFileSizeMB, 10) || 5, 1), 50);

    await models.SystemConfig.bulkCreate([
        { key: 'is_initialized', value: 'true' },
        { key: 'company_name', value: companyName },
        { key: 'company_logo', value: companyName },
        { key: 'case_types', value: JSON.stringify(requestTypes) },
        { key: 'max_file_size_mb', value: String(fileSizeMb) },
        { key: 'backup_schedule_config', value: JSON.stringify(DEFAULT_BACKUP_CONFIG) },
        { key: 'backup_history', value: '[]' }
    ]);

    const depts = await models.Department.bulkCreate([
        { name: 'Admin Division' },
        { name: 'Customer Service' },
        { name: 'Technical Support' },
        { name: 'GA / Facilities' },
        { name: 'HR Division' }
    ]);
    const adminDept = depts.find(d => d.name === 'Admin Division');
    const csDept = depts.find(d => d.name === 'Customer Service');

    const roles = await models.Role.bulkCreate([
        {
            name: 'Super Admin',
            permissions: ['view_tickets', 'reply_tickets', 'delegate_tickets', 'manage_canned_responses', 'manage_company', 'manage_roles', 'view_ticket_reports']
        },
        {
            name: 'Head of Dept',
            permissions: ['view_tickets', 'reply_tickets', 'delegate_tickets', 'manage_canned_responses', 'view_ticket_reports']
        },
        {
            name: 'Agent',
            permissions: ['view_tickets', 'reply_tickets', 'delegate_tickets']
        },
        {
            name: 'Staff',
            permissions: ['view_tickets', 'reply_tickets']
        },
        {
            name: 'Customer',
            permissions: ['view_tickets', 'create_tickets', 'reply_tickets']
        }
    ]);
    const adminRole = roles.find(r => r.name === 'Super Admin');
    const agentRole = roles.find(r => r.name === 'Agent');
    const customerRole = roles.find(r => r.name === 'Customer');

    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    await models.User.create({
        name: 'Super Admin',
        email: adminEmail,
        password: hashedPassword,
        roleId: adminRole.id,
        departmentId: adminDept.id
    });

    if (seedDemoUsers) {
        const demoPassword = await bcrypt.hash('demo1234', 10);
        await models.User.create({
            name: 'Support Agent',
            email: 'agent@demo.local',
            password: demoPassword,
            roleId: agentRole.id,
            departmentId: csDept.id
        });
        await models.User.create({
            name: 'Demo Customer',
            email: 'customer@demo.local',
            password: demoPassword,
            roleId: customerRole.id,
            departmentId: null
        });
    }

    for (const name of ticketCategories) {
        await models.IssueCategory.create({ name });
    }

    for (const canned of CANNED_RESPONSE_SEEDS) {
        await models.CannedResponse.create(canned);
    }

    console.log(`[WIZARD] Seeded ${ticketCategories.length} categories, ${CANNED_RESPONSE_SEEDS.length} canned replies, ${seedDemoUsers ? 3 : 1} users.`);
}

const checkStatus = (req, res) => {
    res.json({
        isConnected: dbState.isConnected,
        isInitialized: dbState.isInitialized,
        isSettingUp
    });
};

const getConfig = async (req, res) => {
    try {
        if (!dbState.isConnected) {
            return res.json({ companyName: 'MiminDesk', companyLogo: '', caseTypes: [], maxFileSizeMB: '5' });
        }
        const SystemConfig = dbState.models.SystemConfig;
        const companyName = await SystemConfig.findOne({ where: { key: 'company_name' } });
        const companyLogo = await SystemConfig.findOne({ where: { key: 'company_logo' } });
        const caseTypes = await SystemConfig.findOne({ where: { key: 'case_types' } });
        const maxFileSize = await SystemConfig.findOne({ where: { key: 'max_file_size_mb' } });
        res.json({
            companyName: companyName ? companyName.value : 'MiminDesk',
            companyLogo: companyLogo ? companyLogo.value : '',
            caseTypes: caseTypes ? JSON.parse(caseTypes.value) : [],
            maxFileSizeMB: maxFileSize ? maxFileSize.value : '5'
        });
    } catch (err) {
        console.error('[WIZARD ERROR] Get config failed:', err);
        res.status(500).json({ error: 'Failed to retrieve config.' });
    }
};

const checkDatabase = async (req, res) => {
    const { dbHost, dbPort, dbUser, dbPassword, dbName } = req.body || {};
    if (!dbHost || !dbUser || !dbName) {
        return res.status(400).json({ error: 'Host, user, and database name are required.' });
    }

    try {
        const result = await inspectDatabase({
            host: dbHost,
            port: dbPort || 5432,
            username: dbUser,
            password: dbPassword,
            database: dbName
        });

        if (!result.ok) {
            return res.status(400).json({ success: false, ...result });
        }

        res.json({ success: true, ...result });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

const setupSystem = async (req, res) => {
    if (dbState.isInitialized) {
        return res.status(400).json({ error: 'System is already initialized.' });
    }
    if (isSettingUp) {
        return res.status(409).json({ error: 'Initialization is already in progress. Please wait.' });
    }

    isSettingUp = true;
    const {
        dbHost, dbPort, dbUser, dbPassword, dbName,
        companyName, companyLogo,
        categories, products, caseTypes,
        maxFileSizeMB,
        adminEmail, adminPassword,
        seedDemoUsers
    } = req.body;

    const ticketCategories = categories || products || [];
    if (!ticketCategories.length) {
        isSettingUp = false;
        return res.status(400).json({ error: 'Select at least one ticket category.' });
    }

    if (!adminEmail || !adminPassword) {
        isSettingUp = false;
        return res.status(400).json({ error: 'Admin email and password are required.' });
    }

    if (adminPassword.length < 8) {
        isSettingUp = false;
        return res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
    }

    const dbConfig = {
        host: dbHost,
        port: dbPort || 5432,
        username: dbUser,
        password: dbPassword,
        database: dbName
    };

    try {
        const prep = await ensureDatabaseReady(dbConfig);
        if (!prep.canInitialize) {
            isSettingUp = false;
            return res.status(400).json({ error: prep.error || 'Database is not empty. Choose a different database name.' });
        }

        const success = await dbState.reconnect(dbConfig);
        if (!success) {
            isSettingUp = false;
            return res.status(400).json({ error: 'Database connection failed. Check credentials.' });
        }

        await dbState.sequelize.sync({ force: true });
        console.log('[WIZARD] Database force-synced successfully.');
        if (prep.created) {
            console.log(`[WIZARD] Created database: ${dbName}`);
        }

        await seedInitialData(dbState.models, {
            companyName,
            companyLogo,
            categories: ticketCategories,
            caseTypes,
            maxFileSizeMB,
            adminEmail,
            adminPassword,
            seedDemoUsers: Boolean(seedDemoUsers)
        });

        updateEnvFile(dbConfig);

        dbState.isInitialized = true;
        isSettingUp = false;

        res.json({
            success: true,
            message: 'MiminDesk setup completed successfully.',
            database: prep.created ? 'created' : 'existing-empty'
        });
    } catch (err) {
        console.error('[WIZARD ERROR] Setup failed:', err);
        isSettingUp = false;
        res.status(500).json({ error: 'Internal setup error: ' + err.message });
    }
};

const updateConfig = async (req, res) => {
    try {
        if (!dbState.isConnected) {
            return res.status(400).json({ error: 'Database not connected.' });
        }
        const SystemConfig = dbState.models.SystemConfig;
        const { companyName, maxFileSizeMB } = req.body;

        if (companyName !== undefined) {
            await SystemConfig.upsert({ key: 'company_name', value: companyName });
        }
        if (maxFileSizeMB !== undefined) {
            await SystemConfig.upsert({ key: 'max_file_size_mb', value: String(maxFileSizeMB) });
        }

        res.json({ success: true, message: 'Configuration updated.' });
    } catch (err) {
        console.error('[WIZARD ERROR] Update config failed:', err);
        res.status(500).json({ error: 'Failed to update config.' });
    }
};

module.exports = {
    checkStatus,
    getConfig,
    updateConfig,
    checkDatabase,
    setupSystem
};
