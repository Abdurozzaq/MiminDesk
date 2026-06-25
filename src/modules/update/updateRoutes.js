const express = require('express');
const router = express.Router();
const updateController = require('./updateController');
const { authMiddleware, checkPermission, checkSuperAdmin } = require('../../core/authMiddleware');

const guard = [authMiddleware, checkPermission('manage_company'), checkSuperAdmin];

router.get('/status', guard, updateController.getStatus);
router.put('/config', guard, updateController.saveSettings);
router.post('/detect', guard, updateController.detectRepo);
router.post('/branches', guard, updateController.listBranches);
router.post('/run', guard, updateController.runUpdate);
router.get('/progress', guard, updateController.getProgress);

module.exports = router;
