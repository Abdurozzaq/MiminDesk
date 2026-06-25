const updateService = require('./updateService');
const updateJob = require('./updateJob');
const systemLogService = require('../adminLogs/systemLogService');

const getStatus = async (req, res) => {
    try {
        const config = await updateService.loadConfig();
        const git = updateService.getLocalGitInfo();
        const job = updateJob.getUpdateProgress();
        res.json({
            success: true,
            config: updateService.sanitizeConfigForClient(config),
            git,
            job,
            defaults: {
                repoUrl: updateService.DEFAULT_CONFIG.repoUrl,
                branch: updateService.DEFAULT_CONFIG.branch
            }
        });
    } catch (err) {
        console.error('[UPDATE] getStatus failed:', err);
        res.status(500).json({ error: 'Failed to load update settings.' });
    }
};

const saveSettings = async (req, res) => {
    try {
        const current = await updateService.loadConfig();
        const next = updateService.mergeConfigUpdate(current, req.body || {});
        if (!next.repoUrl) {
            return res.status(400).json({ error: 'Repository URL is required.' });
        }
        if (!next.branch) {
            return res.status(400).json({ error: 'Branch name is required.' });
        }
        next.repoUrl = updateService.normalizeRepoUrl(next.repoUrl);

        if (req.body.detect !== false) {
            const detection = await updateService.detectRepository({ repoUrl: next.repoUrl });
            next.useAuth = detection.needsAuth;
            if (detection.defaultBranch && !req.body.branch) {
                next.branch = detection.defaultBranch;
            }
            if (detection.needsAuth && next.token) {
                await updateService.verifyRepositoryAccess(next);
            }
        }

        await updateService.saveConfig(next);
        const gitSetup = updateService.ensureGitRepository(next);
        systemLogService.logTools('Application update settings saved', {
            repoUrl: next.repoUrl,
            branch: next.branch,
            useAuth: next.useAuth,
            gitInit: gitSetup.didInit
        });
        res.json({
            success: true,
            config: updateService.sanitizeConfigForClient(next),
            git: updateService.getLocalGitInfo(),
            gitSetup
        });
    } catch (err) {
        console.error('[UPDATE] saveSettings failed:', err);
        res.status(400).json({ error: updateService.redactSecrets(err.message || 'Failed to save settings.') });
    }
};

const detectRepo = async (req, res) => {
    try {
        const current = await updateService.loadConfig();
        const merged = updateService.mergeConfigUpdate(current, req.body || {});
        const detection = await updateService.detectRepository({ repoUrl: merged.repoUrl });
        res.json({ success: true, detection });
    } catch (err) {
        console.error('[UPDATE] detectRepo failed:', err);
        res.status(400).json({ error: updateService.redactSecrets(err.message || 'Repository detection failed.') });
    }
};

const listBranches = async (req, res) => {
    try {
        const current = await updateService.loadConfig();
        const merged = updateService.mergeConfigUpdate(current, req.body || {});
        const data = await updateService.listBranches(merged);
        res.json({ success: true, ...data });
    } catch (err) {
        console.error('[UPDATE] listBranches failed:', err);
        res.status(400).json({ error: updateService.redactSecrets(err.message || 'Failed to list branches.') });
    }
};

const runUpdate = async (req, res) => {
    try {
        if (updateService.hasBlockingDirtyState()) {
            return res.status(400).json({
                error: 'Working tree has uncommitted changes to tracked files. Commit or stash them before updating.'
            });
        }

        const { started, job } = await updateJob.startUpdateJob();
        res.json({
            success: true,
            started,
            job,
            message: started ? 'Update started in background.' : 'Update already in progress.'
        });
    } catch (err) {
        console.error('[UPDATE] runUpdate failed:', err);
        res.status(500).json({ error: updateService.redactSecrets(err.message || 'Failed to start update.') });
    }
};

const getProgress = async (req, res) => {
    try {
        const job = updateJob.getUpdateProgress();
        let config = null;
        let git = null;
        if (job.status === 'completed') {
            config = updateService.sanitizeConfigForClient(await updateService.loadConfig());
            git = updateService.getLocalGitInfo();
        }
        res.json({ success: true, job, config, git });
    } catch (err) {
        res.status(500).json({ error: 'Failed to read update progress.' });
    }
};

module.exports = {
    getStatus,
    saveSettings,
    detectRepo,
    listBranches,
    runUpdate,
    getProgress
};
