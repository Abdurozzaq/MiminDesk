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

function gitArgv(args, options = {}) {
    if (!options.noCredentials) return args;
    // Ignore system/user credential helpers (GCM, wincred, etc.) for this invocation.
    return [
        '-c', 'credential.helper=',
        '-c', 'credential.useHttpPath=true',
        ...args
    ];
}

function isolatedGitEnv() {
    return {
        GIT_TERMINAL_PROMPT: '0',
        GCM_INTERACTIVE: 'never',
        GIT_ASKPASS: 'true'
    };
}

function runGit(args, options = {}) {
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
    if (options.noCredentials) {
        Object.assign(env, isolatedGitEnv());
    }
    const result = spawnSync('git', gitArgv(args, options), {
        cwd: PROJECT_ROOT,
        encoding: 'utf8',
        env,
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
        || msg.includes('terminal prompts disabled')
        || msg.includes('password authentication is not supported')
        || msg.includes('support for password authentication was removed')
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

    // Detection is always anonymous — never use saved/form tokens or Git Credential Manager.
    try {
        const out = runGit(['ls-remote', '--heads', cleanUrl], { timeout: 60000, noCredentials: true });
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

    result.needsAuth = true;
    result.isPublic = false;
    result.message = 'Private repository or authentication required. Save GitHub username and token in MiminDesk settings before updating.';
    return result;
}

/** List branches using MiminDesk HTTP auth only (no Git Credential Manager). */
async function listRemoteBranches(configInput) {
    const config = { ...DEFAULT_CONFIG, ...configInput };
    const cleanUrl = normalizeRepoUrl(config.repoUrl);

    try {
        const out = runGit(['ls-remote', '--heads', cleanUrl], { timeout: 60000, noCredentials: true });
        const branches = parseBranchList(out);
        return {
            branches,
            defaultBranch: guessDefaultBranch(branches),
            needsAuth: false,
            isPublic: true,
            accessible: true
        };
    } catch (publicErr) {
        if (!authLooksRequired(publicErr.message)) {
            throw new Error(publicErr.message);
        }
    }

    if (!config.token) {
        return {
            branches: [],
            defaultBranch: null,
            needsAuth: true,
            isPublic: false,
            accessible: false
        };
    }

    const authUrl = buildAuthenticatedUrl(cleanUrl, config.username, config.token);
    const out = runGit(['ls-remote', '--heads', authUrl], { timeout: 60000, noCredentials: true });
    const branches = parseBranchList(out);
    return {
        branches,
        defaultBranch: guessDefaultBranch(branches),
        needsAuth: true,
        isPublic: false,
        accessible: true
    };
}

async function verifyRepositoryAccess(configInput) {
    const result = await listRemoteBranches(configInput);
    if (!result.accessible) {
        throw new Error('Cannot access repository with saved MiminDesk credentials. Check username/token and try again.');
    }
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
    const url = normalizeRepoUrl(cleanUrl);
    try {
        runGit(['remote', 'get-url', REMOTE_NAME], { noCredentials: true });
        runGit(['remote', 'set-url', REMOTE_NAME, url], { noCredentials: true });
    } catch {
        runGit(['remote', 'add', REMOTE_NAME, url], { noCredentials: true });
    }
}

async function listBranches(configInput) {
    return listRemoteBranches(configInput);
}

async function performGitUpdate(config, onProgress) {
    const cleanUrl = normalizeRepoUrl(config.repoUrl);
    const branch = config.branch || 'master';
    const needsAuth = Boolean(config.useAuth);

    if (needsAuth && !config.token) {
        throw new Error('Private repository requires GitHub username and token in App Update settings.');
    }

    ensureGitRepository(config, onProgress);

    onProgress?.({ phase: 'fetching', percent: 20, message: `Fetching ${branch} from remote...` });

    const fetchUrl = needsAuth
        ? buildAuthenticatedUrl(cleanUrl, config.username, config.token)
        : cleanUrl;

    runGit(['remote', 'set-url', REMOTE_NAME, fetchUrl], { noCredentials: true });
    try {
        runGit(['fetch', REMOTE_NAME, branch], { timeout: 240000, noCredentials: true });
    } finally {
        runGit(['remote', 'set-url', REMOTE_NAME, cleanUrl], { noCredentials: true });
    }

    onProgress?.({ phase: 'checking_out', percent: 45, message: `Checking out ${branch}...` });
    const remoteRef = `${REMOTE_NAME}/${branch}`;
    try {
        runGit(['checkout', branch], { noCredentials: true });
    } catch {
        runGit(['checkout', '-B', branch, remoteRef], { noCredentials: true });
    }

    onProgress?.({ phase: 'resetting', percent: 60, message: `Resetting to ${remoteRef}...` });
    runGit(['reset', '--hard', remoteRef], { noCredentials: true });

    const commit = runGit(['rev-parse', '--short', 'HEAD'], { noCredentials: true });
    const subject = runGit(['log', '-1', '--pretty=%s'], { noCredentials: true });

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
    listRemoteBranches,
    verifyRepositoryAccess,
    listBranches,
    performGitUpdate
};
