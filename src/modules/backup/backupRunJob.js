const path = require('path');
const fs = require('fs');
const backupService = require('./backupService');

const JOB_STATE_FILE = path.join(backupService.LOCAL_BACKUP_DIR, '.backup-run-job.json');
const systemLogService = require('../adminLogs/systemLogService');
const MAX_LOGS = 120;

const PHASE_LABELS = {
    idle: 'Ready',
    starting: 'Starting backup...',
    preparing: 'Preparing backup...',
    database: 'Dumping database...',
    archive: 'Creating archive...',
    uploading: 'Uploading to remote...',
    finalizing: 'Finalizing backup...',
    completed: 'Backup complete',
    failed: 'Backup failed',
    cancelled: 'Backup cancelled'
};

let cancelRequested = false;
const abortHandlers = [];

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
        filename: null,
        logs: []
    };
}

let runJob = createIdleJob();

function persistJob() {
    try {
        backupService.ensureBackupDirPublic();
        fs.writeFileSync(JOB_STATE_FILE, JSON.stringify(runJob), 'utf8');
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
            parsed.error = 'Backup interrupted (server restarted). Please try again.';
            parsed.finishedAt = new Date().toISOString();
            parsed.logs = parsed.logs || [];
            parsed.logs.push({
                at: new Date().toISOString(),
                phase: 'failed',
                message: parsed.error
            });
        }
        runJob = { ...createIdleJob(), ...parsed, logs: parsed.logs || [] };
        persistJob();
    } catch {
        runJob = createIdleJob();
    }
}

try {
    backupService.ensureBackupDirPublic();
} catch {
    // ignore
}

loadPersistedJob();

function appendLog(message, phase) {
    const entry = {
        at: new Date().toISOString(),
        phase: phase || runJob.phase,
        message
    };
    const logs = [...(runJob.logs || []), entry];
    if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS);
    runJob.logs = logs;
    try {
        systemLogService.logBackup(message, { phase: phase || runJob.phase });
    } catch {
        // non-fatal
    }
}

function setProgress(partial) {
    const skipLog = partial.skipLog === true;
    if (!skipLog) {
        if (partial.message && partial.message !== runJob.message) {
            appendLog(partial.message, partial.phase || runJob.phase);
        } else if (partial.phase && partial.phase !== runJob.phase) {
            appendLog(PHASE_LABELS[partial.phase] || partial.phase, partial.phase);
        }
    }
    const { skipLog: _skip, ...rest } = partial;
    runJob = { ...runJob, ...rest };
    persistJob();
}

function getRunProgress() {
    return JSON.parse(JSON.stringify(runJob));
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

async function runBackupJob() {
    cancelRequested = false;
    abortHandlers.length = 0;

    try {
        setProgress({
            status: 'running',
            phase: 'starting',
            percent: 3,
            message: 'Starting manual backup in background...',
            startedAt: new Date().toISOString(),
            finishedAt: null,
            error: null,
            result: null,
            filename: null,
            logs: [{ at: new Date().toISOString(), phase: 'starting', message: 'Backup job queued' }]
        });

        const result = await backupService.runBackup('manual', {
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
            onLog(message, phase) {
                if (isCancelled()) return;
                appendLog(message, phase || runJob.phase);
                persistJob();
            }
        });

        if (isCancelled()) throw new Error('Backup cancelled');

        setProgress({
            status: result.status === 'failed' ? 'failed' : 'completed',
            phase: result.status === 'failed' ? 'failed' : 'completed',
            percent: 100,
            message: result.status === 'failed'
                ? (result.errors?.[0] || PHASE_LABELS.failed)
                : `Backup ${result.status}: ${result.filename} (${backupService.formatBytes(result.sizeBytes)})`,
            finishedAt: new Date().toISOString(),
            filename: result.filename,
            result,
            error: result.status === 'failed' ? (result.errors?.join('; ') || PHASE_LABELS.failed) : null
        });
    } catch (err) {
        const cancelled = isCancelled() || /cancel/i.test(err.message);
        setProgress({
            status: cancelled ? 'cancelled' : 'failed',
            phase: cancelled ? 'cancelled' : 'failed',
            percent: runJob.percent || 0,
            message: cancelled ? PHASE_LABELS.cancelled : PHASE_LABELS.failed,
            error: err.message || 'Backup failed',
            finishedAt: new Date().toISOString()
        });
    } finally {
        cancelRequested = false;
        abortHandlers.length = 0;
        persistJob();
    }
}

function startBackupRunJob() {
    if (runJob.status === 'running') {
        return { started: false, job: getRunProgress() };
    }

    runJob = {
        ...createIdleJob(),
        status: 'running',
        phase: 'starting',
        percent: 0,
        message: PHASE_LABELS.starting,
        startedAt: new Date().toISOString(),
        logs: [{ at: new Date().toISOString(), phase: 'starting', message: 'Queued backup job' }]
    };
    persistJob();

    setImmediate(() => {
        runBackupJob().catch((err) => {
            setProgress({
                status: 'failed',
                phase: 'failed',
                error: err.message,
                finishedAt: new Date().toISOString()
            });
        });
    });

    return { started: true, job: getRunProgress() };
}

function cancelBackupRunJob() {
    if (runJob.status !== 'running') {
        return { cancelled: false, job: getRunProgress() };
    }
    cancelRequested = true;
    appendLog('Cancel requested — stopping backup...', 'cancelled');
    persistJob();
    runAbortHandlers();
    return { cancelled: true, job: getRunProgress() };
}

function resetJobState() {
    cancelRequested = false;
    abortHandlers.length = 0;
    runJob = createIdleJob();
    persistJob();
}

module.exports = {
    getRunProgress,
    startBackupRunJob,
    cancelBackupRunJob,
    resetJobState,
    PHASE_LABELS
};
