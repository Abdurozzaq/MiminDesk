const express = require('express');
const router = express.Router();
const adminLogsController = require('./adminLogsController');
const { authMiddleware, checkPermission } = require('../../core/authMiddleware');

const guard = [authMiddleware, checkPermission('manage_company')];

router.get('/overview', guard, adminLogsController.getOverview);
router.get('/', guard, adminLogsController.getLogs);
router.post('/clear', guard, adminLogsController.clearLogs);
router.post('/clear-cache', guard, adminLogsController.clearCache);

module.exports = router;
