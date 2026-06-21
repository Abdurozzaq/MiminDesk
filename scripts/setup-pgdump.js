#!/usr/bin/env node
/**
 * Download portable PostgreSQL client (pg_dump) into tools/postgresql/
 * Matches client major version to MiminDesk database server version.
 * Usage: npm run setup:pgdump
 */
require('dotenv').config();
const { dbState } = require('../src/config/database');
const { installPortablePgDump, getPortableBinPath, getPgDumpSpawnEnv } = require('../src/modules/backup/pgDumpPortable');
const { spawn } = require('child_process');

async function ensureDatabase() {
    if (dbState.isConnected) return;
    const ok = await dbState.reconnect({
        database: process.env.DB_NAME,
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 5432
    });
    if (!ok) {
        throw new Error('Database not connected. Check DB_* settings in .env');
    }
}

(async () => {
    try {
        await ensureDatabase();
        const result = await installPortablePgDump({
            force: process.argv.includes('--force'),
            onLog: (msg) => console.log(`[pg_dump] ${msg}`),
            onProgress: (done, total) => {
                if (!total) return;
                const pct = Math.round((done / total) * 100);
                process.stdout.write(`\r[pg_dump] Downloading... ${pct}%`);
            }
        });
        console.log('');
        if (result.alreadyInstalled) {
            console.log('Already installed:', result.path);
        } else {
            console.log('Success:', result.path);
            if (result.serverVersion) {
                console.log(`Matched to database PostgreSQL ${result.serverVersion} (client ${result.clientVersion})`);
            }
        }

        const bin = getPortableBinPath();
        const proc = spawn(bin, ['--version'], { env: getPgDumpSpawnEnv() });
        proc.stdout.on('data', (d) => process.stdout.write(d));
        proc.stderr.on('data', (d) => process.stderr.write(d));
        proc.on('close', (code) => process.exit(code === 0 ? 0 : 1));
    } catch (err) {
        console.error('[pg_dump] Setup failed:', err.message);
        process.exit(1);
    }
})();
