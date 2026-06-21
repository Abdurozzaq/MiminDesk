let activeLogTab = 'runtime';
let logsPollTimer = null;
const LOGS_POLL_MS = 5000;

const TAB_LABELS = {
    runtime: 'Runtime log',
    backup: 'Backup log',
    tools: 'Install tools log',
    error: 'Error log'
};

function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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

function setActiveLogTab(tab) {
    activeLogTab = tab;
    document.querySelectorAll('.logs-tab').forEach((btn) => {
        const isActive = btn.getAttribute('data-log-tab') === tab;
        btn.className = isActive
            ? 'logs-tab neumorph-btn-cyan py-1.5 px-3 text-[10px] font-bold font-mono'
            : 'logs-tab neumorph-btn opacity-60 py-1.5 px-3 text-[10px] font-bold font-mono';
    });
    document.getElementById('logs-panel-title').textContent = TAB_LABELS[tab] || 'Logs';
}

function renderOverview(stats, jobs) {
    const el = document.getElementById('logs-overview');
    if (!el || !stats) return;

    el.innerHTML = Object.keys(TAB_LABELS).map((key) => {
        const s = stats[key] || { lines: 0, sizeBytes: 0 };
        return `
            <div class="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/40 p-2">
                <p class="text-slate-400 uppercase text-[9px] font-bold">${TAB_LABELS[key].replace(' log', '')}</p>
                <p class="text-slate-700 dark:text-slate-200 font-bold mt-1">${s.lines} lines</p>
                <p class="text-slate-400 mt-0.5">${formatBytes(s.sizeBytes)}</p>
            </div>
        `;
    }).join('');

    const statusEl = document.getElementById('logs-job-status');
    if (!statusEl || !jobs) return;

    const parts = [];
    if (jobs.backupRun?.status === 'running') {
        parts.push(`Backup job running — ${jobs.backupRun.percent || 0}% · ${jobs.backupRun.message || ''}`);
    }
    if (jobs.pgDumpInstall?.status === 'running') {
        parts.push(`pg_dump install running — ${jobs.pgDumpInstall.percent || 0}% · ${jobs.pgDumpInstall.message || ''}`);
    }

    if (parts.length) {
        statusEl.classList.remove('hidden');
        statusEl.innerHTML = parts.map((p) => `<div>● ${escapeHtml(p)}</div>`).join('');
    } else {
        statusEl.classList.add('hidden');
        statusEl.innerHTML = '';
    }
}

function renderLogEntries(logs) {
    const viewer = document.getElementById('logs-viewer');
    const meta = document.getElementById('logs-panel-meta');
    if (!viewer) return;

    meta.textContent = `${logs?.length || 0} entries`;

    if (!logs || !logs.length) {
        viewer.innerHTML = '<div class="text-slate-400 italic">Belum ada log di kategori ini.</div>';
        return;
    }

    viewer.innerHTML = logs.map((entry) => {
        const time = entry.at ? new Date(entry.at).toLocaleTimeString('id-ID') : '—';
        const level = entry.level ? `[${entry.level}] ` : '';
        const phase = entry.meta?.phase ? `[${entry.meta.phase}] ` : '';
        const levelClass = entry.level === 'error' ? 'text-red-500' : 'text-slate-600 dark:text-slate-400';
        return `
            <div class="leading-relaxed border-b border-slate-100 dark:border-slate-800/80 pb-1 last:border-0 last:pb-0 ${levelClass}">
                <span class="text-slate-400">${time}</span> ${level}${phase}${escapeHtml(entry.message)}
            </div>
        `;
    }).join('');

    viewer.scrollTop = viewer.scrollHeight;
}

async function fetchLogs() {
    const res = await fetch(`/api/admin/logs?category=${encodeURIComponent(activeLogTab)}&limit=200`);
    if (!res.ok) throw new Error(`Failed to load logs (${res.status})`);
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to load logs');
    renderOverview(data.stats, data.jobs);
    renderLogEntries(data.logs);
    return data;
}

async function refreshLogs(btn) {
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Refreshing...';
    }
    try {
        await fetchLogs();
    } catch (err) {
        document.getElementById('logs-viewer').innerHTML =
            `<div class="text-red-500">${escapeHtml(err.message)}</div>`;
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Refresh';
        }
    }
}

function stopLogsPoll() {
    if (logsPollTimer) {
        clearInterval(logsPollTimer);
        logsPollTimer = null;
    }
}

function startLogsPoll() {
    stopLogsPoll();
    logsPollTimer = setInterval(() => {
        fetchLogs().catch(() => { /* ignore poll errors */ });
    }, LOGS_POLL_MS);
}

async function clearAllLogs() {
    if (!confirm('Hapus semua system logs dan reset idle job states?')) return;
    try {
        const res = await fetch('/api/admin/logs/clear', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Failed to clear logs');
        alert(data.message || 'Logs cleared.');
        await refreshLogs();
    } catch (err) {
        alert('Clear logs failed: ' + err.message);
    }
}

async function clearServerCache() {
    if (!confirm('Clear server cache?\n\nIni akan hapus folder temp backup/pg_dump dan reset job state yang idle.')) return;
    try {
        const res = await fetch('/api/admin/logs/clear-cache', { method: 'POST' });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Failed to clear cache');
        alert(data.message || 'Server cache cleared.');
        await refreshLogs();
    } catch (err) {
        alert('Clear cache failed: ' + err.message);
    }
}

async function boot() {
    const user = await MiminAdmin.boot();
    if (!user) return;

    document.getElementById('logs-tabs')?.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-log-tab]');
        if (!tab) return;
        setActiveLogTab(tab.getAttribute('data-log-tab'));
        refreshLogs();
    });

    setActiveLogTab('runtime');
    await refreshLogs();
    startLogsPoll();
}

boot();
