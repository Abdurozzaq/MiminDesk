const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { dbState } = require('../../config/database');

const PROJECT_ROOT = path.join(__dirname, '../../..');
const CONFIG_KEY = 'app_update_config';
const REMOTE_NAME = 'origin';

const DEFAULT_CONFIG = {
    repoUrl: 'https://github.com/Abdurozzaq/MiminDesk',
    branch: 'master',
    username: '',
    token: '',
    useAuth: false,
    restartAfterUpdate: true,
    lastUpdateAt: null,
    lastCommit: null,
    lastMessage: null
};

function maskSecret(value) {
    if (!value) return '';
    if (value.length <= 4) return '••••';
    return '••••' + value.slice(-4);
}

function normalizeRepoUrl(url) {
    let u = String(url || '').trim();
    if (!u) throw new Error('Repository URL is required.');
    if (!/^https?:\/\//i.test(u)) {
        u = 'https://' + u.replace(/^\/+/, '');
    }
    u = u.replace(/\.git$/i, '') + '.git';
    return u;
}

function buildAuthenticatedUrl(repoUrl, username, token) {
    const clean = normalizeRepoUrl(repoUrl);
    if (!token && !username) return clean;
    const parsed = new URL(clean);
    parsed.username = encodeURIComponent(username || 'git');
    if (token) parsed.password = encodeURIComponent(token);
    return parsed.toString();
}

function redactSecrets(text) {
    if (!text) return '';
    return String(text)
        .replace(/https?:\/\/[^@\s]+@/gi, 'https://***@')
        .replace(/(ghp_[A-Za-z0-9_]+)/g, 'ghp_***')
        .replace(/(github_pat_[A-Za-z0-9_]+)/g, 'github_pat_***');
}

function runGit(args, options = {}) {
    const result = spawnSync('git', args, {
        cwd: PROJECT_ROOT,
        encoding: 'utf8',
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
        timeout: options.timeout || 180000
    });
    if (result.error) throw result.error;
    if (result.status !== 0) {
        const msg = redactSecrets((result.stderr || result.stdout || 'Git command failed').trim());
        throw new Error(msg);
    }
    return (result.stdout || '').trim();
}

function runCommand(command, args, options = {}) {
    const result = spawnSync(command, args, {
        cwd: PROJECT_ROOT,
        encoding: 'utf8',
        env: process.env,
        timeout: options.timeout || 300000
    });
    if (result.error) throw result.error;
    if (result.status !== 0) {
        const msg = (result.stderr || result.stdout || `${command} failed`).trim();
        throw new Error(msg.slice(0, 500));
    }
    return (result.stdout || '').trim();
}

function isGitRepo() {
    return fs.existsSync(path.join(PROJECT_ROOT, '.git'));
}

function hasCommits() {
    if (!isGitRepo()) return false;
    try {
        runGit(['rev-parse', 'HEAD']);
        return true;
    } catch {
        return false;
    }
}

function getRemoteUrl() {
    if (!isGitRepo()) return null;
    try {
        return runGit(['remote', 'get-url', REMOTE_NAME]);
    } catch {
        return null;
    }
}

function hasBlockingDirtyState() {
    if (!isGitRepo() || !hasCommits()) return false;
    try {
        const status = runGit(['status', '--porcelain']);
        return status.split('\n').some((line) => {
            const t = line.trim();
            return t && !t.startsWith('??');
        });
    } catch {
        return false;
    }
}

function getLocalGitInfo() {
    if (!isGitRepo()) {
        return {
            isRepo: false,
            needsInit: true,
            hasCommits: false,
            branch: null,
            commit: null,
            dirty: false,
            remoteUrl: null
        };
    }
    try {
        const hasLocalCommits = hasCommits();
        const branch = hasLocalCommits ? runGit(['rev-parse', '--abbrev-ref', 'HEAD']) : null;
        const commit = hasLocalCommits ? runGit(['rev-parse', '--short', 'HEAD']) : null;
        return {
            isRepo: true,
            needsInit: false,
            hasCommits: hasLocalCommits,
            branch,
            commit,
            dirty: hasBlockingDirtyState(),
            remoteUrl: getRemoteUrl()
        };
    } catch {
        return {
            isRepo: true,
            needsInit: false,
            hasCommits: false,
            branch: null,
            commit: null,
            dirty: false,
            remoteUrl: getRemoteUrl()
        };
    }
}

function ensureGitRepository(config, onProgress) {
    const cleanUrl = normalizeRepoUrl(config.repoUrl);
    let didInit = false;

    if (!isGitRepo()) {
        onProgress?.({ phase: 'initializing', percent: 8, message: 'Initializing Git repository (git init)...' });
        const branch = config.branch || 'master';
        try {
            runGit(['init', '-b', branch]);
        } catch {
            runGit(['init']);
        }
        didInit = true;
    }

    onProgress?.({ phase: 'initializing', percent: 12, message: 'Configuring remote origin...' });
    ensureOriginRemote(cleanUrl);

    return { didInit, cleanUrl, remoteUrl: cleanUrl };
}

async function loadConfig() {
    if (!dbState.isConnected) return { ...DEFAULT_CONFIG };
    const SystemConfig = dbState.models.SystemConfig;
    const row = await SystemConfig.findOne({ where: { key: CONFIG_KEY } });
    if (!row) return { ...DEFAULT_CONFIG };
    try {
        return { ...DEFAULT_CONFIG, ...JSON.parse(row.value) };
    } catch {
        return { ...DEFAULT_CONFIG };
    }
}

async function saveConfig(config) {
    const SystemConfig = dbState.models.SystemConfig;
    await SystemConfig.upsert({
        key: CONFIG_KEY,
        value: JSON.stringify(config)
    });
}

function sanitizeConfigForClient(config) {
    return {
        repoUrl: config.repoUrl || DEFAULT_CONFIG.repoUrl,
        branch: config.branch || DEFAULT_CONFIG.branch,
        username: config.username || '',
        token: maskSecret(config.token),
        hasToken: Boolean(config.token),
        useAuth: Boolean(config.useAuth),
        restartAfterUpdate: config.restartAfterUpdate !== false,
        lastUpdateAt: config.lastUpdateAt || null,
        lastCommit: config.lastCommit || null,
        lastMessage: config.lastMessage || null
    };
}

function mergeConfigUpdate(current, body) {
    const next = { ...current };
    if (body.repoUrl !== undefined) next.repoUrl = String(body.repoUrl).trim();
    if (body.branch !== undefined) next.branch = String(body.branch).trim();
    if (body.username !== undefined) next.username = String(body.username).trim();
    if (body.token !== undefined && body.token !== '' && !String(body.token).startsWith('••••')) {
        next.token = String(body.token).trim();
    }
    if (body.useAuth !== undefined) next.useAuth = Boolean(body.useAuth);
    if (body.restartAfterUpdate !== undefined) next.restartAfterUpdate = Boolean(body.restartAfterUpdate);
    return next;
}

function authLooksRequired(errorMessage) {
    const msg = String(errorMessage || '').toLowerCase();
    return msg.includes('authentication failed')
        || msg.includes('could not read username')
        || msg.includes('invalid username or password')
        || msg.includes('repository not found')
        || msg.includes('403')
        || msg.includes('401');
}

async function detectRepository(configInput) {
    const config = { ...DEFAULT_CONFIG, ...configInput };
    const cleanUrl = normalizeRepoUrl(config.repoUrl);
    const result = {
        repoUrl: cleanUrl,
        isPublic: false,
        needsAuth: false,
        accessible: false,
        defaultBranch: null,
        branches: [],
        message: ''
    };

    try {
        const out = runGit(['ls-remote', '--heads', cleanUrl], { timeout: 60000 });
        result.accessible = true;
        result.isPublic = true;
        result.needsAuth = false;
        result.branches = parseBranchList(out);
        result.defaultBranch = guessDefaultBranch(result.branches);
        result.message = 'Public repository — authentication not required.';
        return result;
    } catch (publicErr) {
        if (!authLooksRequired(publicErr.message)) {
            throw new Error(publicErr.message);
        }
    }

    if (!config.token) {
        result.needsAuth = true;
        result.isPublic = false;
        result.message = 'Private repository or authentication required. Provide GitHub username and personal access token.';
        return result;
    }

    const authUrl = buildAuthenticatedUrl(cleanUrl, config.username, config.token);
    const out = runGit(['ls-remote', '--heads', authUrl], { timeout: 60000 });
    result.accessible = true;
    result.isPublic = false;
    result.needsAuth = true;
    result.branches = parseBranchList(out);
    result.defaultBranch = guessDefaultBranch(result.branches);
    result.message = 'Private repository accessible with provided credentials.';
    return result;
}

function parseBranchList(lsRemoteOutput) {
    return String(lsRemoteOutput || '')
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => {
            const parts = line.split(/\s+/);
            const ref = parts[1] || '';
            return ref.replace('refs/heads/', '');
        })
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b));
}

function guessDefaultBranch(branches) {
    if (branches.includes('master')) return 'master';
    if (branches.includes('main')) return 'main';
    return branches[0] || 'master';
}

function ensureOriginRemote(cleanUrl) {
    try {
        runGit(['remote', 'get-url', REMOTE_NAME]);
        runGit(['remote', 'set-url', REMOTE_NAME, cleanUrl]);
    } catch {
        runGit(['remote', 'add', REMOTE_NAME, cleanUrl]);
    }
}

async function listBranches(configInput) {
    const detection = await detectRepository(configInput);
    return {
        branches: detection.branches,
        defaultBranch: detection.defaultBranch,
        needsAuth: detection.needsAuth,
        isPublic: detection.isPublic,
        accessible: detection.accessible
    };
}

async function performGitUpdate(config, onProgress) {
    const cleanUrl = normalizeRepoUrl(config.repoUrl);
    const branch = config.branch || 'master';
    const needsAuth = Boolean(config.useAuth && config.token);

    ensureGitRepository(config, onProgress);

    onProgress?.({ phase: 'fetching', percent: 20, message: `Fetching ${branch} from remote...` });

    const fetchUrl = needsAuth
        ? buildAuthenticatedUrl(cleanUrl, config.username, config.token)
        : cleanUrl;

    if (needsAuth) runGit(['remote', 'set-url', REMOTE_NAME, fetchUrl]);
    try {
        runGit(['fetch', REMOTE_NAME, branch], { timeout: 240000 });
    } finally {
        runGit(['remote', 'set-url', REMOTE_NAME, cleanUrl]);
    }

    onProgress?.({ phase: 'checking_out', percent: 45, message: `Checking out ${branch}...` });
    const remoteRef = `${REMOTE_NAME}/${branch}`;
    try {
        runGit(['checkout', branch]);
    } catch {
        runGit(['checkout', '-B', branch, remoteRef]);
    }

    onProgress?.({ phase: 'resetting', percent: 60, message: `Resetting to ${remoteRef}...` });
    runGit(['reset', '--hard', remoteRef]);

    const commit = runGit(['rev-parse', '--short', 'HEAD']);
    const subject = runGit(['log', '-1', '--pretty=%s']);

    onProgress?.({ phase: 'installing', percent: 80, message: 'Running npm install...' });
    runCommand('npm', ['install'], { timeout: 600000 });

    if (fs.existsSync(path.join(PROJECT_ROOT, 'tailwind.config.js'))) {
        onProgress?.({ phase: 'installing', percent: 90, message: 'Rebuilding Tailwind CSS...' });
        runCommand('npx', [
            'tailwindcss',
            '-i', './src/public/input.css',
            '-o', './src/public/dist/style.css',
            '--minify'
        ], { timeout: 120000 });
    }

    return { commit, subject, branch };
}

module.exports = {
    PROJECT_ROOT,
    DEFAULT_CONFIG,
    maskSecret,
    normalizeRepoUrl,
    buildAuthenticatedUrl,
    redactSecrets,
    isGitRepo,
    hasCommits,
    hasBlockingDirtyState,
    getLocalGitInfo,
    ensureGitRepository,
    loadConfig,
    saveConfig,
    sanitizeConfigForClient,
    mergeConfigUpdate,
    detectRepository,
    listBranches,
    performGitUpdate
};
