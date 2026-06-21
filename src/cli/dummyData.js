const DUMMY_EMAIL_DOMAIN = '@dummy.mimindesk.local';
const DUMMY_TICKET_PREFIX = 'DUMMY-';

const SOFTWARE_HOUSE_CLIENTS = [
    'Nusantara Digital Labs', 'ByteForge Studio', 'CloudStack Indonesia', 'PixelCraft Solutions',
    'DevOps Meridian', 'FinTech Horizon', 'AgileWare Systems', 'NeoRetail Platform',
    'SmartLogix ERP', 'Quantum Mobile Apps', 'SaaSify Indonesia', 'CodeBridge Partners',
    'Inovasi Teknologi Utama', 'Microservice Hub', 'DataPulse Analytics', 'SecureNet Consulting',
    'LaunchPad Startup', 'OmniChannel Retail Co', 'API Gateway Pro', 'GreenField Software',
    'Legacy Modernization Inc', 'Payment Gateway ID', 'HealthTech Connect', 'EduLearn Platform',
    'LogisticsTrack Systems', 'PropTech Nusantara', 'GameStudio Archipelago', 'InsurTech Prima',
    'HRCloud People', 'Marketplace Engine ID', 'IoT Factory Link', 'Blockchain Ventures ID',
    'MediaStream CDN', 'TravelTech Go', 'LegalDoc Automation', 'Warehouse WMS Pro'
];

const CONTACT_FIRST = [
    'Budi', 'Siti', 'Andi', 'Dewi', 'Rizky', 'Putri', 'Agus', 'Maya', 'Fajar', 'Lestari',
    'Hendra', 'Ratna', 'Yoga', 'Indah', 'Bayu', 'Wulan', 'Dimas', 'Ayu', 'Reza', 'Kartika'
];

const CONTACT_LAST = [
    'Santoso', 'Wijaya', 'Pratama', 'Kusuma', 'Hartono', 'Saputra', 'Lestari', 'Nugroho',
    'Permana', 'Susanto', 'Wibowo', 'Setiawan', 'Ramadhan', 'Utami', 'Purnama', 'Mahendra'
];

const TICKET_SUBJECTS = [
    'Production API returning 502 on checkout endpoint',
    'Sprint deployment failed on staging environment',
    'OAuth SSO integration timeout with client portal',
    'Database migration script error on release v2.4',
    'Mobile app crash on Android 14 after latest patch',
    'Webhook delivery delay for payment notifications',
    'License key expired for white-label module',
    'CI/CD pipeline blocked by failing unit tests',
    'Feature flag not reflecting in production build',
    'GraphQL query performance degradation',
    'Kubernetes pod restart loop on microservice auth',
    'S3 backup restore request for disaster recovery drill',
    'Penetration test finding — XSS on admin dashboard',
    'UAT sign-off blocked by regression on invoice module',
    'Client request: custom report export to Excel',
    'Integration with Midtrans sandbox returning invalid signature',
    'Slack notification bot stopped posting ticket updates',
    'Memory leak observed in background job worker',
    'Need access provisioning for new QA team members',
    'Documentation update for REST API v3 endpoints',
    'Bug: duplicate records created on form double-submit',
    'Request for additional staging environment',
    'SSL certificate renewal for client subdomain',
    'Slow response on dashboard analytics widgets',
    'Error importing CSV bulk user data',
    'Sentry alert spike — NullPointer in order service',
    'Change request: extend trial period 30 days',
    'VPN access issue for offshore development team',
    'Redis cache invalidation not working after deploy',
    'Client escalation — payroll module calculation mismatch'
];

const TICKET_DESCRIPTIONS = [
    'Our team noticed this issue during peak business hours. Please investigate and advise on ETA for fix.',
    'This is blocking our go-live schedule. Attached logs from application server are available upon request.',
    'Issue reproduced consistently in staging. Production is still stable but we need confirmation before release.',
    'Client is waiting for update. Priority support requested due to contractual SLA.',
    'We tried clearing cache and redeploying but the problem persists. Need root cause analysis.',
    'Multiple users reported the same behavior since yesterday afternoon deployment.',
    'Please coordinate with our DevOps lead for server access if needed.',
    'This affects approximately 15% of active tenants on the platform.',
    'Temporary workaround applied but permanent fix is required before next sprint review.',
    'Regression likely related to recent refactor in authentication module.'
];

const AGENT_REPLIES = [
    'Thank you for reporting this. Our engineering team is investigating.',
    'We have reproduced the issue in our environment and opened an internal task.',
    'A hotfix is being prepared. We will update you once deployed to staging.',
    'Could you share the exact timestamp and request ID from the error response?',
    'This has been escalated to our senior backend team for priority review.',
    'Fix deployed to staging — please verify and confirm so we can promote to production.',
    'Root cause identified. We are implementing a patch and will monitor metrics.',
    'Ticket resolved. Let us know if you need any further assistance.'
];

const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const STATUS_WEIGHTS = [0.15, 0.25, 0.35, 0.25];

function slugify(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24);
}

function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function pickWeighted(items, weights) {
    const r = Math.random();
    let acc = 0;
    for (let i = 0; i < items.length; i++) {
        acc += weights[i];
        if (r <= acc) return items[i];
    }
    return items[items.length - 1];
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomDateWithinDays(daysBack) {
    const now = Date.now();
    const offset = Math.random() * daysBack * 24 * 60 * 60 * 1000;
    return new Date(now - offset);
}

function buildCustomerProfile(index, batchShort) {
    const company = SOFTWARE_HOUSE_CLIENTS[index % SOFTWARE_HOUSE_CLIENTS.length];
    const suffix = index >= SOFTWARE_HOUSE_CLIENTS.length ? `-${index}` : '';
    const first = pickRandom(CONTACT_FIRST);
    const last = pickRandom(CONTACT_LAST);
    const slug = slugify(`${company}${suffix}-${index}`);
    return {
        name: `${first} ${last} (${company}${suffix})`,
        email: `${slug}.${batchShort}${DUMMY_EMAIL_DOMAIN}`,
        company: `${company}${suffix}`
    };
}

function buildTicketContent() {
    const subject = pickRandom(TICKET_SUBJECTS);
    const desc = pickRandom(TICKET_DESCRIPTIONS);
    const caseType = pickRandom(['Bug Report', 'Technical Issue', 'Service Request', 'General Inquiry']);
    return {
        subject: `[${caseType}] ${subject}`,
        description: `${desc}\n\nCategory: Software House Client Support\nReference: auto-generated dummy data.`
    };
}

module.exports = {
    DUMMY_EMAIL_DOMAIN,
    DUMMY_TICKET_PREFIX,
    SOFTWARE_HOUSE_CLIENTS,
    TICKET_SUBJECTS,
    AGENT_REPLIES,
    STATUSES,
    STATUS_WEIGHTS,
    slugify,
    pickRandom,
    pickWeighted,
    randomInt,
    randomDateWithinDays,
    buildCustomerProfile,
    buildTicketContent
};
