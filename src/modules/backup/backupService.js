const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { spawn } = require('child_process');
const archiver = require('archiver');
const SftpClient = require('ssh2-sftp-client');
const { Client: FtpClient } = require('basic-ftp');
const { dbState } = require('../../config/database');
const pgDumpPortable = require('./pgDumpPortable');
const pgDumpVersion = require('./pgDumpVersion');

const CONFIG_KEY = 'backup_schedule_config';
const HISTORY_KEY = 'backup_history';
const PROJECT_ROOT = path.join(__dirname, '../../..');
const LOCAL_BACKUP_DIR = path.join(PROJECT_ROOT, 'backups');
const MAX_HISTORY = 30;

const DEFAULT_CONFIG = {
    enabled: false,
    cronExpression: '0 2 * * *',
    schedulePreset: 'daily_2am',
    includeProject: true,
    includeDatabase: true,
    local: {
        enabled: true,
        retentionDays: 14
    },
    sftp: {
        enabled: false,
        host: '',
        port: 22,
        username: '',
        password: '',
        remotePath: '/backups'
    },
    ftp: {
        enabled: false,
        host: '',
        port: 21,
        username: '',
        password: '',
        remotePath: '/backups',
        secure: false
    }
};

const SCHEDULE_PRESETS = {
    hourly: { cron: '0 * * * *', label: 'Every hour' },
    every_6h: { cron: '0 */6 * * *', label: 'Every 6 hours' },
    daily_2am: { cron: '0 2 * * *', label: 'Daily at 02:00' },
    daily_3am: { cron: '0 3 * * *', label: 'Daily at 03:00' },
    weekly_sun: { cron: '0 2 * * 0', label: 'Weekly (Sunday 02:00)' },
    monthly: { cron: '0 2 1 * *', label: 'Monthly (1st day 02:00)' }
};

function ensureBackupDir() {
    if (!fs.existsSync(LOCAL_BACKUP_DIR)) {
        fs.mkdirSync(LOCAL_BACKUP_DIR, { recursive: true });
    }
}

function formatBytesPublic(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

async function getConfigRow(key) {
    if (!dbState.isConnected) return null;
    return dbState.models.SystemConfig.findOne({ where: { key } });
}

async function loadConfig() {
    const row = await getConfigRow(CONFIG_KEY);
    if (!row) return { ...DEFAULT_CONFIG };
    try {
        return { ...DEFAULT_CONFIG, ...JSON.parse(row.value) };
    } catch {
        return { ...DEFAULT_CONFIG };
    }
}

async function saveConfig(config) {
    const payload = JSON.stringify(config);
    const existing = await getConfigRow(CONFIG_KEY);
    if (existing) {
        existing.value = payload;
        await existing.save();
    } else {
        await dbState.models.SystemConfig.create({ key: CONFIG_KEY, value: payload });
    }
}

function maskSecret(value) {
    return value ? '********' : '';
}

function sanitizeConfigForClient(config) {
    const copy = JSON.parse(JSON.stringify(config));
    if (copy.sftp) copy.sftp.password = maskSecret(copy.sftp.password);
    if (copy.ftp) copy.ftp.password = maskSecret(copy.ftp.password);
    return copy;
}

async function loadHistory() {
    const row = await getConfigRow(HISTORY_KEY);
    if (!row) return [];
    try {
        return JSON.parse(row.value);
    } catch {
        return [];
    }
}

async function appendHistory(entry) {
    const history = await loadHistory();
    history.unshift(entry);
    if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
    const existing = await getConfigRow(HISTORY_KEY);
    const payload = JSON.stringify(history);
    if (existing) {
        existing.value = payload;
        await existing.save();
    } else {
        await dbState.models.SystemConfig.create({ key: HISTORY_KEY, value: payload });
    }
}

function mergeConfigUpdate(current, body) {
    const next = { ...current, ...body };

    if (body.sftp) {
        next.sftp = { ...current.sftp, ...body.sftp };
        if (!body.sftp.password) next.sftp.password = current.sftp.password;
    }
    if (body.ftp) {
        next.ftp = { ...current.ftp, ...body.ftp };
        if (!body.ftp.password) next.ftp.password = current.ftp.password;
    }
    if (body.local) next.local = { ...current.local, ...body.local };

    if (body.schedulePreset && SCHEDULE_PRESETS[body.schedulePreset]) {
        next.cronExpression = SCHEDULE_PRESETS[body.schedulePreset].cron;
        next.schedulePreset = body.schedulePreset;
    } else if (body.schedulePreset === 'custom' && body.cronExpression) {
        next.cronExpression = body.cronExpression.trim();
        next.schedulePreset = 'custom';
    }

    return next;
}

function timestampLabel() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

function resolvePgDumpPath() {
    return pgDumpPortable.resolvePgDumpPath();
}

function pgDumpSourceLabel(binPath) {
    if (process.env.PG_DUMP_PATH && process.env.PG_DUMP_PATH.trim() === binPath) return 'env';
    if (pgDumpPortable.isPortableInstalled() && pgDumpPortable.getPortableBinPath() === binPath) return 'portable';
    return 'system';
}

const PG_DUMP_SETUP_GUIDES = {
    portable: {
        label: 'Recommended',
        steps: [
            {
                title: 'One-click from Admin Backup page',
                command: 'Click "Install Portable pg_dump" button'
            },
            {
                title: 'Or run in project root',
                command: 'npm run setup:pgdump'
            },
            {
                title: 'Verify',
                command: 'node -e "require(\'./src/modules/backup/pgDumpPortable\').getPortableBinPath()"'
            }
        ]
    },
    linux: {
        label: 'Linux',
        steps: [
            {
                title: 'Ubuntu / Debian',
                command: 'sudo apt update && sudo apt install -y postgresql-client'
            },
            {
                title: 'RHEL / CentOS / Fedora',
                command: 'sudo dnf install -y postgresql'
            },
            {
                title: 'Alpine Linux',
                command: 'apk add postgresql-client'
            },
            {
                title: 'Verify installation',
                command: 'pg_dump --version'
            },
            {
                title: 'Optional — custom path in .env',
                command: 'PG_DUMP_PATH=/usr/bin/pg_dump'
            }
        ]
    },
    windows: {
        label: 'Windows (manual)',
        steps: [
            {
                title: 'Recommended — portable in project',
                command: 'npm run setup:pgdump'
            },
            {
                title: 'Install via winget',
                command: 'winget install PostgreSQL.PostgreSQL --accept-package-agreements'
            },
            {
                title: 'Install via Chocolatey',
                command: 'choco install postgresql -y'
            },
            {
                title: 'Manual — add PostgreSQL bin to PATH',
                command: 'setx PATH "%PATH%;C:\\Program Files\\PostgreSQL\\16\\bin"'
            },
            {
                title: 'Verify in new terminal',
                command: 'pg_dump --version'
            },
            {
                title: 'Optional — custom path in .env',
                command: 'PG_DUMP_PATH=C:\\Program Files\\PostgreSQL\\16\\bin\\pg_dump.exe'
            }
        ]
    }
};

function checkPgDumpBinary() {
    return new Promise((resolve) => {
        const binPath = resolvePgDumpPath();
        const spawnEnv = pgDumpPortable.getPgDumpSpawnEnv();
        const proc = spawn(binPath, ['--version'], { env: spawnEnv });
        let stdout = '';
        let stderr = '';

        proc.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
        proc.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

        proc.on('error', (err) => {
            resolve({
                available: false,
                path: binPath,
                version: null,
                platform: os.platform(),
                source: pgDumpSourceLabel(binPath),
                portableInstalled: pgDumpPortable.isPortableInstalled(),
                portableSupported: !!pgDumpPortable.platformKey(),
                error: err.code === 'ENOENT'
                    ? 'pg_dump not found. Run npm run setup:pgdump or click Install Portable pg_dump in this page.'
                    : err.message
            });
        });

        proc.on('close', (code) => {
            const output = (stdout || stderr).trim();
            if (code === 0) {
                resolve({
                    available: true,
                    path: binPath,
                    version: output,
                    platform: os.platform(),
                    source: pgDumpSourceLabel(binPath),
                    portableInstalled: pgDumpPortable.isPortableInstalled(),
                    portableSupported: !!pgDumpPortable.platformKey(),
                    error: null
                });
            } else {
                resolve({
                    available: false,
                    path: binPath,
                    version: null,
                    platform: os.platform(),
                    source: pgDumpSourceLabel(binPath),
                    portableInstalled: pgDumpPortable.isPortableInstalled(),
                    portableSupported: !!pgDumpPortable.platformKey(),
                    error: output || `pg_dump exited with code ${code}`
                });
            }
        });
    });
}

async function checkPgDump() {
    const serverVersion = await pgDumpVersion.getServerPgVersion();
    let recommendedClientVersion = null;
    if (serverVersion) {
        try {
            recommendedClientVersion = pgDumpVersion.resolveEdbClientVersion(serverVersion);
        } catch {
            recommendedClientVersion = null;
        }
    }

    const base = await checkPgDumpBinary();
    const clientParsed = pgDumpVersion.parsePgDumpVersionOutput(base.version);
    const versionMatch = serverVersion && clientParsed
        ? pgDumpVersion.isMajorVersionMatch(serverVersion, `${clientParsed.major}.${clientParsed.minor}`)
        : null;
    const versionMismatch = base.available && serverVersion && versionMatch === false;

    let error = base.error;
    if (versionMismatch) {
        error = pgDumpVersion.buildVersionMismatchMessage(
            serverVersion,
            base.version,
            recommendedClientVersion
        );
    }

    return {
        ...base,
        serverVersion,
        recommendedClientVersion,
        versionMatch: versionMismatch ? false : (versionMatch !== false),
        versionMismatch: !!versionMismatch,
        error
    };
}

function dumpDatabase(outputFile, hooks = {}) {
    return new Promise(async (resolve, reject) => {
        const { shouldCancel, registerAbort, onLog } = hooks;
        if (shouldCancel?.()) return reject(new Error('Backup cancelled'));

        const pgStatus = await checkPgDump();
        if (!pgStatus.available || pgStatus.versionMismatch) {
            return reject(new Error(pgStatus.error || 'pg_dump not found'));
        }

        onLog?.('Checking pg_dump and starting database dump...', 'database');

        const binPath = pgStatus.path;
        const args = [
            '-h', process.env.DB_HOST || 'localhost',
            '-p', String(process.env.DB_PORT || 5432),
            '-U', process.env.DB_USER,
            '-d', process.env.DB_NAME,
            '-F', 'p',
            '-f', outputFile
        ];
        const env = { ...pgDumpPortable.getPgDumpSpawnEnv(), PGPASSWORD: process.env.DB_PASSWORD || '' };
        const proc = spawn(binPath, args, { env });
        registerAbort?.(() => { try { proc.kill(); } catch { /* ignore */ } });

        let stderr = '';
        proc.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
        proc.on('error', (err) => reject(new Error(`pg_dump not found or failed: ${err.message}`)));
        proc.on('close', (code) => {
            if (shouldCancel?.()) return reject(new Error('Backup cancelled'));
            if (code === 0 && fs.existsSync(outputFile)) {
                onLog?.('Database dump completed', 'database');
                resolve();
            } else {
                reject(new Error(stderr.trim() || `pg_dump exited with code ${code}`));
            }
        });
    });
}

function createBackupArchive({ includeProject, includeDatabase, workDir, archivePath, hooks = {} }) {
    const { onPhase, onLog, shouldCancel, registerAbort } = hooks;
    return new Promise(async (resolve, reject) => {
        if (shouldCancel?.()) return reject(new Error('Backup cancelled'));

        const output = fs.createWriteStream(archivePath);
        const archive = archiver('zip', { zlib: { level: 6 } });

        registerAbort?.(() => {
            try { archive.abort(); } catch { /* ignore */ }
            try { output.destroy(); } catch { /* ignore */ }
        });

        output.on('close', () => resolve());
        archive.on('error', reject);
        archive.on('progress', (progress) => {
            if (!includeProject) return;
            const total = progress.entries?.total || 0;
            const processed = progress.entries?.processed || 0;
            if (!total) return;
            const ratio = processed / total;
            const percent = 40 + Math.round(ratio * 35);
            onPhase?.('archive', percent, `Archiving project files (${processed}/${total})...`);
        });
        archive.pipe(output);

        const manifest = {
            app: 'MiminDesk',
            createdAt: new Date().toISOString(),
            includeProject,
            includeDatabase,
            hostname: os.hostname()
        };
        archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });

        try {
            if (includeDatabase) {
                onPhase?.('database', 15, 'Dumping PostgreSQL database...');
                onLog?.('Dumping PostgreSQL database with pg_dump...', 'database');
                const sqlPath = path.join(workDir, 'database.sql');
                await dumpDatabase(sqlPath, hooks);
                archive.file(sqlPath, { name: 'database/database.sql' });
                onLog?.('Database dump added to archive', 'database');
            }
        } catch (err) {
            onLog?.(`Database backup failed: ${err.message}`, 'database');
            archive.append(`Database backup failed: ${err.message}`, { name: 'database/ERROR.txt' });
        }

        if (shouldCancel?.()) return reject(new Error('Backup cancelled'));

        if (includeProject) {
            onPhase?.('archive', 40, 'Archiving project files...');
            onLog?.('Adding project files to zip archive...', 'archive');
            archive.glob('**/*', {
                cwd: PROJECT_ROOT,
                ignore: [
                    'node_modules/**',
                    'backups/**',
                    '.git/**',
                    '**/.git/**',
                    '**/node_modules/**'
                ],
                dot: false
            }, { prefix: 'project/' });
        }

        archive.finalize();
    });
}

async function uploadToSftp(localPath, filename, sftpConfig) {
    const client = new SftpClient();
    try {
        await client.connect({
            host: sftpConfig.host,
            port: sftpConfig.port || 22,
            username: sftpConfig.username,
            password: sftpConfig.password
        });
        const remoteDir = sftpConfig.remotePath || '/backups';
        try {
            await client.mkdir(remoteDir, true);
        } catch {
            // directory may already exist
        }
        await client.put(localPath, `${remoteDir.replace(/\/$/, '')}/${filename}`);
    } finally {
        client.end();
    }
}

async function uploadToFtp(localPath, filename, ftpConfig) {
    const client = new FtpClient();
    client.ftp.verbose = false;
    try {
        await client.access({
            host: ftpConfig.host,
            port: ftpConfig.port || 21,
            user: ftpConfig.username,
            password: ftpConfig.password,
            secure: !!ftpConfig.secure
        });
        const remoteDir = ftpConfig.remotePath || '/backups';
        await client.ensureDir(remoteDir);
        await client.uploadFrom(localPath, `${remoteDir.replace(/\/$/, '')}/${filename}`);
    } finally {
        client.close();
    }
}

function cleanupLocalRetention(retentionDays) {
    if (!retentionDays || retentionDays < 1) return 0;
    ensureBackupDir();
    const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
    let removed = 0;
    for (const file of fs.readdirSync(LOCAL_BACKUP_DIR)) {
        if (!file.startsWith('mimindesk-backup-') || !file.endsWith('.zip')) continue;
        const full = path.join(LOCAL_BACKUP_DIR, file);
        const stat = fs.statSync(full);
        if (stat.mtimeMs < cutoff) {
            fs.unlinkSync(full);
            removed++;
        }
    }
    return removed;
}

async function runBackup(trigger = 'manual', hooks = {}) {
    const { onPhase, onLog, shouldCancel } = hooks;
    const phase = (name, pct, message) => {
        if (shouldCancel?.()) throw new Error('Backup cancelled');
        onPhase?.(name, pct, message);
    };
    const log = (message, step) => onLog?.(message, step);

    if (!dbState.isConnected) throw new Error('Database not connected.');

    phase('starting', 5, 'Starting backup job...');
    log('Loading backup configuration', 'starting');

    const config = await loadConfig();
    ensureBackupDir();

    const runId = crypto.randomUUID();
    const stamp = timestampLabel();
    const filename = `mimindesk-backup-${stamp}.zip`;
    const workDir = path.join(LOCAL_BACKUP_DIR, `.tmp-${runId}`);
    const archivePath = path.join(workDir, filename);
    const finalLocalPath = path.join(LOCAL_BACKUP_DIR, filename);

    phase('preparing', 10, `Preparing backup ${filename}...`);
    log(`Backup file: ${filename}`, 'preparing');
    if (config.includeDatabase !== false) log('Includes: PostgreSQL database', 'preparing');
    if (config.includeProject !== false) log('Includes: project folder', 'preparing');

    fs.mkdirSync(workDir, { recursive: true });

    const entry = {
        id: runId,
        trigger,
        startedAt: new Date().toISOString(),
        finishedAt: null,
        status: 'running',
        filename,
        sizeBytes: 0,
        destinations: { local: false, sftp: false, ftp: false },
        errors: []
    };

    try {
        await createBackupArchive({
            includeProject: config.includeProject !== false,
            includeDatabase: config.includeDatabase !== false,
            workDir,
            archivePath,
            hooks
        });

        if (shouldCancel?.()) throw new Error('Backup cancelled');

        phase('finalizing', 82, 'Finalizing backup archive...');
        log('Backup archive created', 'finalizing');

        const sizeBytes = fs.statSync(archivePath).size;
        entry.sizeBytes = sizeBytes;
        log(`Archive size: ${formatBytesPublic(sizeBytes)}`, 'finalizing');

        if (config.local?.enabled !== false) {
            phase('finalizing', 86, 'Saving to local storage...');
            log('Copying backup to local /backups folder...', 'finalizing');
            fs.copyFileSync(archivePath, finalLocalPath);
            entry.destinations.local = true;
            const removed = cleanupLocalRetention(config.local?.retentionDays || 14);
            if (removed) log(`Removed ${removed} old local backup(s)`, 'finalizing');
            log('Saved to local storage', 'finalizing');
        }

        if (config.sftp?.enabled && config.sftp.host) {
            phase('uploading', 90, 'Uploading to SFTP...');
            log(`Uploading to SFTP: ${config.sftp.host}`, 'uploading');
            try {
                await uploadToSftp(archivePath, filename, config.sftp);
                entry.destinations.sftp = true;
                log('SFTP upload completed', 'uploading');
            } catch (err) {
                entry.errors.push(`SFTP: ${err.message}`);
                log(`SFTP upload failed: ${err.message}`, 'uploading');
            }
        }

        if (config.ftp?.enabled && config.ftp.host) {
            phase('uploading', 94, 'Uploading to FTP...');
            log(`Uploading to FTP: ${config.ftp.host}`, 'uploading');
            try {
                await uploadToFtp(archivePath, filename, config.ftp);
                entry.destinations.ftp = true;
                log('FTP upload completed', 'uploading');
            } catch (err) {
                entry.errors.push(`FTP: ${err.message}`);
                log(`FTP upload failed: ${err.message}`, 'uploading');
            }
        }

        entry.status = entry.errors.length ? 'partial' : 'success';
        phase('finalizing', 98, `Backup ${entry.status}`);
        log(`Backup finished with status: ${entry.status}`, 'finalizing');
    } catch (err) {
        const cancelled = /cancel/i.test(err.message);
        entry.status = cancelled ? 'cancelled' : 'failed';
        entry.errors.push(err.message);
        log(`${cancelled ? 'Backup cancelled' : 'Backup failed'}: ${err.message}`, cancelled ? 'cancelled' : 'failed');
        throw err;
    } finally {
        entry.finishedAt = new Date().toISOString();
        if (fs.existsSync(workDir)) {
            fs.rmSync(workDir, { recursive: true, force: true });
        }
        await appendHistory(entry);

        config.lastRun = entry.finishedAt;
        config.lastStatus = entry.status;
        config.lastError = entry.errors.length ? entry.errors.join('; ') : null;
        await saveConfig(config);
    }

    return entry;
}

function listLocalBackups() {
    ensureBackupDir();
    return fs.readdirSync(LOCAL_BACKUP_DIR)
        .filter((f) => f.startsWith('mimindesk-backup-') && f.endsWith('.zip'))
        .map((f) => {
            const full = path.join(LOCAL_BACKUP_DIR, f);
            const stat = fs.statSync(full);
            return {
                filename: f,
                sizeBytes: stat.size,
                createdAt: stat.mtime.toISOString()
            };
        })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

function resolveLocalBackupPath(filename) {
    if (!/^mimindesk-backup-[\w-]+\.zip$/.test(filename)) {
        throw new Error('Invalid backup filename.');
    }
    const full = path.join(LOCAL_BACKUP_DIR, filename);
    if (!fs.existsSync(full)) throw new Error('Backup file not found.');
    return full;
}

module.exports = {
    CONFIG_KEY,
    DEFAULT_CONFIG,
    SCHEDULE_PRESETS,
    LOCAL_BACKUP_DIR,
    loadConfig,
    saveConfig,
    sanitizeConfigForClient,
    mergeConfigUpdate,
    loadHistory,
    runBackup,
    listLocalBackups,
    resolveLocalBackupPath,
    checkPgDump,
    PG_DUMP_SETUP_GUIDES,
    installPortablePgDump: pgDumpPortable.installPortablePgDump,
    isPortableInstalled: pgDumpPortable.isPortableInstalled,
    ensureBackupDirPublic: ensureBackupDir,
    formatBytes: formatBytesPublic
};
