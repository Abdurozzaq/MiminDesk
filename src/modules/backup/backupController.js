const backupService = require('./backupService');
const backupScheduler = require('./backupScheduler');
const pgDumpInstallJob = require('./pgDumpInstallJob');
const backupRunJob = require('./backupRunJob');
const systemLogService = require('../adminLogs/systemLogService');
const fs = require('fs');

const getConfig = async (req, res) => {
    try {
        const config = await backupService.loadConfig();
        const history = await backupService.loadHistory();
        const localFiles = backupService.listLocalBackups();
        const pgDump = await backupService.checkPgDump();
        const installJob = pgDumpInstallJob.getInstallProgress();
        const backupRunJobState = backupRunJob.getRunProgress();
        res.json({
            success: true,
            config: backupService.sanitizeConfigForClient(config),
            presets: backupService.SCHEDULE_PRESETS,
            history,
            localFiles,
            pgDump,
            pgDumpSetup: backupService.PG_DUMP_SETUP_GUIDES,
            installJob,
            backupRunJob: backupRunJobState
        });
    } catch (err) {
        console.error('[BACKUP] getConfig failed:', err);
        systemLogService.logError(`Backup getConfig failed: ${err.message}`);
        res.status(500).json({ error: 'Failed to load backup configuration.' });
    }
};

const updateConfig = async (req, res) => {
    try {
        const current = await backupService.loadConfig();
        const next = backupService.mergeConfigUpdate(current, req.body);
        await backupService.saveConfig(next);
        await backupScheduler.reloadSchedule();
        res.json({
            success: true,
            config: backupService.sanitizeConfigForClient(next)
        });
    } catch (err) {
        console.error('[BACKUP] updateConfig failed:', err);
        res.status(500).json({ error: 'Failed to save backup configuration.' });
    }
};

const runNow = async (req, res) => {
    try {
        const job = backupRunJob.getRunProgress();
        if (job.status === 'running') {
            return res.json({
                success: true,
                started: false,
                job,
                message: 'Backup already in progress.'
            });
        }

        const { started, job: newJob } = backupRunJob.startBackupRunJob();
        res.json({
            success: true,
            started,
            job: newJob,
            message: started ? 'Backup started in background.' : 'Backup already running.'
        });
    } catch (err) {
        console.error('[BACKUP] runNow failed:', err);
        res.status(500).json({ error: err.message || 'Failed to start backup.' });
    }
};

const getRunProgress = async (req, res) => {
    try {
        const job = backupRunJob.getRunProgress();
        let history = null;
        let localFiles = null;
        let config = null;

        if (job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled') {
            history = await backupService.loadHistory();
            localFiles = backupService.listLocalBackups();
            config = backupService.sanitizeConfigForClient(await backupService.loadConfig());
        }

        res.json({ success: true, job, history, localFiles, config });
    } catch (err) {
        res.status(500).json({ error: 'Failed to read backup progress.' });
    }
};

const cancelBackupRun = async (req, res) => {
    try {
        const { cancelled, job } = backupRunJob.cancelBackupRunJob();
        res.json({
            success: true,
            cancelled,
            job,
            message: cancelled ? 'Backup cancelled.' : 'No running backup to cancel.'
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to cancel backup.' });
    }
};

const downloadLocal = async (req, res) => {
    try {
        const filePath = backupService.resolveLocalBackupPath(req.params.filename);
        res.download(filePath);
    } catch (err) {
        res.status(404).json({ error: err.message });
    }
};

const deleteLocal = async (req, res) => {
    try {
        const filePath = backupService.resolveLocalBackupPath(req.params.filename);
        fs.unlinkSync(filePath);
        res.json({ success: true });
    } catch (err) {
        res.status(404).json({ error: err.message });
    }
};

const testConnection = async (req, res) => {
    const { type } = req.params;
    const body = req.body || {};

    try {
        if (type === 'sftp') {
            const SftpClient = require('ssh2-sftp-client');
            const current = await backupService.loadConfig();
            const cfg = { ...current.sftp, ...body };
            if (!body.password) cfg.password = current.sftp.password;
            const client = new SftpClient();
            await client.connect({
                host: cfg.host,
                port: cfg.port || 22,
                username: cfg.username,
                password: cfg.password
            });
            await client.end();
            return res.json({ success: true, message: 'SFTP connection successful.' });
        }

        if (type === 'ftp') {
            const { Client } = require('basic-ftp');
            const current = await backupService.loadConfig();
            const cfg = { ...current.ftp, ...body };
            if (!body.password) cfg.password = current.ftp.password;
            const client = new Client();
            await client.access({
                host: cfg.host,
                port: cfg.port || 21,
                user: cfg.username,
                password: cfg.password,
                secure: !!cfg.secure
            });
            client.close();
            return res.json({ success: true, message: 'FTP connection successful.' });
        }

        res.status(400).json({ error: 'Unknown connection type.' });
    } catch (err) {
        res.status(400).json({ error: err.message || 'Connection test failed.' });
    }
};

const getPgDumpStatus = async (req, res) => {
    try {
        const pgDump = await backupService.checkPgDump();
        res.json({
            success: true,
            pgDump,
            pgDumpSetup: backupService.PG_DUMP_SETUP_GUIDES
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to check pg_dump status.' });
    }
};


const getInstallProgress = async (req, res) => {
    try {
        const job = pgDumpInstallJob.getInstallProgress();
        let pgDump = null;
        if (job.status === 'completed' && job.result?.pgDump) {
            pgDump = job.result.pgDump;
        } else if (job.status === 'idle' || job.status === 'failed') {
            pgDump = await backupService.checkPgDump();
        }
        res.json({ success: true, job, pgDump });
    } catch (err) {
        res.status(500).json({ error: 'Failed to read install progress.' });
    }
};

const installPortablePgDump = async (req, res) => {
    const job = pgDumpInstallJob.getInstallProgress();
    if (job.status === 'running') {
        return res.json({ success: true, started: false, job, message: 'Installation already in progress.' });
    }

    const pgDump = await backupService.checkPgDump();
    const force = !!req.body?.force || !!pgDump.versionMismatch;

    const { started, job: newJob } = pgDumpInstallJob.startInstallJob(force);
    res.json({
        success: true,
        started,
        force,
        job: newJob,
        targetClientVersion: newJob.targetClientVersion || pgDump.recommendedClientVersion || null,
        targetServerVersion: newJob.targetServerVersion || pgDump.serverVersion || null,
        message: started
            ? `Portable pg_dump installation started (client ${newJob.targetClientVersion || pgDump.recommendedClientVersion || 'auto'}).`
            : 'Installation already running.'
    });
};

const cancelInstallPgDump = async (req, res) => {
    try {
        const { cancelled, job } = pgDumpInstallJob.cancelInstallJob();
        res.json({
            success: true,
            cancelled,
            job,
            message: cancelled ? 'Installation cancelled.' : 'No running installation to cancel.'
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to cancel installation.' });
    }
};

module.exports = {
    getConfig,
    updateConfig,
    runNow,
    downloadLocal,
    deleteLocal,
    testConnection,
    getPgDumpStatus,
    getInstallProgress,
    installPortablePgDump,
    cancelInstallPgDump,
    getRunProgress,
    cancelBackupRun
};
