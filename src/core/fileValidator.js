const fs = require('fs');
const path = require('path');

function validateCoreModules(requiredFiles) {
    for (let file of requiredFiles) {
        // Paths are relative to the project root (one level up from src/)
        const filePath = path.join(__dirname, '../../', file);
        if (!fs.existsSync(filePath)) {
            console.error(`\x1b[31m[SYSTEM FATAL]: Missing Required Module Component: ${file}\x1b[0m`);
            process.exit(1); // Crash early
        }
    }
    console.log("\x1b[32m[SYSTEM OK]: All core modules validated.\x1b[0m");
}

module.exports = validateCoreModules;
