const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawn } = require('child_process');
const { createWriteStream } = require('fs');
const pgDumpVersion = require('./pgDumpVersion');

const PROJECT_ROOT = path.join(__dirname, '../../..');
const PORTABLE_ROOT = path.join(PROJECT_ROOT, 'tools', 'postgresql');

function platformKey() {
    const p = os.platform();
    if (p === 'win32') return 'win32';
    if (p === 'linux') return 'linux';
    return null;
}

function getPortableDir() {
    const key = platformKey();
    return key ? path.join(PORTABLE_ROOT, key) : null;
}

function getPortableBinPath() {
    const dir = getPortableDir();
    if (!dir) return null;
    const bin = os.platform() === 'win32'
        ? path.join(dir, 'pg_dump.exe')
        : path.join(dir, 'bin', 'pg_dump');
    return fs.existsSync(bin) ? bin : null;
}

function isPortableInstalled() {
    return !!getPortableBinPath();
}

function getPgDumpSpawnEnv() {
    const env = { ...process.env };
    if (os.platform() === 'linux') {
        const libDir = path.join(getPortableDir() || '', 'lib');
        if (fs.existsSync(libDir)) {
            env.LD_LIBRARY_PATH = libDir + (env.LD_LIBRARY_PATH ? `:${env.LD_LIBRARY_PATH}` : '');
        }
    }
    return env;
}

function resolvePgDumpPath() {
    const custom = process.env.PG_DUMP_PATH && process.env.PG_DUMP_PATH.trim();
    if (custom) return custom;

    const portable = getPortableBinPath();
    if (portable) return portable;

    return os.platform() === 'win32' ? 'pg_dump.exe' : 'pg_dump';
}

function readInstallMeta() {
    const metaPath = path.join(PORTABLE_ROOT, '.installed.json');
    if (!fs.existsSync(metaPath)) return null;
    try {
        return JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch {
        return null;
    }
}

function writeInstallMeta(data) {
    fs.mkdirSync(PORTABLE_ROOT, { recursive: true });
    fs.writeFileSync(
        path.join(PORTABLE_ROOT, '.installed.json'),
        JSON.stringify(data, null, 2),
        'utf8'
    );
}

let activeAbort = null;
let activeWriteStream = null;
let activeProcesses = [];

function clearActiveHandles() {
    activeAbort = null;
    activeWriteStream = null;
    activeProcesses = [];
}

function registerExternalAbort(registerAbort, extraAbort) {
    if (!registerAbort) return;
    registerAbort(() => {
        if (activeAbort) activeAbort.abort();
        if (activeWriteStream) {
            try { activeWriteStream.destroy(); } catch { /* ignore */ }
        }
        activeProcesses.forEach((proc) => {
            try { proc.kill(); } catch { /* ignore */ }
        });
        if (typeof extraAbort === 'function') extraAbort();
        clearActiveHandles();
    });
}

function ensureNotCancelled(shouldCancel) {
    if (shouldCancel && shouldCancel()) {
        throw new Error('Installation cancelled');
    }
}

async function downloadFile(url, dest, onProgress, shouldCancel, registerAbort) {
    ensureNotCancelled(shouldCancel);
    const controller = new AbortController();
    activeAbort = controller;
    registerExternalAbort(registerAbort);

    const res = await fetch(url, { redirect: 'follow', signal: controller.signal });
    if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);

    const total = parseInt(res.headers.get('content-length') || '0', 10);
    let downloaded = 0;
    const file = createWriteStream(dest);
    activeWriteStream = file;

    const reader = res.body;
    if (!reader) throw new Error('Empty download response');

    try {
        for await (const chunk of reader) {
            ensureNotCancelled(shouldCancel);
            downloaded += chunk.length;
            file.write(chunk);
            if (onProgress) onProgress(downloaded, total);
        }

        await new Promise((resolve, reject) => {
            file.end(() => resolve());
            file.on('error', reject);
        });
    } catch (err) {
        try { file.destroy(); } catch { /* ignore */ }
        if (shouldCancel && shouldCancel()) throw new Error('Installation cancelled');
        throw err;
    } finally {
        activeWriteStream = null;
    }
}

function runCommand(command, args, options = {}, shouldCancel, registerAbort) {
    ensureNotCancelled(shouldCancel);
    return new Promise((resolve, reject) => {
        const proc = spawn(command, args, { stdio: 'inherit', ...options });
        activeProcesses.push(proc);
        registerExternalAbort(registerAbort);

        proc.on('error', reject);
        proc.on('close', (code) => {
            activeProcesses = activeProcesses.filter((p) => p !== proc);
            if (shouldCancel && shouldCancel()) {
                reject(new Error('Installation cancelled'));
                return;
            }
            if (code === 0) resolve();
            else reject(new Error(`${command} exited with code ${code}`));
        });
    });
}

async function extractArchive(archivePath, extractDir, type, shouldCancel, registerAbort) {
    ensureNotCancelled(shouldCancel);
    fs.mkdirSync(extractDir, { recursive: true });
    if (type === 'zip') {
        if (os.platform() === 'win32') {
            await runCommand('powershell', [
                '-NoProfile', '-Command',
                `Expand-Archive -Path '${archivePath.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`
            ], {}, shouldCancel, registerAbort);
        } else {
            await runCommand('unzip', ['-o', archivePath, '-d', extractDir], {}, shouldCancel, registerAbort);
        }
    } else if (type === 'tar.gz') {
        await runCommand('tar', ['-xzf', archivePath, '-C', extractDir], {}, shouldCancel, registerAbort);
    } else {
        throw new Error(`Unsupported archive type: ${type}`);
    }
}

function copyDirContents(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
        const from = path.join(src, name);
        const to = path.join(dest, name);
        fs.cpSync(from, to, { recursive: true, force: true });
    }
}

function verifyInstalledClientVersion(expectedClientVersion, binPath) {
    return new Promise((resolve, reject) => {
        const proc = spawn(binPath, ['--version'], { env: getPgDumpSpawnEnv() });
        let output = '';
        proc.stdout.on('data', (chunk) => { output += chunk.toString(); });
        proc.stderr.on('data', (chunk) => { output += chunk.toString(); });
        proc.on('error', (err) => reject(new Error(`Failed to verify pg_dump: ${err.message}`)));
        proc.on('close', (code) => {
            const text = output.trim();
            if (code !== 0) {
                reject(new Error(text || `pg_dump --version exited with code ${code}`));
                return;
            }
            const installed = pgDumpVersion.parsePgDumpVersionOutput(text);
            const expected = pgDumpVersion.parsePgVersion(expectedClientVersion);
            if (!installed || !expected) {
                reject(new Error(`Cannot parse pg_dump version from: ${text}`));
                return;
            }
            if (installed.major !== expected.major) {
                reject(new Error(
                    `Wrong client installed: pg_dump ${installed.full}, expected major ${expected.major} ` +
                    `(target ${expectedClientVersion}). Restart server and reinstall.`
                ));
                return;
            }
            resolve(installed);
        });
    });
}

async function resolveInstallTarget() {
    const serverVersion = await pgDumpVersion.getServerPgVersion();
    if (!serverVersion) {
        throw new Error('Cannot detect PostgreSQL server version. Ensure MiminDesk database is connected.');
    }
    const clientVersion = pgDumpVersion.resolveEdbClientVersion(serverVersion);
    return { serverVersion, clientVersion };
}

async function installPortablePgDump(options = {}) {
    const {
        onProgress, onLog, onPhase, force = false,
        shouldCancel, registerAbort
    } = options;
    const log = (msg) => { if (onLog) onLog(msg); };
    const phase = (name, percent, message) => {
        if (shouldCancel && shouldCancel()) return;
        if (onPhase) onPhase(name, percent, message);
    };

    const key = platformKey();
    if (!key) {
        throw new Error(`Portable pg_dump auto-install is not supported on ${os.platform()}. Use system package manager or PG_DUMP_PATH.`);
    }

    ensureNotCancelled(shouldCancel);

    const { serverVersion, clientVersion } = await resolveInstallTarget();
    log(`MiminDesk database: PostgreSQL ${serverVersion}`);
    log(`Target pg_dump client: ${clientVersion} (major version must match server)`);

    const meta = readInstallMeta();
    if (isPortableInstalled() && !force) {
        if (meta && pgDumpVersion.isMajorVersionMatch(serverVersion, meta.version)) {
            const bin = getPortableBinPath();
            log(`Portable pg_dump already installed at ${bin}`);
            phase('already_installed', 100, 'Portable pg_dump already installed');
            return { alreadyInstalled: true, path: bin, meta, serverVersion, clientVersion };
        }
        throw new Error(
            `Portable pg_dump ${meta?.version || 'unknown'} does not match database PostgreSQL ${serverVersion}. ` +
            `Click Reinstall to download client ${clientVersion}.`
        );
    }

    phase('starting', 3, `Preparing PostgreSQL ${clientVersion} client download...`);

    if (force) {
        ensureNotCancelled(shouldCancel);
        const destDir = getPortableDir();
        if (destDir && fs.existsSync(destDir)) {
            fs.rmSync(destDir, { recursive: true, force: true });
            log('Removed existing portable pg_dump for reinstall.');
        }
    }

    const spec = pgDumpVersion.buildPortableDownloadSpec(key, clientVersion);
    const tmpDir = path.join(PORTABLE_ROOT, '.tmp-install');
    const destDir = getPortableDir();

    if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.mkdirSync(tmpDir, { recursive: true });

    const archiveName = key === 'win32' ? 'pgsql-binaries.zip' : 'pgsql-binaries.tar.gz';
    const archivePath = path.join(tmpDir, archiveName);

    log(`Downloading PostgreSQL ${clientVersion} client for ${key}...`);
    log(`Download URL: ${spec.url}`);
    phase('downloading', 5, `Downloading PostgreSQL ${clientVersion} client...`);
    await downloadFile(spec.url, archivePath, onProgress, shouldCancel, registerAbort);

    ensureNotCancelled(shouldCancel);
    log('Extracting archive...');
    phase('extracting', 78, 'Extracting archive...');
    const extractDir = path.join(tmpDir, 'extract');
    await extractArchive(archivePath, extractDir, spec.archive, shouldCancel, registerAbort);

    ensureNotCancelled(shouldCancel);
    const srcBin = path.join(extractDir, spec.binSubdir);
    if (!fs.existsSync(srcBin)) {
        throw new Error(`Expected bin folder not found in archive: ${spec.binSubdir}`);
    }

    phase('installing', 88, 'Copying portable binaries...');
    if (fs.existsSync(destDir)) fs.rmSync(destDir, { recursive: true, force: true });
    fs.mkdirSync(destDir, { recursive: true });

    if (key === 'win32') {
        copyDirContents(srcBin, destDir);
    } else {
        const destBin = path.join(destDir, 'bin');
        copyDirContents(srcBin, destBin);
        const srcLib = path.join(extractDir, spec.libSubdir);
        if (fs.existsSync(srcLib)) {
            copyDirContents(srcLib, path.join(destDir, 'lib'));
        }
        try {
            fs.chmodSync(path.join(destBin, 'pg_dump'), 0o755);
        } catch {
            // ignore chmod errors on some filesystems
        }
    }

    ensureNotCancelled(shouldCancel);
    fs.rmSync(tmpDir, { recursive: true, force: true });
    clearActiveHandles();

    const binPath = getPortableBinPath();
    if (!binPath) throw new Error('Installation completed but pg_dump binary was not found.');

    phase('installing', 94, 'Writing install metadata...');
    const installMeta = {
        version: clientVersion,
        serverVersion,
        platform: key,
        installedAt: new Date().toISOString(),
        path: binPath
    };
    writeInstallMeta(installMeta);
    log(`Portable pg_dump installed: ${binPath}`);

    await verifyInstalledClientVersion(clientVersion, binPath);
    log(`Verified pg_dump client version matches PostgreSQL ${serverVersion}`);

    return {
        alreadyInstalled: false,
        path: binPath,
        meta: installMeta,
        serverVersion,
        clientVersion
    };
}

module.exports = {
    PORTABLE_ROOT,
    platformKey,
    getPortableBinPath,
    isPortableInstalled,
    resolvePgDumpPath,
    getPgDumpSpawnEnv,
    readInstallMeta,
    resolveInstallTarget,
    installPortablePgDump
};
