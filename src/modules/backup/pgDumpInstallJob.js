const path = require('path');
const fs = require('fs');
const backupService = require('./backupService');
const pgDumpPortable = require('./pgDumpPortable');
const { PORTABLE_ROOT } = require('./pgDumpPortable');
const systemLogService = require('../adminLogs/systemLogService');

const JOB_STATE_FILE = path.join(PORTABLE_ROOT, '.install-job.json');
const MAX_LOGS = 100;

const PHASE_LABELS = {
    idle: 'Ready',
    starting: 'Preparing installation...',
    downloading: 'Downloading PostgreSQL client...',
    extracting: 'Extracting archive...',
    installing: 'Installing portable binaries...',
    verifying: 'Verifying pg_dump...',
    completed: 'Installation complete',
    failed: 'Installation failed',
    cancelled: 'Installation cancelled',
    already_installed: 'Already installed'
};

let cancelRequested = false;
const abortHandlers = [];
let lastDownloadLogAt = 0;
let lastDownloadLogPercent = 0;

function createIdleJob() {
    return {
        status: 'idle',
        phase: 'idle',
        percent: 0,
        message: PHASE_LABELS.idle,
        startedAt: null,
        finishedAt: null,
        error: null,
        result: null,
        downloadBytes: 0,
        downloadTotal: 0,
        targetServerVersion: null,
        targetClientVersion: null,
        logs: []
    };
}

let installJob = createIdleJob();

function persistJob() {
    try {
        fs.mkdirSync(PORTABLE_ROOT, { recursive: true });
        fs.writeFileSync(JOB_STATE_FILE, JSON.stringify(installJob), 'utf8');
    } catch {
        // non-fatal
    }
}

function loadPersistedJob() {
    if (!fs.existsSync(JOB_STATE_FILE)) return;
    try {
        const parsed = JSON.parse(fs.readFileSync(JOB_STATE_FILE, 'utf8'));
        if (parsed.status === 'running') {
            parsed.status = 'failed';
            parsed.phase = 'failed';
            parsed.error = 'Installation interrupted (server restarted). Please try again.';
            parsed.finishedAt = new Date().toISOString();
            parsed.logs = parsed.logs || [];
            parsed.logs.push({
                at: new Date().toISOString(),
                phase: 'failed',
                message: parsed.error
            });
        }
        installJob = { ...createIdleJob(), ...parsed, logs: parsed.logs || [] };
        persistJob();
    } catch {
        installJob = createIdleJob();
    }
}

loadPersistedJob();

function appendLog(message, phase) {
    const entry = {
        at: new Date().toISOString(),
        phase: phase || installJob.phase,
        message
    };
    const logs = [...(installJob.logs || []), entry];
    if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS);
    installJob.logs = logs;
    try {
        systemLogService.logTools(message, { phase: phase || installJob.phase });
    } catch {
        // non-fatal
    }
}

function setProgress(partial) {
    const skipLog = partial.skipLog === true;
    if (!skipLog) {
        if (partial.message && partial.message !== installJob.message) {
            appendLog(partial.message, partial.phase || installJob.phase);
        } else if (partial.phase && partial.phase !== installJob.phase) {
            appendLog(PHASE_LABELS[partial.phase] || partial.phase, partial.phase);
        }
    }
    const { skipLog: _skip, ...rest } = partial;
    installJob = { ...installJob, ...rest };
    persistJob();
}

function getInstallProgress() {
    return JSON.parse(JSON.stringify(installJob));
}

function isCancelled() {
    return cancelRequested;
}

function registerAbortHandler(fn) {
    if (typeof fn === 'function') abortHandlers.push(fn);
}

function runAbortHandlers() {
    abortHandlers.splice(0).forEach((fn) => {
        try { fn(); } catch { /* ignore */ }
    });
}

function cleanupTmpInstall() {
    const tmpDir = path.join(PORTABLE_ROOT, '.tmp-install');
    if (fs.existsSync(tmpDir)) {
        try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch { /* ignore */ }
    }
}

function mapDownloadProgress(downloaded, total) {
    if (isCancelled()) return;
    const now = Date.now();

    if (!total) {
        const message = `Downloading... ${formatBytes(downloaded)}`;
        setProgress({
            phase: 'downloading',
            status: 'running',
            percent: Math.min(installJob.percent + 1, 74),
            message,
            downloadBytes: downloaded,
            downloadTotal: 0,
            skipLog: true
        });
        if (now - lastDownloadLogAt >= 3000) {
            appendLog(message, 'downloading');
            lastDownloadLogAt = now;
            persistJob();
        }
        return;
    }

    const ratio = downloaded / total;
    const percent = Math.round(5 + ratio * 70);
    const message = `Downloading... ${formatBytes(downloaded)} / ${formatBytes(total)} (${percent}%)`;
    const shouldLog = now - lastDownloadLogAt >= 3000
        || percent - lastDownloadLogPercent >= 5
        || percent >= 99;

    setProgress({
        phase: 'downloading',
        status: 'running',
        percent,
        message,
        downloadBytes: downloaded,
        downloadTotal: total,
        skipLog: true
    });

    if (shouldLog) {
        appendLog(message, 'downloading');
        lastDownloadLogAt = now;
        lastDownloadLogPercent = percent;
        persistJob();
    }
}

function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

async function runInstallJob(force) {
    cancelRequested = false;
    abortHandlers.length = 0;
    lastDownloadLogAt = 0;
    lastDownloadLogPercent = 0;

    try {
        const target = await pgDumpPortable.resolveInstallTarget();

        setProgress({
            status: 'running',
            phase: 'starting',
            percent: 2,
            message: `Preparing PostgreSQL ${target.clientVersion} client for database ${target.serverVersion}...`,
            startedAt: new Date().toISOString(),
            finishedAt: null,
            error: null,
            result: null,
            targetServerVersion: target.serverVersion,
            targetClientVersion: target.clientVersion,
            logs: [
                { at: new Date().toISOString(), phase: 'starting', message: 'Job started' },
                { at: new Date().toISOString(), phase: 'starting', message: `MiminDesk database: PostgreSQL ${target.serverVersion}` },
                { at: new Date().toISOString(), phase: 'starting', message: `Target pg_dump client: ${target.clientVersion}` }
            ]
        });

        const result = await backupService.installPortablePgDump({
            force,
            shouldCancel: isCancelled,
            registerAbort: registerAbortHandler,
            onPhase(phase, percent, message) {
                if (isCancelled()) return;
                setProgress({
                    phase,
                    percent,
                    message: message || PHASE_LABELS[phase] || phase,
                    status: 'running'
                });
            },
            onProgress: mapDownloadProgress,
            onLog(message) {
                if (!isCancelled()) appendLog(message, installJob.phase);
            }
        });

        if (isCancelled()) {
            throw new Error('Installation cancelled');
        }

        if (result.alreadyInstalled) {
            const pgDump = await backupService.checkPgDump();
            setProgress({
                status: 'completed',
                phase: 'already_installed',
                percent: 100,
                message: 'Portable pg_dump is already installed.',
                finishedAt: new Date().toISOString(),
                result: { ...result, pgDump }
            });
            return;
        }

        setProgress({
            phase: 'verifying',
            percent: 96,
            message: PHASE_LABELS.verifying,
            status: 'running'
        });

        const pgDump = await backupService.checkPgDump();
        setProgress({
            status: 'completed',
            phase: 'completed',
            percent: 100,
            message: 'Portable pg_dump installed successfully.',
            finishedAt: new Date().toISOString(),
            result: { ...result, pgDump }
        });
    } catch (err) {
        cleanupTmpInstall();
        const cancelled = isCancelled() || /cancel/i.test(err.message);
        setProgress({
            status: cancelled ? 'cancelled' : 'failed',
            phase: cancelled ? 'cancelled' : 'failed',
            percent: installJob.percent || 0,
            message: cancelled ? PHASE_LABELS.cancelled : PHASE_LABELS.failed,
            error: err.message || 'Installation failed',
            finishedAt: new Date().toISOString()
        });
    } finally {
        cancelRequested = false;
        abortHandlers.length = 0;
    }
}

function startInstallJob(force = false) {
    if (installJob.status === 'running') {
        return { started: false, job: getInstallProgress() };
    }

    installJob = {
        ...createIdleJob(),
        status: 'running',
        phase: 'starting',
        percent: 0,
        message: PHASE_LABELS.starting,
        startedAt: new Date().toISOString(),
        logs: [{ at: new Date().toISOString(), phase: 'starting', message: 'Queued installation job' }]
    };
    persistJob();

    setImmediate(() => {
        runInstallJob(force).catch((err) => {
            setProgress({
                status: 'failed',
                phase: 'failed',
                error: err.message,
                finishedAt: new Date().toISOString()
            });
        });
    });

    return { started: true, job: getInstallProgress() };
}

function cancelInstallJob() {
    if (installJob.status !== 'running') {
        return { cancelled: false, job: getInstallProgress() };
    }
    cancelRequested = true;
    appendLog('Cancel requested — stopping installation...', 'cancelled');
    persistJob();
    runAbortHandlers();
    cleanupTmpInstall();
    return { cancelled: true, job: getInstallProgress() };
}

function resetJobState() {
    cancelRequested = false;
    abortHandlers.length = 0;
    installJob = createIdleJob();
    persistJob();
}

module.exports = {
    getInstallProgress,
    startInstallJob,
    cancelInstallJob,
    resetJobState,
    PHASE_LABELS
};
