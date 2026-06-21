const { dbState } = require('../config/database');

module.exports = (req, res, next) => {
    // Exclude static assets and wizard routes
    if (
        req.path.startsWith('/wizard') ||
        req.path.startsWith('/js/') ||
        req.path.startsWith('/dist/') ||
        req.path.startsWith('/favicon.ico') ||
        req.path.startsWith('/api/wizard')
    ) {
        return next();
    }

    if (!dbState.isConnected || !dbState.isInitialized) {
        if (req.path.startsWith('/api/')) {
            return res.status(503).json({ error: 'System is not configured. Please complete setup wizard.' });
        }
        return res.redirect('/wizard');
    }

    next();
};
