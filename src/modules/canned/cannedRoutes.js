const express = require('express');
const router = express.Router();
const cannedController = require('./cannedController');
const { authMiddleware, checkPermission } = require('../../core/authMiddleware');

router.get('/', authMiddleware, cannedController.listTemplates);
router.post('/', authMiddleware, checkPermission('manage_canned_responses'), cannedController.createTemplate);
router.delete('/:id', authMiddleware, checkPermission('manage_canned_responses'), cannedController.deleteTemplate);

module.exports = router;
