const systemLogService = require('./systemLogService');
const serverCacheService = require('./serverCacheService');
const backupRunJob = require('../backup/backupRunJob');
const pgDumpInstallJob = require('../backup/pgDumpInstallJob');
const backupService = require('../backup/backupService');

const getLogs = async (req, res) => {
    try {
        const category = req.query.category || 'runtime';
        const limit = Math.min(parseInt(req.query.limit, 10) || 200, 500);

        if (!systemLogService.CATEGORIES.includes(category)) {
            return res.status(400).json({ error: 'Invalid log category.' });
        }

        const logs = systemLogService.readLogs(category, limit);
        const stats = systemLogService.getStats();
        const backupRunJobState = backupRunJob.getRunProgress();
        const installJobState = pgDumpInstallJob.getInstallProgress();

        res.json({
            success: true,
            category,
            logs,
            stats,
            jobs: {
                backupRun: backupRunJobState,
                pgDumpInstall: installJobState
            }
        });
    } catch (err) {
        console.error('[ADMIN LOGS] getLogs failed:', err);
        res.status(500).json({ error: 'Failed to load logs.' });
    }
};

const getOverview = async (req, res) => {
    try {
        const stats = systemLogService.getStats();
        const backupRunJobState = backupRunJob.getRunProgress();
        const installJobState = pgDumpInstallJob.getInstallProgress();
        const history = await backupService.loadHistory();

        res.json({
            success: true,
            stats,
            jobs: {
                backupRun: backupRunJobState,
                pgDumpInstall: installJobState
            },
            backupHistoryCount: history.length
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to load log overview.' });
    }
};

const clearLogs = async (req, res) => {
    try {
        const category = req.body?.category;
        if (category) {
            if (!systemLogService.CATEGORIES.includes(category)) {
                return res.status(400).json({ error: 'Invalid log category.' });
            }
            systemLogService.clearCategory(category);
            systemLogService.logRuntime(`Log category cleared: ${category}`);
            return res.json({ success: true, message: `${category} logs cleared.` });
        }

        systemLogService.clearAllLogs();
        serverCacheService.resetBackgroundJobs();

        res.json({
            success: true,
            message: 'All system logs cleared and idle job states reset.'
        });
    } catch (err) {
        systemLogService.logError(`Clear logs failed: ${err.message}`);
        res.status(500).json({ error: 'Failed to clear logs.' });
    }
};

const clearCache = async (req, res) => {
    try {
        const result = await serverCacheService.clearServerCache();
        res.json({ success: true, ...result });
    } catch (err) {
        systemLogService.logError(`Clear cache failed: ${err.message}`);
        res.status(500).json({ error: err.message || 'Failed to clear server cache.' });
    }
};

module.exports = {
    getLogs,
    getOverview,
    clearLogs,
    clearCache
};
