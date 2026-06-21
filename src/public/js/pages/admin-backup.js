let currentConfig = null;
let pgDumpSetup = null;
let activePgDumpGuide = 'portable';
let lastPgDumpStatus = null;
let lastInstallJob = null;
let pgDumpPollTimer = null;
let renderedLogCount = 0;
const PGDUMP_POLL_MS = 3000;
let lastBackupRunJob = null;
let backupRunPollTimer = null;
let renderedBackupRunLogCount = 0;
const BACKUP_RUN_POLL_MS = 3000;

const FALLBACK_PG_DUMP_SETUP = {
    portable: {
        label: 'Recommended',
        steps: [
            { title: 'One-click from Admin Backup page', command: 'Click "Install Portable pg_dump" button' },
            { title: 'Or run in project root', command: 'npm run setup:pgdump' },
            { title: 'Verify', command: 'npm run setup:pgdump' }
        ]
    },
    linux: {
        label: 'Linux',
        steps: [
            { title: 'Ubuntu / Debian', command: 'sudo apt update && sudo apt install -y postgresql-client' },
            { title: 'RHEL / CentOS / Fedora', command: 'sudo dnf install -y postgresql' },
            { title: 'Alpine Linux', command: 'apk add postgresql-client' },
            { title: 'Verify installation', command: 'pg_dump --version' },
            { title: 'Optional — custom path in .env', command: 'PG_DUMP_PATH=/usr/bin/pg_dump' }
        ]
    },
    windows: {
        label: 'Windows',
        steps: [
            { title: 'Recommended — portable in project', command: 'npm run setup:pgdump' },
            { title: 'Install via winget', command: 'winget install PostgreSQL.PostgreSQL --accept-package-agreements' },
            { title: 'Install via Chocolatey', command: 'choco install postgresql -y' },
            { title: 'Manual — add PostgreSQL bin to PATH', command: 'setx PATH "%PATH%;C:\\Program Files\\PostgreSQL\\16\\bin"' },
            { title: 'Verify in new terminal', command: 'pg_dump --version' },
            { title: 'Optional — custom path in .env', command: 'PG_DUMP_PATH=C:\\Program Files\\PostgreSQL\\16\\bin\\pg_dump.exe' }
        ]
    }
};

function getPgDumpSetup() {
    return pgDumpSetup || FALLBACK_PG_DUMP_SETUP;
}

function formatBytes(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let n = bytes;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatDateTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('id-ID');
}

function statusBadge(status) {
    const colors = {
        success: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30',
        partial: 'text-amber-600 bg-amber-50 dark:bg-amber-950/30',
        failed: 'text-red-600 bg-red-50 dark:bg-red-950/30',
        running: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30'
    };
    const cls = colors[status] || colors.failed;
    return `<span class="px-2 py-0.5 rounded text-[10px] font-bold uppercase ${cls}">${status}</span>`;
}

function destLabel(dest) {
    if (!dest) return '—';
    const parts = [];
    if (dest.local) parts.push('Local');
    if (dest.sftp) parts.push('SFTP');
    if (dest.ftp) parts.push('FTP');
    return parts.length ? parts.join(', ') : '—';
}

function isInstallRunning(job) {
    const j = job || lastInstallJob;
    return j && j.status === 'running';
}

function setInstallButtonState(job) {
    const installBtn = document.getElementById('btn-install-portable-pgdump');
    const cancelBtn = document.getElementById('btn-cancel-pgdump-install');
    const running = isInstallRunning(job);

    if (installBtn) {
        installBtn.classList.toggle('hidden', running);
        installBtn.disabled = running;
    }
    if (cancelBtn) {
        cancelBtn.classList.toggle('hidden', !running);
        cancelBtn.disabled = false;
        cancelBtn.textContent = 'Cancel Install';
    }
}

function renderInstallLog(logs, options = {}) {
    const wrap = document.getElementById('pgdump-progress-log-wrap');
    const logEl = document.getElementById('pgdump-progress-log');
    if (!wrap || !logEl) return;

    const reset = options.reset === true;
    const showEmpty = options.showEmpty === true;

    if (reset || !logs || logs.length < renderedLogCount) {
        logEl.innerHTML = '';
        renderedLogCount = 0;
    }

    if (!logs || !logs.length) {
        if (showEmpty) {
            wrap.classList.remove('hidden');
            if (renderedLogCount === 0) {
                logEl.innerHTML = '<div class="text-slate-400 italic">Menunggu aktivitas...</div>';
            }
        } else if (reset) {
            wrap.classList.add('hidden');
            logEl.innerHTML = '';
        }
        return;
    }

    wrap.classList.remove('hidden');
    if (renderedLogCount === 0 && logEl.querySelector('.italic')) {
        logEl.innerHTML = '';
    }

    const wasAtBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 28;

    for (let i = renderedLogCount; i < logs.length; i++) {
        const entry = logs[i];
        const time = entry.at ? new Date(entry.at).toLocaleTimeString('id-ID') : '—';
        const phase = entry.phase ? `[${entry.phase}] ` : '';
        const row = document.createElement('div');
        row.className = 'leading-relaxed border-b border-slate-100 dark:border-slate-800/80 pb-1 last:border-0 last:pb-0';
        row.innerHTML = `<span class="text-slate-400">${time}</span> ${phase}${escapeHtml(entry.message || '')}`;
        logEl.appendChild(row);
    }
    renderedLogCount = logs.length;

    if (wasAtBottom || reset || options.scrollToBottom) {
        logEl.scrollTop = logEl.scrollHeight;
    }
}

function resetInstallLog() {
    renderedLogCount = 0;
    renderInstallLog([], { reset: true });
}

function resetProgressBarStyle() {
    const bar = document.getElementById('pgdump-progress-bar');
    if (!bar) return;
    bar.classList.remove('bg-emerald-500', 'bg-red-500', 'bg-slate-400');
    bar.classList.add('bg-orange-500');
}

function renderInstallProgress(job) {
    const panel = document.getElementById('pgdump-install-progress');
    const bar = document.getElementById('pgdump-progress-bar');
    const pctEl = document.getElementById('pgdump-progress-percent');
    const msgEl = document.getElementById('pgdump-progress-message');
    const labelEl = document.getElementById('pgdump-progress-label');
    const installBtn = document.getElementById('btn-install-portable-pgdump');

    if (!panel || !job) return;
    lastInstallJob = job;

    if (job.status === 'running') {
        panel.classList.remove('hidden');
        setInstallButtonState(job);
        resetProgressBarStyle();
        document.getElementById('pgdump-log-refresh-hint')?.classList.remove('hidden');
        const pct = Math.max(0, Math.min(100, job.percent || 0));
        bar.style.width = `${pct}%`;
        pctEl.textContent = `${pct}%`;
        msgEl.textContent = job.message || 'Working...';
        labelEl.textContent = job.phase === 'downloading'
            ? 'Downloading PostgreSQL client'
            : (job.phase === 'extracting' ? 'Extracting archive'
                : (job.phase === 'installing' ? 'Installing portable pg_dump'
                    : (job.phase === 'verifying' ? 'Verifying pg_dump' : 'Installing portable pg_dump')));
        renderInstallLog(job.logs, { showEmpty: true, scrollToBottom: renderedLogCount === 0 });
        return;
    }

    if (job.status === 'completed') {
        panel.classList.remove('hidden');
        document.getElementById('pgdump-log-refresh-hint')?.classList.add('hidden');
        bar.style.width = '100%';
        pctEl.textContent = '100%';
        msgEl.textContent = job.message || 'Done';
        labelEl.textContent = 'Installation complete';
        bar.classList.remove('bg-orange-500', 'bg-red-500');
        bar.classList.add('bg-emerald-500');
        setInstallButtonState(null);
        if (installBtn) {
            installBtn.classList.remove('hidden');
            installBtn.disabled = false;
            installBtn.textContent = 'Reinstall Portable pg_dump';
        }
        renderInstallLog(job.logs, { scrollToBottom: true });
        stopPgDumpPoll();
        return;
    }

    if (job.status === 'failed') {
        panel.classList.remove('hidden');
        document.getElementById('pgdump-log-refresh-hint')?.classList.add('hidden');
        bar.classList.remove('bg-orange-500', 'bg-emerald-500');
        bar.classList.add('bg-red-500');
        msgEl.textContent = job.error || job.message || 'Installation failed';
        labelEl.textContent = 'Installation failed';
        setInstallButtonState(null);
        if (installBtn) {
            installBtn.classList.remove('hidden');
            installBtn.disabled = false;
            installBtn.textContent = 'Retry Install';
        }
        renderInstallLog(job.logs, { scrollToBottom: true });
        stopPgDumpPoll();
        return;
    }

    if (job.status === 'cancelled') {
        panel.classList.remove('hidden');
        document.getElementById('pgdump-log-refresh-hint')?.classList.add('hidden');
        bar.classList.remove('bg-orange-500', 'bg-emerald-500');
        bar.classList.add('bg-slate-400');
        msgEl.textContent = job.message || 'Installation cancelled';
        labelEl.textContent = 'Installation cancelled';
        setInstallButtonState(null);
        if (installBtn) {
            installBtn.classList.remove('hidden');
            installBtn.disabled = false;
            installBtn.textContent = lastPgDumpStatus?.available && lastPgDumpStatus?.source === 'portable'
                ? 'Reinstall Portable pg_dump'
                : 'Install Portable pg_dump';
        }
        renderInstallLog(job.logs, { scrollToBottom: true });
        stopPgDumpPoll();
        return;
    }

    panel.classList.add('hidden');
    document.getElementById('pgdump-log-refresh-hint')?.classList.add('hidden');
    bar.style.width = '0%';
    resetProgressBarStyle();
    setInstallButtonState(null);
    resetInstallLog();
    if (installBtn && !isInstallRunning()) {
        installBtn.classList.remove('hidden');
        if (!installBtn.textContent.includes('Reinstall')) {
            installBtn.disabled = false;
        }
    }
}

function stopPgDumpPoll() {
    if (pgDumpPollTimer) {
        clearInterval(pgDumpPollTimer);
        pgDumpPollTimer = null;
    }
}

async function pollInstallProgress() {
    try {
        const res = await fetch('/api/backup/pg-dump/install/progress');
        if (!res.ok) return;
        const data = await res.json();
        if (!data.success || !data.job) return;

        renderInstallProgress(data.job);
        if (data.pgDump) renderPgDumpStatus(data.pgDump);

        if (data.job.status === 'completed' || data.job.status === 'failed' || data.job.status === 'cancelled') {
            stopPgDumpPoll();
        }
    } catch {
        // keep polling
    }
}

function startPgDumpPoll() {
    stopPgDumpPoll();
    pollInstallProgress();
    pgDumpPollTimer = setInterval(pollInstallProgress, PGDUMP_POLL_MS);
}

const BACKUP_PHASE_LABELS = {
    starting: 'Starting backup',
    preparing: 'Preparing backup',
    database: 'Dumping database',
    archive: 'Creating archive',
    uploading: 'Uploading to remote',
    finalizing: 'Finalizing backup'
};

function isBackupRunRunning(job) {
    const j = job || lastBackupRunJob;
    return j && j.status === 'running';
}

function setBackupRunButtonState(job) {
    const runBtn = document.getElementById('btn-run-backup');
    const cancelBtn = document.getElementById('btn-cancel-backup-run');
    const running = isBackupRunRunning(job);

    if (runBtn) {
        runBtn.classList.toggle('hidden', running);
        runBtn.disabled = running;
    }
    if (cancelBtn) {
        cancelBtn.classList.toggle('hidden', !running);
        cancelBtn.disabled = false;
        cancelBtn.textContent = 'Cancel Backup';
    }
}

function renderBackupRunLog(logs, options = {}) {
    const wrap = document.getElementById('backup-progress-log-wrap');
    const logEl = document.getElementById('backup-progress-log');
    if (!wrap || !logEl) return;

    const reset = options.reset === true;
    const showEmpty = options.showEmpty === true;

    if (reset || !logs || logs.length < renderedBackupRunLogCount) {
        logEl.innerHTML = '';
        renderedBackupRunLogCount = 0;
    }

    if (!logs || !logs.length) {
        if (showEmpty) {
            wrap.classList.remove('hidden');
            if (renderedBackupRunLogCount === 0) {
                logEl.innerHTML = '<div class="text-slate-400 italic">Menunggu aktivitas...</div>';
            }
        } else if (reset) {
            wrap.classList.add('hidden');
            logEl.innerHTML = '';
        }
        return;
    }

    wrap.classList.remove('hidden');
    if (renderedBackupRunLogCount === 0 && logEl.querySelector('.italic')) {
        logEl.innerHTML = '';
    }

    const wasAtBottom = logEl.scrollHeight - logEl.scrollTop - logEl.clientHeight < 28;

    for (let i = renderedBackupRunLogCount; i < logs.length; i++) {
        const entry = logs[i];
        const time = entry.at ? new Date(entry.at).toLocaleTimeString('id-ID') : '—';
        const phase = entry.phase ? `[${entry.phase}] ` : '';
        const row = document.createElement('div');
        row.className = 'leading-relaxed border-b border-slate-100 dark:border-slate-800/80 pb-1 last:border-0 last:pb-0';
        row.innerHTML = `<span class="text-slate-400">${time}</span> ${phase}${escapeHtml(entry.message || '')}`;
        logEl.appendChild(row);
    }
    renderedBackupRunLogCount = logs.length;

    if (wasAtBottom || reset || options.scrollToBottom) {
        logEl.scrollTop = logEl.scrollHeight;
    }
}

function resetBackupRunLog() {
    renderedBackupRunLogCount = 0;
    renderBackupRunLog([], { reset: true });
}

function resetBackupRunBarStyle() {
    const bar = document.getElementById('backup-progress-bar');
    if (!bar) return;
    bar.classList.remove('bg-emerald-500', 'bg-red-500', 'bg-slate-400', 'bg-amber-500');
    bar.classList.add('bg-orange-500');
}

function renderBackupRunProgress(job) {
    const panel = document.getElementById('backup-run-progress');
    const bar = document.getElementById('backup-progress-bar');
    const pctEl = document.getElementById('backup-progress-percent');
    const msgEl = document.getElementById('backup-progress-message');
    const labelEl = document.getElementById('backup-progress-label');
    const statusEl = document.getElementById('run-status');

    if (!panel || !job) return;
    lastBackupRunJob = job;

    if (job.status === 'running') {
        panel.classList.remove('hidden');
        if (statusEl) statusEl.classList.add('hidden');
        setBackupRunButtonState(job);
        resetBackupRunBarStyle();
        document.getElementById('backup-log-refresh-hint')?.classList.remove('hidden');
        const pct = Math.max(0, Math.min(100, job.percent || 0));
        bar.style.width = `${pct}%`;
        pctEl.textContent = `${pct}%`;
        msgEl.textContent = job.message || 'Working...';
        labelEl.textContent = BACKUP_PHASE_LABELS[job.phase] || 'Running backup';
        renderBackupRunLog(job.logs, { showEmpty: true, scrollToBottom: renderedBackupRunLogCount === 0 });
        return;
    }

    document.getElementById('backup-log-refresh-hint')?.classList.add('hidden');

    if (job.status === 'completed') {
        panel.classList.remove('hidden');
        bar.style.width = '100%';
        pctEl.textContent = '100%';
        msgEl.textContent = job.message || 'Backup complete';
        labelEl.textContent = job.result?.status === 'partial' ? 'Backup partial' : 'Backup complete';
        bar.classList.remove('bg-orange-500', 'bg-red-500');
        bar.classList.add(job.result?.status === 'partial' ? 'bg-amber-500' : 'bg-emerald-500');
        setBackupRunButtonState(null);
        renderBackupRunLog(job.logs, { scrollToBottom: true });
        stopBackupRunPoll();
        return;
    }

    if (job.status === 'failed') {
        panel.classList.remove('hidden');
        bar.classList.remove('bg-orange-500', 'bg-emerald-500');
        bar.classList.add('bg-red-500');
        msgEl.textContent = job.error || job.message || 'Backup failed';
        labelEl.textContent = 'Backup failed';
        setBackupRunButtonState(null);
        renderBackupRunLog(job.logs, { scrollToBottom: true });
        stopBackupRunPoll();
        return;
    }

    if (job.status === 'cancelled') {
        panel.classList.remove('hidden');
        bar.classList.remove('bg-orange-500', 'bg-emerald-500');
        bar.classList.add('bg-slate-400');
        msgEl.textContent = job.message || 'Backup cancelled';
        labelEl.textContent = 'Backup cancelled';
        setBackupRunButtonState(null);
        renderBackupRunLog(job.logs, { scrollToBottom: true });
        stopBackupRunPoll();
        return;
    }

    panel.classList.add('hidden');
    resetBackupRunBarStyle();
    setBackupRunButtonState(null);
    resetBackupRunLog();
}

function stopBackupRunPoll() {
    if (backupRunPollTimer) {
        clearInterval(backupRunPollTimer);
        backupRunPollTimer = null;
    }
}

async function pollBackupRunProgress() {
    try {
        const res = await fetch('/api/backup/run/progress');
        if (!res.ok) return;
        const data = await res.json();
        if (!data.success || !data.job) return;

        renderBackupRunProgress(data.job);

        if (data.job.status === 'completed' || data.job.status === 'failed' || data.job.status === 'cancelled') {
            stopBackupRunPoll();
            if (data.history) renderHistory(data.history);
            if (data.localFiles) renderLocalFiles(data.localFiles);
            if (data.config) applyConfigToForm(data.config);
        }
    } catch {
        // keep polling
    }
}

function startBackupRunPoll() {
    stopBackupRunPoll();
    pollBackupRunProgress();
    backupRunPollTimer = setInterval(pollBackupRunProgress, BACKUP_RUN_POLL_MS);
}

function renderPgDumpStatus(pgDump) {
    const okEl = document.getElementById('pgdump-alert-ok');
    const missingEl = document.getElementById('pgdump-alert-missing');
    const mismatchEl = document.getElementById('pgdump-alert-mismatch');
    const serverVerEl = document.getElementById('pgdump-server-version');
    const hintEl = document.getElementById('pgdump-portable-hint');
    const installBtn = document.getElementById('btn-install-portable-pgdump');
    const dbCheckbox = document.getElementById('backup-include-database');

    if (!pgDump) return;
    lastPgDumpStatus = pgDump;

    if (isInstallRunning()) {
        setInstallButtonState(lastInstallJob);
        return;
    }

    if (pgDump.serverVersion && serverVerEl) {
        serverVerEl.classList.remove('hidden');
        const required = pgDump.recommendedClientVersion
            ? ` · Required pg_dump client: ${pgDump.recommendedClientVersion}`
            : '';
        serverVerEl.textContent = `MiminDesk database: PostgreSQL ${pgDump.serverVersion}${required}`;
    } else if (serverVerEl) {
        serverVerEl.classList.add('hidden');
        serverVerEl.textContent = '';
    }

    if (pgDump.versionMismatch) {
        okEl.classList.add('hidden');
        missingEl.classList.add('hidden');
        mismatchEl.classList.remove('hidden');
        document.getElementById('pgdump-mismatch-msg').textContent = pgDump.error || 'pg_dump version does not match database server.';
        if (dbCheckbox) dbCheckbox.disabled = true;
        if (hintEl) {
            hintEl.classList.remove('hidden');
            hintEl.textContent = 'Click Reinstall to download the matching PostgreSQL client for your database version.';
        }
        if (installBtn) {
            installBtn.textContent = 'Reinstall Portable pg_dump';
            installBtn.classList.remove('hidden');
            installBtn.classList.toggle('hidden', pgDump.portableSupported === false);
        }
        return;
    }

    mismatchEl.classList.add('hidden');

    if (pgDump.available && pgDump.versionMatch !== false) {
        okEl.classList.remove('hidden');
        missingEl.classList.add('hidden');
        const sourceLabel = pgDump.source === 'portable' ? 'portable bundle' : (pgDump.source === 'env' ? '.env override' : 'system PATH');
        document.getElementById('pgdump-ok-version').textContent =
            `${pgDump.version || 'OK'} · ${sourceLabel} · ${pgDump.path}`;
        if (dbCheckbox) dbCheckbox.disabled = false;
        if (hintEl) {
            hintEl.classList.toggle('hidden', pgDump.source === 'portable');
            if (pgDump.source !== 'portable') {
                hintEl.textContent = 'Using system pg_dump. Install portable bundle for self-contained backup (no global PostgreSQL required).';
            }
        }
        if (installBtn) {
            installBtn.textContent = pgDump.source === 'portable' ? 'Reinstall Portable pg_dump' : 'Install Portable pg_dump';
            installBtn.classList.toggle('hidden', pgDump.portableSupported === false);
        }
    } else {
        okEl.classList.add('hidden');
        missingEl.classList.remove('hidden');
        document.getElementById('pgdump-missing-msg').innerHTML =
            'Click <strong>Install Portable pg_dump</strong> above or run <code class="text-orange-600">npm run setup:pgdump</code>';
        if (hintEl) hintEl.classList.remove('hidden');
        if (installBtn) {
            installBtn.textContent = 'Install Portable pg_dump';
            installBtn.classList.toggle('hidden', pgDump.portableSupported === false);
        }
    }
}

function renderPgDumpGuideSteps(platform) {
    activePgDumpGuide = platform;
    const container = document.getElementById('pgdump-guide-steps');
    if (!container) return;

    const tabClass = (id, active) => {
        const el = document.getElementById(id);
        if (el) el.className = active
            ? 'neumorph-btn-cyan py-1.5 px-3 text-[10px] font-bold font-mono'
            : 'neumorph-btn opacity-60 py-1.5 px-3 text-[10px] font-bold font-mono';
    };
    tabClass('pgdump-tab-portable', platform === 'portable');
    tabClass('pgdump-tab-linux', platform === 'linux');
    tabClass('pgdump-tab-windows', platform === 'windows');

    const guide = getPgDumpSetup()[platform];
    if (!guide) {
        container.innerHTML = '<p class="text-xs text-slate-400 font-mono">Guide not available for this platform.</p>';
        return;
    }

    container.innerHTML = guide.steps.map((step, i) => `
        <div class="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3">
            <div class="flex items-center justify-between gap-2 mb-2">
                <span class="text-[10px] font-bold uppercase text-slate-500 font-mono">${i + 1}. ${step.title}</span>
                <button type="button" onclick="copyPgDumpCommand(${i})" class="text-[10px] font-bold text-orange-600 hover:underline font-mono">Copy</button>
            </div>
            <pre class="text-[10px] font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap break-all bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded p-2">${escapeHtml(step.command)}</pre>
        </div>
    `).join('');

    window._pgDumpCommands = guide.steps.map(s => s.command);
}

function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function togglePgDumpSetup(show) {
    const panel = document.getElementById('pgdump-setup-panel');
    const shouldShow = typeof show === 'boolean' ? show : panel.classList.contains('hidden');
    panel.classList.toggle('hidden', !shouldShow);
    if (shouldShow) {
        renderPgDumpGuideSteps('portable');
    }
}

function showPgDumpGuide(platform) {
    document.getElementById('pgdump-setup-panel').classList.remove('hidden');
    renderPgDumpGuideSteps(platform);
}

async function copyPgDumpCommand(index) {
    const cmd = window._pgDumpCommands && window._pgDumpCommands[index];
    if (!cmd) return;
    try {
        await navigator.clipboard.writeText(cmd);
    } catch {
        const ta = document.createElement('textarea');
        ta.value = cmd;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
    }
}

async function recheckPgDump(btn) {
    if (btn) { btn.disabled = true; btn.textContent = 'Checking...'; }
    try {
        const res = await fetch('/api/backup/config');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (data.success) {
            if (data.pgDumpSetup) pgDumpSetup = data.pgDumpSetup;
            lastPgDumpStatus = data.pgDump;
            renderPgDumpStatus(data.pgDump);
            if (activePgDumpGuide && !document.getElementById('pgdump-setup-panel').classList.contains('hidden')) {
                renderPgDumpGuideSteps(activePgDumpGuide);
            }
        } else {
            throw new Error(data.error || 'Unknown error');
        }
    } catch (err) {
        alert('Recheck failed: ' + err.message);
    } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Recheck'; }
    }
}

async function installPortablePgDump(btn) {
    if (isInstallRunning()) return;

    if (lastPgDumpStatus?.versionMismatch && btn && !btn.textContent.includes('Reinstall')) {
        if (!confirm(
            `pg_dump tidak cocok dengan database PostgreSQL ${lastPgDumpStatus.serverVersion}.\n\n` +
            `Reinstall client ${lastPgDumpStatus.recommendedClientVersion}? (~300MB download)`
        )) return;
        btn.textContent = 'Reinstall Portable pg_dump';
    }

    const isReinstall = btn && btn.textContent.includes('Reinstall');
    const serverHint = lastPgDumpStatus?.serverVersion && lastPgDumpStatus?.recommendedClientVersion
        ? `\n\nDatabase PostgreSQL ${lastPgDumpStatus.serverVersion} → client ${lastPgDumpStatus.recommendedClientVersion}`
        : '';
    const msg = isReinstall
        ? `Re-download portable PostgreSQL client (~300MB)? Existing bundle will be replaced.${serverHint}`
        : `Download portable PostgreSQL client (~300MB) matching MiminDesk database?${serverHint}`;
    if (!confirm(msg)) return;

    resetInstallLog();
    renderInstallProgress({
        status: 'running',
        phase: 'starting',
        percent: 1,
        message: 'Starting background installation...',
        logs: [{ at: new Date().toISOString(), phase: 'starting', message: 'Starting background installation...' }]
    });

    try {
        const res = await fetch('/api/backup/pg-dump/install', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                force: isReinstall || !!lastPgDumpStatus?.versionMismatch
            })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            const hint = res.status === 404
                ? 'Server endpoint not found — restart dev server (npm run dev) or run: npm run setup:pgdump'
                : (data.error || 'Failed to start installation.');
            alert(hint);
            renderInstallProgress({ status: 'idle' });
            return;
        }

        renderInstallProgress(data.job);
        if (data.job?.status === 'running') {
            startPgDumpPoll();
        } else if (data.job?.status === 'completed') {
            if (data.job.result?.pgDump) renderPgDumpStatus(data.job.result.pgDump);
            else await recheckPgDump();
        }
    } catch (err) {
        alert('Failed to start installation: ' + err.message);
        renderInstallProgress({ status: 'failed', error: err.message });
    }
}

async function cancelInstallPgDump(btn) {
    if (!isInstallRunning()) return;
    if (!confirm('Cancel portable pg_dump installation?')) return;

    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Cancelling...';
    }

    try {
        const res = await fetch('/api/backup/pg-dump/install/cancel', { method: 'POST' });
        const data = await res.json();
        if (!res.ok || !data.success) {
            alert(data.error || 'Failed to cancel installation.');
            if (btn) {
                btn.disabled = false;
                btn.textContent = 'Cancel Install';
            }
            return;
        }
        renderInstallProgress(data.job);
        if (data.job?.status === 'running') {
            startPgDumpPoll();
        }
    } catch (err) {
        alert('Failed to cancel: ' + err.message);
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Cancel Install';
        }
    }
}

function toggleCustomCron() {
    const preset = document.getElementById('backup-preset').value;
    document.getElementById('custom-cron-wrap').classList.toggle('hidden', preset !== 'custom');
}

document.getElementById('backup-preset').addEventListener('change', toggleCustomCron);

function applyConfigToForm(config) {
    currentConfig = config;
    document.getElementById('backup-enabled').checked = !!config.enabled;
    document.getElementById('backup-preset').value = config.schedulePreset || 'daily_2am';
    document.getElementById('backup-cron').value = config.cronExpression || '0 2 * * *';
    document.getElementById('backup-include-project').checked = config.includeProject !== false;
    document.getElementById('backup-include-database').checked = config.includeDatabase !== false;

    document.getElementById('local-enabled').checked = config.local?.enabled !== false;
    document.getElementById('local-retention').value = config.local?.retentionDays || 14;

    document.getElementById('sftp-enabled').checked = !!config.sftp?.enabled;
    document.getElementById('sftp-host').value = config.sftp?.host || '';
    document.getElementById('sftp-port').value = config.sftp?.port || 22;
    document.getElementById('sftp-user').value = config.sftp?.username || '';
    document.getElementById('sftp-pass').value = '';
    document.getElementById('sftp-path').value = config.sftp?.remotePath || '/backups';

    document.getElementById('ftp-enabled').checked = !!config.ftp?.enabled;
    document.getElementById('ftp-host').value = config.ftp?.host || '';
    document.getElementById('ftp-port').value = config.ftp?.port || 21;
    document.getElementById('ftp-user').value = config.ftp?.username || '';
    document.getElementById('ftp-pass').value = '';
    document.getElementById('ftp-path').value = config.ftp?.remotePath || '/backups';
    document.getElementById('ftp-secure').checked = !!config.ftp?.secure;

    toggleCustomCron();

    const statusEl = document.getElementById('schedule-status');
    if (config.lastRun) {
        statusEl.textContent = `Last run: ${formatDateTime(config.lastRun)} — ${config.lastStatus || 'unknown'}${config.lastError ? ' (' + config.lastError + ')' : ''}`;
    } else {
        statusEl.textContent = 'No backup has run yet.';
    }
}

function buildPayload(extra = {}) {
    const preset = document.getElementById('backup-preset').value;
    const payload = {
        enabled: document.getElementById('backup-enabled').checked,
        schedulePreset: preset,
        cronExpression: preset === 'custom'
            ? document.getElementById('backup-cron').value.trim()
            : undefined,
        includeProject: document.getElementById('backup-include-project').checked,
        includeDatabase: document.getElementById('backup-include-database').checked,
        local: {
            enabled: document.getElementById('local-enabled').checked,
            retentionDays: parseInt(document.getElementById('local-retention').value, 10) || 14
        },
        sftp: {
            enabled: document.getElementById('sftp-enabled').checked,
            host: document.getElementById('sftp-host').value.trim(),
            port: parseInt(document.getElementById('sftp-port').value, 10) || 22,
            username: document.getElementById('sftp-user').value.trim(),
            password: document.getElementById('sftp-pass').value,
            remotePath: document.getElementById('sftp-path').value.trim() || '/backups'
        },
        ftp: {
            enabled: document.getElementById('ftp-enabled').checked,
            host: document.getElementById('ftp-host').value.trim(),
            port: parseInt(document.getElementById('ftp-port').value, 10) || 21,
            username: document.getElementById('ftp-user').value.trim(),
            password: document.getElementById('ftp-pass').value,
            remotePath: document.getElementById('ftp-path').value.trim() || '/backups',
            secure: document.getElementById('ftp-secure').checked
        },
        ...extra
    };
    if (!payload.sftp.password) delete payload.sftp.password;
    if (!payload.ftp.password) delete payload.ftp.password;
    return payload;
}

function renderHistory(history) {
    const tbody = document.getElementById('history-body');
    if (!history || !history.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="py-4 text-center text-slate-400">No backup history yet</td></tr>';
        return;
    }
    tbody.innerHTML = history.map(h => `
        <tr class="border-b border-slate-100 dark:border-slate-800/80">
            <td class="py-2 px-3 font-mono text-slate-400">${formatDateTime(h.finishedAt || h.startedAt)}</td>
            <td class="py-2 px-3">${statusBadge(h.status)}</td>
            <td class="py-2 px-3 truncate max-w-[180px]" title="${h.filename}">${h.filename || '—'}</td>
            <td class="py-2 px-3">${destLabel(h.destinations)}${h.errors?.length ? `<br><span class="text-red-500 text-[10px]">${h.errors.join('; ')}</span>` : ''}</td>
        </tr>
    `).join('');
}

function renderLocalFiles(files) {
    const tbody = document.getElementById('local-files-body');
    if (!files || !files.length) {
        tbody.innerHTML = '<tr><td colspan="4" class="py-4 text-center text-slate-400">No local backup files</td></tr>';
        return;
    }
    tbody.innerHTML = files.map(f => `
        <tr class="border-b border-slate-100 dark:border-slate-800/80">
            <td class="py-2 px-3 font-mono text-xs">${f.filename}</td>
            <td class="py-2 px-3">${formatBytes(f.sizeBytes)}</td>
            <td class="py-2 px-3 text-slate-400">${formatDateTime(f.createdAt)}</td>
            <td class="py-2 px-3 space-x-2">
                <a href="/api/backup/download/${encodeURIComponent(f.filename)}" class="text-orange-600 hover:underline font-bold">Download</a>
                <button type="button" onclick="deleteLocalFile('${f.filename}')" class="text-red-500 hover:underline font-bold">Delete</button>
            </td>
        </tr>
    `).join('');
}

async function loadBackupPanel() {
    const res = await fetch('/api/backup/config');
    if (!res.ok) throw new Error(`Failed to load backup config (${res.status})`);
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to load backup config');
    pgDumpSetup = data.pgDumpSetup || null;
    applyConfigToForm(data.config);
    renderHistory(data.history);
    renderLocalFiles(data.localFiles);
    if (data.installJob) {
        resetInstallLog();
        renderInstallProgress(data.installJob);
        if (data.installJob.status === 'running') startPgDumpPoll();
    }
    if (data.backupRunJob) {
        resetBackupRunLog();
        renderBackupRunProgress(data.backupRunJob);
        if (data.backupRunJob.status === 'running') startBackupRunPoll();
    }
    renderPgDumpStatus(data.pgDump);
}

document.getElementById('schedule-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        const res = await fetch('/api/backup/config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildPayload())
        });
        const data = await res.json();
        if (data.success) {
            applyConfigToForm(data.config);
            document.getElementById('schedule-success').classList.remove('hidden');
            setTimeout(() => document.getElementById('schedule-success').classList.add('hidden'), 3000);
        }
    } catch (err) {
        alert('Failed to save schedule.');
    }
});

async function saveDestinations() {
    try {
        const res = await fetch('/api/backup/config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildPayload())
        });
        const data = await res.json();
        if (data.success) {
            applyConfigToForm(data.config);
            document.getElementById('dest-success').classList.remove('hidden');
            setTimeout(() => document.getElementById('dest-success').classList.add('hidden'), 3000);
        }
    } catch (err) {
        alert('Failed to save destinations.');
    }
}

async function testConnection(type) {
    const payload = type === 'sftp'
        ? {
            host: document.getElementById('sftp-host').value.trim(),
            port: parseInt(document.getElementById('sftp-port').value, 10) || 22,
            username: document.getElementById('sftp-user').value.trim(),
            password: document.getElementById('sftp-pass').value,
            remotePath: document.getElementById('sftp-path').value.trim()
        }
        : {
            host: document.getElementById('ftp-host').value.trim(),
            port: parseInt(document.getElementById('ftp-port').value, 10) || 21,
            username: document.getElementById('ftp-user').value.trim(),
            password: document.getElementById('ftp-pass').value,
            secure: document.getElementById('ftp-secure').checked
        };

    if (!payload.password) delete payload.password;

    try {
        const res = await fetch(`/api/backup/test/${type}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        alert(data.message || data.error || 'Done');
    } catch (err) {
        alert('Connection test failed.');
    }
}

async function runBackupNow() {
    if (isBackupRunRunning()) return;
    if (!confirm('Start backup now in background? This may take several minutes.')) return;

    resetBackupRunLog();
    renderBackupRunProgress({
        status: 'running',
        phase: 'starting',
        percent: 1,
        message: 'Starting background backup...',
        logs: [{ at: new Date().toISOString(), phase: 'starting', message: 'Starting background backup...' }]
    });

    try {
        const res = await fetch('/api/backup/run', { method: 'POST' });
        const data = await res.json();
        if (!res.ok || !data.success) {
            alert(data.error || 'Failed to start backup.');
            renderBackupRunProgress({ status: 'idle' });
            return;
        }

        renderBackupRunProgress(data.job);
        if (data.job?.status === 'running') {
            startBackupRunPoll();
        }
    } catch (err) {
        alert('Failed to start backup: ' + err.message);
        renderBackupRunProgress({ status: 'failed', error: err.message });
    }
}

async function cancelBackupRun(btn) {
    if (!isBackupRunRunning()) return;
    if (!confirm('Cancel backup in progress?')) return;

    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Cancelling...';
    }

    try {
        const res = await fetch('/api/backup/run/cancel', { method: 'POST' });
        const data = await res.json();
        if (!res.ok || !data.success) {
            alert(data.error || 'Failed to cancel backup.');
            if (btn) {
                btn.disabled = false;
                btn.textContent = 'Cancel Backup';
            }
            return;
        }
        renderBackupRunProgress(data.job);
        if (data.job?.status === 'running') startBackupRunPoll();
    } catch (err) {
        alert('Failed to cancel: ' + err.message);
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Cancel Backup';
        }
    }
}

async function deleteLocalFile(filename) {
    if (!confirm(`Delete local backup ${filename}?`)) return;
    const res = await fetch(`/api/backup/local/${encodeURIComponent(filename)}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) await loadBackupPanel();
    else alert(data.error || 'Delete failed.');
}

async function boot() {
    const user = await MiminAdmin.boot();
    if (!user) return;

    document.getElementById('pgdump-guide-tabs')?.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-pgdump-tab]');
        if (!tab) return;
        showPgDumpGuide(tab.getAttribute('data-pgdump-tab'));
    });

    try {
        await loadBackupPanel();
    } catch (err) {
        console.error(err);
        renderPgDumpStatus({ available: false, portableSupported: true, error: err.message });
    }
}

boot();
