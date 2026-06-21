const express = require('express');
const router = express.Router();
const authController = require('./authController');
const { authMiddleware, checkPermission } = require('../../core/authMiddleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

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

const upload = multer({ 
    storage,
    limits: { fileSize: 2 * 1024 * 1024 } // 2MB limit for avatar
});

router.post('/register', authController.registerCustomer);
router.post('/login', authController.login);
router.post('/logout', authController.logout);
router.get('/me', authMiddleware, authController.getMe);
router.post('/me/avatar', authMiddleware, upload.single('avatar'), authController.updateAvatar);

// Admin-level user management routes
router.get('/admin/users', authMiddleware, checkPermission('manage_company'), authController.adminListUsers);
router.post('/admin/create-user', authMiddleware, checkPermission('manage_company'), authController.adminCreateUser);
router.put('/admin/users/:id', authMiddleware, checkPermission('manage_company'), authController.adminUpdateUser);
router.delete('/admin/users/:id', authMiddleware, checkPermission('manage_company'), authController.adminDeleteUser);

// Department management routes
router.get('/departments', authMiddleware, authController.listDepartments);
router.post('/departments', authMiddleware, checkPermission('manage_company'), authController.createDepartment);
router.put('/departments/:id', authMiddleware, checkPermission('manage_company'), authController.updateDepartment);
router.delete('/departments/:id', authMiddleware, checkPermission('manage_company'), authController.deleteDepartment);

// Role management routes (RBAC)
router.get('/roles', authMiddleware, authController.listRoles);
router.post('/roles', authMiddleware, checkPermission('manage_roles'), authController.createRole);
router.put('/roles/:id', authMiddleware, checkPermission('manage_roles'), authController.updateRolePermissions);

module.exports = router;
