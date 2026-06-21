#!/usr/bin/env node
/**
 * MiminDesk Dummy Data Seeder CLI
 *
 * Usage:
 *   node src/cli/dummySeeder.js [--customers=35] [--tickets=250] [--days=90]
 *   node src/cli/dummySeeder.js --rollback              # rollback latest dummy batch
 *   node src/cli/dummySeeder.js --rollback=all          # rollback all dummy batches
 *   node src/cli/dummySeeder.js --rollback=<batchId>    # rollback specific batch
 *   node src/cli/dummySeeder.js --list                  # list dummy batches
 */
require('dotenv').config();

const readline = require('readline');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { dbState, Op } = require('../config/database');
const {
    DUMMY_EMAIL_DOMAIN,
    DUMMY_TICKET_PREFIX,
    AGENT_REPLIES,
    STATUS_WEIGHTS,
    pickRandom,
    pickWeighted,
    randomInt,
    randomDateWithinDays,
    buildCustomerProfile,
    buildTicketContent
} = require('./dummyData');

const REGISTRY_KEY = 'dummy_seeder_registry';
const DEFAULT_CUSTOMERS = 35;
const DEFAULT_TICKETS = 250;
const DEFAULT_DAYS = 90;

function parseArgs(argv) {
    const opts = {
        customers: DEFAULT_CUSTOMERS,
        tickets: DEFAULT_TICKETS,
        days: DEFAULT_DAYS,
        rollback: null,
        list: false,
        help: false
    };

    for (const arg of argv) {
        if (arg === '--help' || arg === '-h') opts.help = true;
        else if (arg === '--list') opts.list = true;
        else if (arg === '--rollback') opts.rollback = 'latest';
        else if (arg.startsWith('--rollback=')) opts.rollback = arg.split('=')[1];
        else if (arg.startsWith('--customers=')) opts.customers = parseInt(arg.split('=')[1], 10);
        else if (arg.startsWith('--tickets=')) opts.tickets = parseInt(arg.split('=')[1], 10);
        else if (arg.startsWith('--days=')) opts.days = parseInt(arg.split('=')[1], 10);
    }

    return opts;
}

function printHelp() {
    console.log(`
MiminDesk Dummy Seeder — Software House demo data

Seed:
  node src/cli/dummySeeder.js [--customers=35] [--tickets=250] [--days=90]

Rollback (only removes dummy seeder data, never real users):
  node src/cli/dummySeeder.js --rollback
  node src/cli/dummySeeder.js --rollback=all
  node src/cli/dummySeeder.js --rollback=<batchId>

Other:
  node src/cli/dummySeeder.js --list
  npm run seed:dummy
  npm run seed:dummy:rollback

Dummy customers use email *${DUMMY_EMAIL_DOMAIN}
Dummy tickets use ID prefix ${DUMMY_TICKET_PREFIX}
`);
}

function ask(question) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
}

async function connectDb() {
    const config = {
        database: process.env.DB_NAME,
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 5432
    };

    if (!config.database || !config.username) {
        throw new Error('Database not configured. Set DB_* variables in .env');
    }

    const ok = await dbState.reconnect(config);
    if (!ok) throw new Error('Failed to connect to database.');
}

async function loadRegistry() {
    const SystemConfig = dbState.models.SystemConfig;
    const row = await SystemConfig.findOne({ where: { key: REGISTRY_KEY } });
    if (!row) return { batches: [] };
    try {
        const parsed = JSON.parse(row.value);
        return parsed.batches ? parsed : { batches: [] };
    } catch {
        return { batches: [] };
    }
}

async function saveRegistry(registry) {
    const SystemConfig = dbState.models.SystemConfig;
    const payload = JSON.stringify(registry);
    const existing = await SystemConfig.findOne({ where: { key: REGISTRY_KEY } });
    if (existing) {
        existing.value = payload;
        await existing.save();
    } else {
        await SystemConfig.create({ key: REGISTRY_KEY, value: payload });
    }
}

function isDummyEmail(email) {
    return typeof email === 'string' && email.endsWith(DUMMY_EMAIL_DOMAIN);
}

function isDummyTicketId(id) {
    return typeof id === 'string' && id.startsWith(DUMMY_TICKET_PREFIX);
}

async function listBatches() {
    const registry = await loadRegistry();
    if (!registry.batches.length) {
        console.log('No dummy seeder batches found.');
        return;
    }
    console.log('\nDummy seeder batches:\n');
    registry.batches.forEach((b, i) => {
        console.log(`  [${i + 1}] ${b.id}`);
        console.log(`      label: ${b.label}`);
        console.log(`      created: ${b.createdAt}`);
        console.log(`      customers: ${b.userIds.length}, tickets: ${b.ticketIds.length}\n`);
    });
}

async function rollbackBatch(batch, { force = false } = {}) {
    if (!batch) {
        console.log('No dummy batch to rollback.');
        return false;
    }

    console.log(`\nRollback batch: ${batch.id}`);
    console.log(`  label: ${batch.label}`);
    console.log(`  customers: ${batch.userIds.length}, tickets: ${batch.ticketIds.length}`);

    if (!force) {
        const answer = await ask('\nDelete this dummy batch only? Real users will NOT be touched. (y/N): ');
        if (answer.toLowerCase() !== 'y' && answer.toLowerCase() !== 'yes') {
            console.log('Rollback cancelled.');
            return false;
        }
    }

    const { Ticket, Message, AuditLog, TicketAttachment, Notification, User } = dbState.models;
    const ticketIds = (batch.ticketIds || []).filter(isDummyTicketId);
    const userIds = batch.userIds || [];

    const t = await dbState.sequelize.transaction();
    try {
        if (ticketIds.length) {
            await Message.destroy({ where: { ticketId: ticketIds }, transaction: t });
            await AuditLog.destroy({ where: { ticketId: ticketIds }, transaction: t });
            await TicketAttachment.destroy({ where: { ticketId: ticketIds }, transaction: t });
            await Ticket.destroy({ where: { id: ticketIds }, transaction: t });
        }

        if (userIds.length) {
            await Notification.destroy({ where: { userId: userIds }, transaction: t });
            await User.destroy({
                where: {
                    id: userIds,
                    email: { [Op.like]: `%${DUMMY_EMAIL_DOMAIN}` }
                },
                force: true,
                transaction: t
            });
        }

        await t.commit();
    } catch (err) {
        await t.rollback();
        throw err;
    }

    console.log(`Removed ${ticketIds.length} dummy ticket(s) and verified dummy customer account(s).`);
    return true;
}

async function runRollback(mode) {
    const registry = await loadRegistry();
    if (!registry.batches.length) {
        console.log('No dummy seeder batches to rollback.');
        return;
    }

    if (mode === 'all') {
        const answer = await ask(`Rollback ALL ${registry.batches.length} dummy batch(es)? Real data stays safe. (y/N): `);
        if (answer.toLowerCase() !== 'y' && answer.toLowerCase() !== 'yes') {
            console.log('Rollback cancelled.');
            return;
        }
        const batches = [...registry.batches];
        for (const batch of batches) {
            await rollbackBatch(batch, { force: true });
        }
        registry.batches = [];
        await saveRegistry(registry);
        console.log('\nAll dummy batches rolled back.');
        return;
    }

    let batch;
    if (mode === 'latest') {
        batch = registry.batches[registry.batches.length - 1];
    } else {
        batch = registry.batches.find((b) => b.id === mode || b.id.startsWith(mode));
        if (!batch) {
            console.error(`Batch not found: ${mode}`);
            process.exit(1);
        }
    }

    const ok = await rollbackBatch(batch);
    if (ok) {
        registry.batches = registry.batches.filter((b) => b.id !== batch.id);
        await saveRegistry(registry);
        console.log('Registry updated.');
    }
}

async function confirmSeedIfNeeded(existingTicketCount) {
    if (existingTicketCount === 0) return true;

    console.log(`\n⚠ Database already contains ${existingTicketCount} ticket(s).`);
    const answer = await ask('Add dummy seeder data anyway? Real data will remain; only tagged dummy records are rollbackable. (y/N): ');
    return answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes';
}

async function runSeed(opts) {
    const { Ticket, User, Role, IssueCategory, Department, Message, AuditLog } = dbState.models;

    const existingCount = await Ticket.count();
    const confirmed = await confirmSeedIfNeeded(existingCount);
    if (!confirmed) {
        console.log('Seeder cancelled.');
        return;
    }

    const customerRole = await Role.findOne({ where: { name: 'Customer' } });
    if (!customerRole) throw new Error('Customer role not found. Complete wizard setup first.');

    const categories = await IssueCategory.findAll();
    if (!categories.length) throw new Error('No issue categories found. Complete wizard setup first.');

    const departments = await Department.findAll();
    if (!departments.length) throw new Error('No departments found. Complete wizard setup first.');

    const agents = await User.findAll({
        include: [{ model: Role, as: 'Role' }],
        where: { '$Role.name$': { [Op.ne]: 'Customer' } }
    });

    const batchId = crypto.randomUUID();
    const batchShort = batchId.replace(/-/g, '').slice(0, 6).toUpperCase();
    const label = `software-house-${new Date().toISOString().slice(0, 10)}`;
    const password = await bcrypt.hash('dummy1234', 10);

    const userIds = [];
    const ticketIds = [];
    const batch = {
        id: batchId,
        label,
        createdAt: new Date().toISOString(),
        userIds,
        ticketIds
    };

    console.log(`\nCreating ${opts.customers} dummy customer(s) and ${opts.tickets} dummy ticket(s)...`);
    console.log(`Batch ID: ${batchId}\n`);

    for (let i = 0; i < opts.customers; i++) {
        const profile = buildCustomerProfile(i, batchShort.toLowerCase());
        const user = await User.create({
            name: profile.name,
            email: profile.email,
            password,
            roleId: customerRole.id,
            departmentId: null
        });
        userIds.push(user.id);
    }

    const customers = await User.findAll({ where: { id: userIds } });
    const deptByName = Object.fromEntries(departments.map((d) => [d.name, d]));

    for (let i = 0; i < opts.tickets; i++) {
        const ticketNum = String(i + 1).padStart(4, '0');
        const ticketId = `${DUMMY_TICKET_PREFIX}${batchShort}-${ticketNum}`;
        const customer = pickRandom(customers);
        const category = pickRandom(categories);
        const content = buildTicketContent();
        const priority = randomInt(1, 5);
        const status = pickWeighted(['open', 'in_progress', 'resolved', 'closed'], STATUS_WEIGHTS);
        const createdAt = randomDateWithinDays(opts.days);

        let assignedDept = deptByName[category.name]
            || deptByName['Technical Support']
            || deptByName['Customer Service']
            || pickRandom(departments);

        const deptAgents = agents.filter((a) => a.departmentId === assignedDept.id);
        const assignedAgent = deptAgents.length ? pickRandom(deptAgents) : (agents.length ? pickRandom(agents) : null);

        await Ticket.create({
            id: ticketId,
            subject: content.subject,
            description: content.description,
            priority,
            status,
            is_flagged: Math.random() < 0.08,
            reporterId: customer.id,
            categoryId: category.id,
            assignedDepartmentId: assignedDept.id,
            assignedUserId: assignedAgent ? assignedAgent.id : null,
            createdAt,
            updatedAt: createdAt
        });

        ticketIds.push(ticketId);

        await AuditLog.create({
            ticketId,
            action: 'TICKET_CREATED',
            details: `Dummy ticket seeded for ${profileLabel(customer.name)}`,
            performedById: customer.id,
            createdAt,
            updatedAt: createdAt
        });

        const messageCount = randomInt(0, 3);
        for (let m = 0; m < messageCount; m++) {
            const isAgent = m % 2 === 1 && assignedAgent;
            const sender = isAgent ? assignedAgent : customer;
            const msgDate = new Date(createdAt.getTime() + (m + 1) * randomInt(1, 48) * 3600000);
            await Message.create({
                message_text: isAgent ? pickRandom(AGENT_REPLIES) : pickRandom([
                    'Any update on this issue?',
                    'We still see the problem on our side.',
                    'Thanks, we will verify after your fix.',
                    'Please prioritize — this blocks our release.'
                ]),
                senderId: sender.id,
                ticketId,
                createdAt: msgDate,
                updatedAt: msgDate
            });
        }

        if ((i + 1) % 50 === 0 || i + 1 === opts.tickets) {
            process.stdout.write(`  tickets: ${i + 1}/${opts.tickets}\r`);
        }
    }

    console.log(`\n  tickets: ${opts.tickets}/${opts.tickets} done`);

    const registry = await loadRegistry();
    registry.batches.push(batch);
    await saveRegistry(registry);

    console.log('\n✓ Dummy seeder completed.');
    console.log(`  Batch ID   : ${batchId}`);
    console.log(`  Customers  : ${userIds.length} (*${DUMMY_EMAIL_DOMAIN})`);
    console.log(`  Tickets    : ${ticketIds.length} (${DUMMY_TICKET_PREFIX}*)`);
    console.log(`  Password   : dummy1234 (all dummy customers)`);
    console.log('\nRollback: npm run seed:dummy:rollback');
}

function profileLabel(name) {
    return name.split('(')[0].trim();
}

async function main() {
    const opts = parseArgs(process.argv.slice(2));

    if (opts.help) {
        printHelp();
        return;
    }

    if (Number.isNaN(opts.customers) || opts.customers < 1) {
        console.error('Invalid --customers value');
        process.exit(1);
    }
    if (Number.isNaN(opts.tickets) || opts.tickets < 1) {
        console.error('Invalid --tickets value');
        process.exit(1);
    }

    try {
        await connectDb();

        if (opts.list) {
            await listBatches();
            return;
        }

        if (opts.rollback) {
            await runRollback(opts.rollback);
            return;
        }

        await runSeed(opts);
    } catch (err) {
        console.error('\n[SEEDER ERROR]', err.message);
        process.exit(1);
    } finally {
        if (dbState.sequelize) {
            await dbState.sequelize.close();
        }
    }
}

main();
