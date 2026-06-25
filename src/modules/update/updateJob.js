const fs = require('fs');
const path = require('path');
const updateService = require('./updateService');
const systemLogService = require('../adminLogs/systemLogService');
const { scheduleServerRestart } = require('./serverRestart');

const JOB_STATE_FILE = path.join(updateService.PROJECT_ROOT, 'logs', '.update-job.json');
const MAX_LOGS = 80;

const PHASE_LABELS = {
    idle: 'Ready',
    starting: 'Preparing update...',
    initializing: 'Setting up Git repository',
    fetching: 'Fetching from remote',
    checking_out: 'Checking out branch',
    resetting: 'Resetting working tree',
    installing: 'Installing dependencies',
    restarting: 'Restarting server',
    completed: 'Update complete',
    failed: 'Update failed'
};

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
        logs: []
    };
}

let updateJob = createIdleJob();

function persistJob() {
    try {
        fs.mkdirSync(path.dirname(JOB_STATE_FILE), { recursive: true });
        fs.writeFileSync(JOB_STATE_FILE, JSON.stringify(updateJob), 'utf8');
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
            parsed.error = 'Update interrupted (server restarted). Please try again.';
            parsed.finishedAt = new Date().toISOString();
        }
        updateJob = { ...createIdleJob(), ...parsed, logs: parsed.logs || [] };
        persistJob();
    } catch {
        updateJob = createIdleJob();
    }
}

loadPersistedJob();

function appendLog(message, phase) {
    const entry = {
        at: new Date().toISOString(),
        phase: phase || updateJob.phase,
        message
    };
    const logs = [...(updateJob.logs || []), entry];
    if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS);
    updateJob.logs = logs;
    try {
        systemLogService.logTools(message, { phase: phase || updateJob.phase, module: 'update' });
    } catch {
        // non-fatal
    }
}

function setProgress(partial) {
    if (partial.message && partial.message !== updateJob.message) {
        appendLog(partial.message, partial.phase || updateJob.phase);
    } else if (partial.phase && partial.phase !== updateJob.phase) {
        appendLog(PHASE_LABELS[partial.phase] || partial.phase, partial.phase);
    }
    updateJob = { ...updateJob, ...partial };
    persistJob();
}

function getUpdateProgress() {
    return JSON.parse(JSON.stringify(updateJob));
}

function isRunning() {
    return updateJob.status === 'running';
}

async function runUpdateJob() {
    if (isRunning()) return { started: false, job: getUpdateProgress() };

    updateJob = {
        ...createIdleJob(),
        status: 'running',
        phase: 'starting',
        percent: 5,
        message: PHASE_LABELS.starting,
        startedAt: new Date().toISOString(),
        logs: []
    };
    persistJob();
    appendLog('Application update started', 'starting');

    setImmediate(async () => {
        try {
            const config = await updateService.loadConfig();
            const result = await updateService.performGitUpdate(config, (progress) => {
                setProgress({
                    status: 'running',
                    phase: progress.phase,
                    percent: progress.percent,
                    message: progress.message
                });
            });

            const nextConfig = {
                ...config,
                lastUpdateAt: new Date().toISOString(),
                lastCommit: result.commit,
                lastMessage: result.subject
            };
            await updateService.saveConfig(nextConfig);

            const willRestart = config.restartAfterUpdate !== false;
            setProgress({
                status: 'completed',
                phase: willRestart ? 'restarting' : 'completed',
                percent: 100,
                message: willRestart
                    ? `Updated to ${result.commit}: ${result.subject}. Restarting server...`
                    : `Updated to ${result.commit}: ${result.subject}`,
                finishedAt: new Date().toISOString(),
                result: {
                    branch: result.branch,
                    commit: result.commit,
                    subject: result.subject,
                    restartScheduled: willRestart
                },
                error: null
            });
            appendLog(`Update completed at ${result.commit}`, 'completed');

            if (willRestart) {
                appendLog('Scheduling server restart...', 'restarting');
                scheduleServerRestart(updateService.PROJECT_ROOT);
            }
        } catch (err) {
            const safeMsg = updateService.redactSecrets(err.message || 'Update failed');
            setProgress({
                status: 'failed',
                phase: 'failed',
                percent: updateJob.percent || 0,
                message: safeMsg,
                finishedAt: new Date().toISOString(),
                error: safeMsg
            });
            appendLog(safeMsg, 'failed');
            try {
                systemLogService.logError(`App update failed: ${safeMsg}`);
            } catch {
                // non-fatal
            }
        }
    });

    return { started: true, job: getUpdateProgress() };
}

module.exports = {
    getUpdateProgress,
    isRunning,
    startUpdateJob: runUpdateJob
};
