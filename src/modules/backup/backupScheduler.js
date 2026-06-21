const cron = require('node-cron');
const { dbState } = require('../../config/database');
const backupService = require('./backupService');
const systemLogService = require('../adminLogs/systemLogService');

let scheduledTask = null;
let isRunning = false;

async function executeScheduledBackup() {
    if (isRunning) {
        const msg = 'Skipped scheduled run — previous backup still in progress.';
        console.log('[BACKUP]', msg);
        systemLogService.logBackup(msg, { trigger: 'scheduled' });
        return;
    }
    if (!dbState.isConnected) return;

    isRunning = true;
    try {
        const config = await backupService.loadConfig();
        if (!config.enabled) return;
        console.log('[BACKUP] Starting scheduled backup...');
        systemLogService.logBackup('Starting scheduled backup...', { trigger: 'scheduled' });
        const result = await backupService.runBackup('scheduled');
        console.log(`[BACKUP] Scheduled backup finished: ${result.status} (${result.filename})`);
        systemLogService.logBackup(`Scheduled backup finished: ${result.status} (${result.filename})`, {
            trigger: 'scheduled',
            status: result.status
        });
    } catch (err) {
        console.error('[BACKUP] Scheduled backup failed:', err.message);
        systemLogService.logError(`Scheduled backup failed: ${err.message}`, { trigger: 'scheduled' });
    } finally {
        isRunning = false;
    }
}

async function reloadSchedule() {
    if (scheduledTask) {
        scheduledTask.stop();
        scheduledTask = null;
    }

    if (!dbState.isConnected) return;

    try {
        const config = await backupService.loadConfig();
        if (!config.enabled) {
            console.log('[BACKUP] Scheduler disabled.');
            systemLogService.logRuntime('Backup scheduler disabled');
            return;
        }

        const expression = config.cronExpression || '0 2 * * *';
        if (!cron.validate(expression)) {
            console.error('[BACKUP] Invalid cron expression:', expression);
            systemLogService.logError(`Invalid backup cron expression: ${expression}`);
            return;
        }

        scheduledTask = cron.schedule(expression, executeScheduledBackup, {
            scheduled: true,
            timezone: process.env.BACKUP_TZ || 'Asia/Jakarta'
        });

        const msg = `Scheduler active: ${expression} (${process.env.BACKUP_TZ || 'Asia/Jakarta'})`;
        console.log(`[BACKUP] ${msg}`);
        systemLogService.logRuntime(msg, { module: 'backupScheduler' });
    } catch (err) {
        console.error('[BACKUP] Failed to load schedule:', err.message);
        systemLogService.logError(`Failed to load backup schedule: ${err.message}`);
    }
}

function initBackupScheduler() {
    if (dbState.isConnected && dbState.isInitialized) {
        reloadSchedule();
    }

    const checkInterval = setInterval(() => {
        if (dbState.isConnected && dbState.isInitialized && !scheduledTask) {
            reloadSchedule();
            clearInterval(checkInterval);
        }
    }, 3000);
}

module.exports = {
    initBackupScheduler,
    reloadSchedule,
    executeScheduledBackup
};
