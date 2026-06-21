# Portable pg_dump

MiminDesk can bundle PostgreSQL client tools inside this folder so database backup works without a system-wide install.

## Quick setup

```bash
npm run setup:pgdump
```

Or from **Admin Console → Backup → Install Portable pg_dump**.

## Layout after install

```
tools/postgresql/
  win32/          # Windows — pg_dump.exe + required DLLs
  linux/
    bin/pg_dump
    lib/            # shared libraries (LD_LIBRARY_PATH)
  .installed.json   # install metadata (gitignored)
```

## Resolution order

1. `PG_DUMP_PATH` in `.env` (override)
2. Portable binary in `tools/postgresql/`
3. System `pg_dump` in PATH

## Notes

- Download size is ~300 MB (PostgreSQL client binaries from EDB, version matched to your database).
- Client major version must match the MiminDesk database server (detected automatically on install).
- Binaries are not committed to git; run setup on each server once.
- macOS is not auto-supported; set `PG_DUMP_PATH` manually or use Homebrew `postgresql@16`.
