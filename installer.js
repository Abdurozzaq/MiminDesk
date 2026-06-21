const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;

function runCommand(command, desc) {
    console.log(`\x1b[36m[INSTALLER] Executing: ${desc}...\x1b[0m`);
    try {
        execSync(command, { stdio: 'inherit', cwd: ROOT });
        console.log(`\x1b[32m[INSTALLER] Success: ${desc}\x1b[0m\n`);
    } catch (error) {
        console.error(`\x1b[31m[INSTALLER ERROR] Failed: ${desc}\x1b[0m`);
        console.error(error.message || error);
        process.exit(1);
    }
}

function ensureDir(relativePath) {
    const full = path.join(ROOT, relativePath);
    if (!fs.existsSync(full)) {
        fs.mkdirSync(full, { recursive: true });
        console.log(`\x1b[32m[INSTALLER] Created directory: ${relativePath}\x1b[0m`);
    }
}

function writeFileIfMissing(relativePath, content) {
    const full = path.join(ROOT, relativePath);
    if (!fs.existsSync(full)) {
        fs.writeFileSync(full, content, 'utf8');
        console.log(`\x1b[32m[INSTALLER] Created ${relativePath}\x1b[0m`);
    }
}

console.log(`
\x1b[33m==================================================
  MIMINDESK AUTOMATED SYSTEM INSTALLER
==================================================\x1b[0m
`);

// 1. Dependencies
runCommand('npm install', 'Installing Node.js dependencies');

// 2. Project directories for new modules
ensureDir('src/public/dist');
ensureDir('logs');
ensureDir('backups');
ensureDir('tools/postgresql');
ensureDir('tools/postgresql/win32');
ensureDir('tools/postgresql/linux');

// 3. Tailwind setup
writeFileIfMissing('src/public/input.css', `@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap');

@tailwind base;
@tailwind components;
@tailwind utilities;
`);

writeFileIfMissing('tailwind.config.js', `/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ["./src/**/*.{html,js,ejs}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ['Share Tech Mono', 'monospace', 'Courier New'],
        sans: ['Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
`);

runCommand(
    'npx tailwindcss -i ./src/public/input.css -o ./src/public/dist/style.css --minify',
    'Compiling Tailwind CSS'
);

// 4. Default environment file
writeFileIfMissing('.env', `PORT=3000
JWT_SECRET=change-me-to-a-long-random-secret
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=postgres
DB_NAME=mimindesk

# Optional overrides
# BACKUP_TZ=Asia/Jakarta
# PG_DUMP_PATH=
`);

console.log(`
\x1b[35m==================================================
  INSTALLATION COMPLETED SUCCESSFULLY!
==================================================\x1b[0m

Next steps:
  1. Edit \`.env\` with your PostgreSQL credentials
  2. Start server:  \x1b[36mnpm run dev\x1b[0m
  3. Open browser:  \x1b[36mhttp://localhost:3000\x1b[0m
  4. Complete setup wizard (database must be empty or new)

Optional after setup:
  \x1b[33mAdmin > Backup\x1b[0m          Install portable pg_dump for database backup
  \x1b[33mnpm run setup:pgdump\x1b[0m   CLI install pg_dump (matches DB version)
  \x1b[33mnpm run seed:dummy\x1b[0m     Seed demo tickets/users for testing
  \x1b[33mAdmin > Logs\x1b[0m           Runtime / backup / tools / error logs

Important:
  • Setup wizard will \x1b[31mFAIL\x1b[0m if target database already has data
  • Use a new empty database name for fresh install
`);
