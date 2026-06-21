const path = require('path');
const fs = require('fs');
const backupService = require('../backup/backupService');
const backupRunJob = require('../backup/backupRunJob');
const pgDumpInstallJob = require('../backup/pgDumpInstallJob');
const systemLogService = require('./systemLogService');

const PROJECT_ROOT = path.join(__dirname, '../../..');
const BACKUP_DIR = backupService.LOCAL_BACKUP_DIR;
const PG_TMP = path.join(PROJECT_ROOT, 'tools', 'postgresql', '.tmp-install');

function removeDirSafe(dirPath) {
    if (!fs.existsSync(dirPath)) return false;
    try {
        fs.rmSync(dirPath, { recursive: true, force: true });
        return true;
    } catch {
        return false;
    }
}

function cleanTempDirectories() {
    const removed = [];
    if (removeDirSafe(PG_TMP)) removed.push('tools/postgresql/.tmp-install');

    if (fs.existsSync(BACKUP_DIR)) {
        for (const name of fs.readdirSync(BACKUP_DIR)) {
            if (!name.startsWith('.tmp-')) continue;
            const full = path.join(BACKUP_DIR, name);
            if (removeDirSafe(full)) removed.push(`backups/${name}`);
        }
    }

    return removed;
}

function resetBackgroundJobs() {
    const results = { backupRun: false, pgDumpInstall: false, blocked: [] };

    const backupJob = backupRunJob.getRunProgress();
    if (backupJob.status === 'running') {
        results.blocked.push('backup run');
    } else {
        backupRunJob.resetJobState();
        results.backupRun = true;
    }

    const installJob = pgDumpInstallJob.getInstallProgress();
    if (installJob.status === 'running') {
        results.blocked.push('pg_dump install');
    } else {
        pgDumpInstallJob.resetJobState();
        results.pgDumpInstall = true;
    }

    return results;
}

async function clearServerCache() {
    const tempRemoved = cleanTempDirectories();
    const jobReset = resetBackgroundJobs();

    systemLogService.logRuntime('Server cache cleared by admin', {
        tempRemoved,
        jobReset
    });

    return {
        tempRemoved,
        jobReset,
        message: jobReset.blocked.length
            ? `Cache cleared. Running jobs skipped: ${jobReset.blocked.join(', ')}`
            : 'Server cache and temp files cleared.'
    };
}

module.exports = {
    clearServerCache,
    cleanTempDirectories,
    resetBackgroundJobs
};
