const path = require('path');
const { spawn } = require('child_process');
const systemLogService = require('../adminLogs/systemLogService');

function isManagedProcess() {
    return Boolean(
        process.env.PM2_HOME
        || process.env.pm_id
        || process.env.NODEMON
        || process.env.FOREVER
    );
}

function scheduleServerRestart(projectRoot, delayMs = 2500) {
    setTimeout(() => {
        try {
            systemLogService.logRuntime('Restarting server after application update...');

            if (isManagedProcess()) {
                systemLogService.logRuntime('Managed process detected — exiting for supervisor restart.');
                process.exit(0);
                return;
            }

            const serverEntry = path.join(projectRoot, 'src', 'server.js');
            const child = spawn(process.execPath, [serverEntry], {
                cwd: projectRoot,
                detached: true,
                stdio: 'ignore',
                env: process.env,
                windowsHide: true
            });
            child.unref();

            process.exit(0);
        } catch (err) {
            try {
                systemLogService.logError(`Server restart failed: ${err.message}`);
            } catch {
                // non-fatal
            }
        }
    }, delayMs);
}

module.exports = {
    isManagedProcess,
    scheduleServerRestart
};
