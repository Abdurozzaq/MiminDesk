const express = require('express');
const router = express.Router();
const ticketsController = require('./ticketsController');
const { authMiddleware, checkPermission } = require('../../core/authMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const dbState = require('../../config/database');

// Configure Multer storage
const uploadDir = path.join(__dirname, '../../public/uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const ALLOWED_MIME_TYPES = [
    'image/jpeg', 'image/png', 'image/gif', 'image/webp',
    'application/pdf',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
];

const fileFilter = (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('File type not allowed. Only Images, PDF, Word, Excel, PowerPoint.'), false);
    }
};

async function getMaxFileSizeBytes() {
    try {
        if (!dbState.isConnected) return 5 * 1024 * 1024;
        const SystemConfig = dbState.models.SystemConfig;
        const config = await SystemConfig.findOne({ where: { key: 'max_file_size_mb' } });
        const mb = config ? parseInt(config.value, 10) : 5;
        const clamped = Math.min(Math.max(mb || 5, 1), 50);
        return clamped * 1024 * 1024;
    } catch {
        return 5 * 1024 * 1024;
    }
}

function createUpload(maxBytes) {
    return multer({
        storage,
        fileFilter,
        limits: { fileSize: maxBytes }
    });
}

function handleMulterError(err, req, res, next) {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
        const maxMB = req._maxFileSizeMB || 5;
        return res.status(400).json({ error: `File too large. Maximum size is ${maxMB}MB per file.` });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({ error: 'Too many files. Maximum 10 attachments allowed.' });
    }
    return res.status(400).json({ error: err.message || 'File upload failed.' });
}

function dynamicUploadArray(fieldName, maxCount) {
    return async (req, res, next) => {
        try {
            const maxBytes = await getMaxFileSizeBytes();
            req._maxFileSizeMB = maxBytes / (1024 * 1024);
            const upload = createUpload(maxBytes);
            upload.array(fieldName, maxCount)(req, res, (err) => handleMulterError(err, req, res, next));
        } catch (err) {
            next(err);
        }
    };
}

function dynamicUploadSingle(fieldName) {
    return async (req, res, next) => {
        try {
            const maxBytes = await getMaxFileSizeBytes();
            req._maxFileSizeMB = maxBytes / (1024 * 1024);
            const upload = createUpload(maxBytes);
            upload.single(fieldName)(req, res, (err) => handleMulterError(err, req, res, next));
        } catch (err) {
            next(err);
        }
    };
}

// Ticket core life-cycle routes
router.post('/', authMiddleware, dynamicUploadArray('attachments', 10), ticketsController.createTicket);
router.get('/', authMiddleware, ticketsController.getTickets);
router.get('/dashboard/metrics', authMiddleware, ticketsController.getDashboardMetrics);

// Ticket reports (must be before /:id)
router.get('/reports/filters', authMiddleware, checkPermission('view_ticket_reports'), ticketsController.getReportFilters);
router.get('/reports/export', authMiddleware, checkPermission('view_ticket_reports'), ticketsController.exportTicketReports);
router.get('/reports', authMiddleware, checkPermission('view_ticket_reports'), ticketsController.getTicketReports);

router.get('/:id', authMiddleware, ticketsController.getTicketById);

// Messaging & collaboration
router.post('/:id/reply', authMiddleware, dynamicUploadSingle('attachment'), ticketsController.replyTicket);
router.post('/:id/delegate', authMiddleware, checkPermission('delegate_tickets'), ticketsController.delegateTicket);
router.patch('/:id/status', authMiddleware, checkPermission('reply_tickets'), ticketsController.updateStatus);
router.patch('/:id/flag', authMiddleware, checkPermission('delegate_tickets'), ticketsController.toggleFlag);
router.get('/:id/audit', authMiddleware, checkPermission('view_tickets'), ticketsController.getAuditLogs);

// Notifications endpoints
router.get('/notifications/active', authMiddleware, ticketsController.getNotifications);
router.patch('/notifications/:id/read', authMiddleware, ticketsController.readNotification);

module.exports = router;
