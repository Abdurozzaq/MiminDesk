const express = require('express');
const router = express.Router();
const wizardController = require('./wizardController');
const { authMiddleware, checkPermission } = require('../../core/authMiddleware');

router.get('/status', wizardController.checkStatus);
router.get('/config', wizardController.getConfig);
router.post('/check-database', wizardController.checkDatabase);
router.put('/config', authMiddleware, checkPermission('manage_company'), wizardController.updateConfig);
router.post('/setup', wizardController.setupSystem);

module.exports = router;
