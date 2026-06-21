const express = require('express');
const router = express.Router();
const backupController = require('./backupController');
const { authMiddleware, checkPermission } = require('../../core/authMiddleware');

const guard = [authMiddleware, checkPermission('manage_company')];

router.get('/config', guard, backupController.getConfig);
router.get('/pg-dump/status', guard, backupController.getPgDumpStatus);
router.get('/pg-dump/install/progress', guard, backupController.getInstallProgress);
router.post('/pg-dump/install', guard, backupController.installPortablePgDump);
router.post('/pg-dump/install/cancel', guard, backupController.cancelInstallPgDump);
router.get('/run/progress', guard, backupController.getRunProgress);
router.post('/run/cancel', guard, backupController.cancelBackupRun);
router.put('/config', guard, backupController.updateConfig);
router.post('/run', guard, backupController.runNow);
router.post('/test/:type', guard, backupController.testConnection);
router.get('/download/:filename', guard, backupController.downloadLocal);
router.delete('/local/:filename', guard, backupController.deleteLocal);

module.exports = router;
