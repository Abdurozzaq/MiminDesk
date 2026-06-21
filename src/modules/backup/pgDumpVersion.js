const { dbState } = require('../../config/database');

/** Latest EDB portable client version per PostgreSQL major (from enterprisedb.com) */
const EDB_CLIENT_BY_MAJOR = {
    18: '18.4',
    17: '17.10',
    16: '16.14',
    15: '15.18',
    14: '14.23',
    13: '13.23'
};

function parsePgVersion(versionStr) {
    if (!versionStr) return null;
    const match = String(versionStr).match(/(\d+)\.(\d+)/);
    if (!match) return null;
    return {
        major: parseInt(match[1], 10),
        minor: parseInt(match[2], 10),
        full: `${match[1]}.${match[2]}`
    };
}

function parsePgDumpVersionOutput(output) {
    return parsePgVersion(output);
}

async function getServerPgVersion() {
    if (!dbState.isConnected || !dbState.sequelize) return null;

    try {
        const [rows] = await dbState.sequelize.query('SHOW server_version');
        const row = rows[0];
        if (row) {
            const version = row.server_version ?? row.Server_version ?? Object.values(row)[0];
            if (version) return String(version);
        }
    } catch {
        // try fallback below
    }

    try {
        const [rows] = await dbState.sequelize.query('SELECT version() AS version');
        const row = rows[0];
        const text = row?.version ?? Object.values(row || {})[0];
        if (text) {
            const match = String(text).match(/PostgreSQL\s+([\d.]+)/i);
            if (match) return match[1];
        }
    } catch {
        // ignore
    }

    return null;
}

function resolveEdbClientVersion(serverVersionStr) {
    const parsed = parsePgVersion(serverVersionStr);
    if (!parsed) {
        throw new Error(`Cannot parse PostgreSQL server version: ${serverVersionStr}`);
    }
    const clientVersion = EDB_CLIENT_BY_MAJOR[parsed.major];
    if (!clientVersion) {
        throw new Error(
            `PostgreSQL ${parsed.major}.x is not supported for portable auto-install. ` +
            'Install matching postgresql-client manually and set PG_DUMP_PATH in .env.'
        );
    }
    return clientVersion;
}

function isMajorVersionMatch(serverVersionStr, clientVersionStr) {
    const server = parsePgVersion(serverVersionStr);
    const client = parsePgVersion(clientVersionStr);
    if (!server || !client) return false;
    return server.major === client.major;
}

function buildPortableDownloadSpec(platformKey, clientVersion) {
    const specs = {
        win32: {
            url: `https://get.enterprisedb.com/postgresql/postgresql-${clientVersion}-1-windows-x64-binaries.zip`,
            archive: 'zip',
            binSubdir: 'pgsql/bin'
        },
        linux: {
            url: `https://get.enterprisedb.com/postgresql/postgresql-${clientVersion}-1-linux-x64-binaries.tar.gz`,
            archive: 'tar.gz',
            binSubdir: 'pgsql/bin',
            libSubdir: 'pgsql/lib'
        }
    };
    const spec = specs[platformKey];
    if (!spec) throw new Error(`Unsupported platform for portable pg_dump: ${platformKey}`);
    return { ...spec, clientVersion };
}

function buildVersionMismatchMessage(serverVersion, clientVersionLabel, recommendedClient) {
    const client = parsePgVersion(clientVersionLabel);
    const clientLabel = client ? `${client.major}.${client.minor}` : clientVersionLabel;
    return `pg_dump client (${clientLabel}) does not match MiminDesk database PostgreSQL ${serverVersion}. ` +
        `Install/reinstall portable client ${recommendedClient}.`;
}

module.exports = {
    EDB_CLIENT_BY_MAJOR,
    parsePgVersion,
    parsePgDumpVersionOutput,
    getServerPgVersion,
    resolveEdbClientVersion,
    isMajorVersionMatch,
    buildPortableDownloadSpec,
    buildVersionMismatchMessage
};
