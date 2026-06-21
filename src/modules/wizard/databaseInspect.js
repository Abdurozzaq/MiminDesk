const { Client } = require('pg');

function buildClientConfig(config, database) {
    return {
        host: config.host,
        port: parseInt(config.port, 10) || 5432,
        user: config.username,
        password: config.password,
        database
    };
}

async function withClient(config, database, fn) {
    const client = new Client(buildClientConfig(config, database));
    await client.connect();
    try {
        return await fn(client);
    } finally {
        await client.end();
    }
}

async function testServerConnection(config) {
    try {
        await withClient(config, 'postgres', async () => true);
        return { ok: true };
    } catch (err) {
        return { ok: false, error: `Cannot connect to PostgreSQL server: ${err.message}` };
    }
}

async function inspectDatabase(config) {
    const dbName = String(config.database || '').trim();
    if (!dbName) {
        return { ok: false, error: 'Database name is required.' };
    }

    const serverCheck = await testServerConnection(config);
    if (!serverCheck.ok) return serverCheck;

    const exists = await withClient(config, 'postgres', async (client) => {
        const result = await client.query(
            'SELECT 1 AS n FROM pg_database WHERE datname = $1',
            [dbName]
        );
        return result.rows.length > 0;
    });

    if (!exists) {
        return {
            ok: true,
            exists: false,
            hasData: false,
            canInitialize: true,
            message: `Database "${dbName}" does not exist yet — it will be created during setup.`
        };
    }

    try {
        return await withClient(config, dbName, async (client) => {
            const tables = await client.query(`
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
            `);

            if (tables.rows.length === 0) {
                return {
                    ok: true,
                    exists: true,
                    hasData: false,
                    canInitialize: true,
                    tableCount: 0,
                    message: `Database "${dbName}" exists and is empty — safe to initialize.`
                };
            }

            const tableNames = tables.rows.map((r) => r.table_name);
            const systemConfigTable = tableNames.find((t) => /^systemconfigs?$/i.test(t));

            let initialized = false;
            if (systemConfigTable) {
                const initRow = await client.query(
                    `SELECT value FROM "${systemConfigTable}" WHERE key = 'is_initialized' LIMIT 1`
                );
                initialized = initRow.rows[0]?.value === 'true';
            }

            const tablesWithData = {};
            let totalRows = 0;
            for (const { table_name } of tables.rows) {
                const countRes = await client.query(`SELECT COUNT(*)::int AS c FROM "${table_name}"`);
                const count = countRes.rows[0]?.c || 0;
                if (count > 0) tablesWithData[table_name] = count;
                totalRows += count;
            }

            const hasData = initialized || totalRows > 0;
            if (hasData) {
                const detail = Object.entries(tablesWithData)
                    .slice(0, 5)
                    .map(([name, count]) => `${name} (${count})`)
                    .join(', ');
                return {
                    ok: true,
                    exists: true,
                    hasData: true,
                    canInitialize: false,
                    initialized,
                    totalRows,
                    tables: tablesWithData,
                    error: initialized
                        ? `Database "${dbName}" is already initialized. Use the existing installation or choose a different database name.`
                        : `Database "${dbName}" already contains data (${totalRows} rows). Initialization aborted to prevent data loss.${detail ? ` Tables: ${detail}` : ''}`
                };
            }

            return {
                ok: true,
                exists: true,
                hasData: false,
                canInitialize: true,
                tableCount: tables.rows.length,
                message: `Database "${dbName}" exists with empty tables — safe to initialize.`
            };
        });
    } catch (err) {
        return {
            ok: false,
            exists: true,
            error: `Database "${dbName}" exists but could not be inspected: ${err.message}`
        };
    }
}

async function ensureDatabaseReady(config) {
    const inspect = await inspectDatabase(config);
    if (!inspect.ok) {
        throw new Error(inspect.error || 'Database inspection failed.');
    }
    if (!inspect.canInitialize) {
        throw new Error(inspect.error || 'Database cannot be initialized.');
    }

    if (inspect.exists) {
        return { ...inspect, created: false };
    }

    const dbName = String(config.database).trim();
    await withClient(config, 'postgres', async (client) => {
        await client.query(`CREATE DATABASE "${dbName.replace(/"/g, '')}"`);
    });

    return {
        ...inspect,
        exists: true,
        created: true,
        message: `Database "${dbName}" created successfully.`
    };
}

module.exports = {
    inspectDatabase,
    ensureDatabaseReady,
    testServerConnection
};
