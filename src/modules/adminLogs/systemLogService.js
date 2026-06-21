const path = require('path');
const fs = require('fs');

const PROJECT_ROOT = path.join(__dirname, '../../..');
const LOG_DIR = path.join(PROJECT_ROOT, 'logs');
const MAX_LINES = 2000;

const CATEGORIES = {
    runtime: 'runtime.jsonl',
    backup: 'backup.jsonl',
    tools: 'tools.jsonl',
    error: 'error.jsonl'
};

function ensureLogDir() {
    if (!fs.existsSync(LOG_DIR)) {
        fs.mkdirSync(LOG_DIR, { recursive: true });
    }
}

function filePath(category) {
    const name = CATEGORIES[category];
    if (!name) throw new Error(`Unknown log category: ${category}`);
    return path.join(LOG_DIR, name);
}

function appendEntry(category, level, message, meta = null) {
    ensureLogDir();
    const entry = {
        at: new Date().toISOString(),
        level: level || 'info',
        category,
        message: String(message || ''),
        meta: meta || undefined
    };
    if (!entry.meta) delete entry.meta;

    const fp = filePath(category);
    fs.appendFileSync(fp, `${JSON.stringify(entry)}\n`, 'utf8');
    trimFile(fp, MAX_LINES);
    return entry;
}

function trimFile(fp, maxLines) {
    if (!fs.existsSync(fp)) return;
    try {
        const lines = fs.readFileSync(fp, 'utf8').split('\n').filter(Boolean);
        if (lines.length <= maxLines) return;
        fs.writeFileSync(fp, `${lines.slice(-maxLines).join('\n')}\n`, 'utf8');
    } catch {
        // ignore trim errors
    }
}

function readFileLines(fp) {
    if (!fs.existsSync(fp)) return [];
    try {
        return fs.readFileSync(fp, 'utf8').split('\n').filter(Boolean);
    } catch {
        return [];
    }
}

function readLogs(category, limit = 200) {
    if (category && !CATEGORIES[category]) {
        throw new Error(`Unknown log category: ${category}`);
    }

    if (category) {
        const lines = readFileLines(filePath(category));
        return lines
            .slice(-limit)
            .map((line) => {
                try { return JSON.parse(line); } catch { return null; }
            })
            .filter(Boolean)
            .reverse();
    }

    const combined = [];
    for (const key of Object.keys(CATEGORIES)) {
        const entries = readLogs(key, limit);
        combined.push(...entries.map((e) => ({ ...e, category: key })));
    }
    combined.sort((a, b) => new Date(b.at) - new Date(a.at));
    return combined.slice(0, limit);
}

function getStats() {
    ensureLogDir();
    const stats = {};
    for (const [key, filename] of Object.entries(CATEGORIES)) {
        const fp = path.join(LOG_DIR, filename);
        if (!fs.existsSync(fp)) {
            stats[key] = { lines: 0, sizeBytes: 0, updatedAt: null };
            continue;
        }
        const stat = fs.statSync(fp);
        const lines = readFileLines(fp).length;
        stats[key] = {
            lines,
            sizeBytes: stat.size,
            updatedAt: stat.mtime.toISOString()
        };
    }
    return stats;
}

function clearCategory(category) {
    if (!CATEGORIES[category]) throw new Error(`Unknown log category: ${category}`);
    ensureLogDir();
    fs.writeFileSync(filePath(category), '', 'utf8');
}

function clearAllLogs() {
    ensureLogDir();
    for (const key of Object.keys(CATEGORIES)) {
        clearCategory(key);
    }
    appendEntry('runtime', 'info', 'All system logs cleared by admin');
}

function logRuntime(message, meta) {
    return appendEntry('runtime', 'info', message, meta);
}

function logBackup(message, meta) {
    return appendEntry('backup', 'info', message, meta);
}

function logTools(message, meta) {
    return appendEntry('tools', 'info', message, meta);
}

function logError(message, meta) {
    return appendEntry('error', 'error', message, meta);
}

module.exports = {
    LOG_DIR,
    CATEGORIES: Object.keys(CATEGORIES),
    logRuntime,
    logBackup,
    logTools,
    logError,
    readLogs,
    getStats,
    clearAllLogs,
    clearCategory,
    appendEntry
};
