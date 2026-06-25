let currentConfig = null;
let lastJob = null;
let pollTimer = null;
let renderedLogCount = 0;
const POLL_MS = 2500;

function formPayload() {
    return {
        repoUrl: document.getElementById('update-repo-url').value.trim(),
        branch: document.getElementById('update-branch').value.trim(),
        username: document.getElementById('update-username').value.trim(),
        token: document.getElementById('update-token').value,
        restartAfterUpdate: document.getElementById('update-restart-after').checked
    };
}

function showError(msg) {
    const el = document.getElementById('update-config-error');
    el.textContent = msg;
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 6000);
}

function showSuccess() {
    const el = document.getElementById('update-config-success');
    el.classList.remove('hidden');
    setTimeout(() => el.classList.add('hidden'), 3000);
}

function setVisibilityBadge(detection) {
    const el = document.getElementById('update-visibility-badge');
    const authSection = document.getElementById('update-auth-section');
    if (!detection) {
        el.innerHTML = 'Click <strong>Detect Repository</strong> to check public/private access.';
        authSection.classList.add('hidden');
        return;
    }

    if (detection.accessible && detection.isPublic) {
        el.innerHTML = '<span class="text-emerald-600 font-bold">✓ Public repository</span><br><span class="opacity-80">No username/token required.</span>';
        authSection.classList.add('hidden');
    } else if (detection.accessible && detection.needsAuth) {
        el.innerHTML = '<span class="text-blue-600 font-bold">✓ Private repository</span><br><span class="opacity-80">Credentials verified.</span>';
        authSection.classList.remove('hidden');
    } else if (detection.needsAuth) {
        el.innerHTML = '<span class="text-amber-600 font-bold">⚠ Authentication required</span><br><span class="opacity-80">' + (detection.message || 'Provide GitHub token.') + '</span>';
        authSection.classList.remove('hidden');
    } else {
        el.innerHTML = '<span class="text-red-600 font-bold">✕ Not accessible</span><br><span class="opacity-80">' + (detection.message || 'Check URL and credentials.') + '</span>';
    }
}

function renderGitStatus(git, config) {
    const ok = document.getElementById('update-git-ok');
    const missing = document.getElementById('update-git-missing');
    const dirty = document.getElementById('update-git-dirty');
    const info = document.getElementById('update-git-info');
    const lastRun = document.getElementById('update-last-run');
    const runBtn = document.getElementById('btn-run-update');
    const running = lastJob && lastJob.status === 'running';

    if (!git?.isRepo) {
        ok.classList.add('hidden');
        dirty.classList.add('hidden');
        missing.classList.remove('hidden');
        if (runBtn) runBtn.disabled = running;
        return;
    }

    missing.classList.add('hidden');
    ok.classList.remove('hidden');

    const parts = [];
    if (git.hasCommits) {
        parts.push(`Branch: ${git.branch || '—'}`);
        parts.push(`Commit: ${git.commit || '—'}`);
    } else {
        parts.push('Git initialized — belum ada commit (siap untuk update pertama)');
    }
    if (git.remoteUrl) parts.push(`Remote: ${git.remoteUrl}`);
    info.textContent = parts.join(' · ');

    if (git.dirty) dirty.classList.remove('hidden');
    else dirty.classList.add('hidden');

    if (runBtn) runBtn.disabled = Boolean(git.dirty) || running;

    if (config?.lastUpdateAt) {
        lastRun.classList.remove('hidden');
        lastRun.textContent = `Last update: ${new Date(config.lastUpdateAt).toLocaleString('id-ID')} · ${config.lastCommit || ''} ${config.lastMessage ? '— ' + config.lastMessage : ''}`;
    } else {
        lastRun.classList.add('hidden');
    }
}

function fillBranchSelect(branches, selected) {
    const select = document.getElementById('update-branch-select');
    if (!branches?.length) {
        select.classList.add('hidden');
        return;
    }
    select.innerHTML = branches.map(b =>
        `<option value="${b}" ${b === selected ? 'selected' : ''}>${b}</option>`
    ).join('');
    select.classList.remove('hidden');
    select.onchange = () => {
        document.getElementById('update-branch').value = select.value;
    };
}

function renderProgress(job, options = {}) {
    const wrap = document.getElementById('update-progress');
    const label = document.getElementById('update-progress-label');
    const percent = document.getElementById('update-progress-percent');
    const bar = document.getElementById('update-progress-bar');
    const message = document.getElementById('update-progress-message');
    const logWrap = document.getElementById('update-progress-log-wrap');
    const logEl = document.getElementById('update-progress-log');
    const runBtn = document.getElementById('btn-run-update');

    if (!job || job.status === 'idle') {
        if (!options.keepVisible) wrap.classList.add('hidden');
        if (runBtn) runBtn.disabled = false;
        return;
    }

    wrap.classList.remove('hidden');
    label.textContent = job.phase === 'restarting' ? 'Restarting server...'
        : job.phase === 'completed' ? 'Update complete'
        : job.phase === 'failed' ? 'Update failed'
        : 'Updating application...';
    percent.textContent = `${job.percent || 0}%`;
    bar.style.width = `${job.percent || 0}%`;
    message.textContent = job.message || '';

    if (job.status === 'running' && runBtn) runBtn.disabled = true;

    if (job.logs?.length) {
        logWrap.classList.remove('hidden');
        if (options.resetLogs || job.logs.length < renderedLogCount) {
            logEl.innerHTML = '';
            renderedLogCount = 0;
        }
        for (let i = renderedLogCount; i < job.logs.length; i++) {
            const entry = job.logs[i];
            const line = document.createElement('div');
            line.textContent = `[${new Date(entry.at).toLocaleTimeString('id-ID')}] ${entry.message}`;
            logEl.appendChild(line);
        }
        renderedLogCount = job.logs.length;
        logEl.scrollTop = logEl.scrollHeight;
    }

    if (job.status === 'completed' || job.status === 'failed') {
        if (runBtn) runBtn.disabled = false;
        stopPolling();
    }
}

function stopPolling() {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
    }
}

function startPolling() {
    stopPolling();
    pollTimer = setInterval(pollProgress, POLL_MS);
}

async function pollProgress() {
    try {
        const res = await fetch('/api/update/progress');
        const data = await res.json();
        if (!data.success) return;
        lastJob = data.job;
        renderProgress(data.job);
        if (data.config) currentConfig = data.config;
        if (data.git) renderGitStatus(data.git, currentConfig);
        if (data.job.status === 'completed') {
            stopPolling();
            if (data.job.result?.restartScheduled) {
                alert(`Update selesai: ${data.job.result?.commit || ''} — ${data.job.result?.subject || ''}\n\nServer sedang restart. Halaman akan reconnect otomatis...`);
                let retries = 0;
                const waitForServer = setInterval(async () => {
                    retries++;
                    try {
                        const ping = await fetch('/api/update/status', { cache: 'no-store' });
                        if (ping.ok) {
                            clearInterval(waitForServer);
                            window.location.reload();
                        }
                    } catch {
                        if (retries > 40) clearInterval(waitForServer);
                    }
                }, 3000);
            } else {
                alert(`Update selesai: ${data.job.result?.commit || ''} — ${data.job.result?.subject || ''}`);
            }
        }
    } catch {
        // ignore transient errors
    }
}

async function loadStatus() {
    const res = await fetch('/api/update/status');
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to load status');

    currentConfig = data.config;
    lastJob = data.job;

    document.getElementById('update-repo-url').value = data.config.repoUrl || data.defaults.repoUrl;
    document.getElementById('update-branch').value = data.config.branch || data.defaults.branch;
    document.getElementById('update-username').value = data.config.username || '';
    document.getElementById('update-token').value = '';
    document.getElementById('update-token').placeholder = data.config.hasToken ? 'Saved token (leave blank to keep)' : 'ghp_... or github_pat_...';
    document.getElementById('update-restart-after').checked = data.config.restartAfterUpdate !== false;

    if (data.config.useAuth) {
        document.getElementById('update-auth-section').classList.remove('hidden');
        setVisibilityBadge({ accessible: true, needsAuth: true, isPublic: false });
    }

    renderGitStatus(data.git, data.config);
    renderProgress(data.job, { keepVisible: data.job?.status === 'running' });

    if (data.job?.status === 'running') startPolling();
}

document.getElementById('update-config-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
        const res = await fetch('/api/update/config', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...formPayload(), detect: true })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Save failed');
        currentConfig = data.config;
        if (data.git) renderGitStatus(data.git, currentConfig);
        showSuccess();
        if (data.config.useAuth) document.getElementById('update-auth-section').classList.remove('hidden');
        else document.getElementById('update-auth-section').classList.add('hidden');
    } catch (err) {
        showError(err.message);
    }
});

document.getElementById('btn-detect-repo').addEventListener('click', async () => {
    try {
        const res = await fetch('/api/update/detect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ repoUrl: document.getElementById('update-repo-url').value.trim() })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Detection failed');
        setVisibilityBadge(data.detection);
        if (data.detection.defaultBranch) {
            document.getElementById('update-branch').value = data.detection.defaultBranch;
        }
        fillBranchSelect(data.detection.branches, document.getElementById('update-branch').value);
    } catch (err) {
        showError(err.message);
    }
});

document.getElementById('btn-load-branches').addEventListener('click', async () => {
    try {
        const res = await fetch('/api/update/branches', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formPayload())
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load branches');
        if (data.defaultBranch && !document.getElementById('update-branch').value) {
            document.getElementById('update-branch').value = data.defaultBranch;
        }
        fillBranchSelect(data.branches, document.getElementById('update-branch').value);
        if (data.needsAuth) document.getElementById('update-auth-section').classList.remove('hidden');
    } catch (err) {
        showError(err.message);
    }
});

document.getElementById('btn-run-update').addEventListener('click', async () => {
    if (!confirm('Update akan menimpa semua perubahan kode lokal dengan versi remote. Lanjutkan?')) return;
    try {
        const res = await fetch('/api/update/run', { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Update failed to start');
        lastJob = data.job;
        renderProgress(data.job, { resetLogs: true });
        startPolling();
    } catch (err) {
        alert(err.message);
    }
});

async function boot() {
    const user = await MiminAdmin.boot();
    if (!user) return;
    if (user.role !== 'Super Admin') {
        window.location.href = '/admin/users';
        return;
    }
    try {
        await loadStatus();
    } catch (err) {
        showError(err.message);
    }
}

boot();
