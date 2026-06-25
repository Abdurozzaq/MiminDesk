const jwt = require('jsonwebtoken');
const { dbState } = require('../config/database');

const authMiddleware = async (req, res, next) => {
    const token = req.cookies.token;
    if (!token) {
        if (req.path.startsWith('/api/')) {
            return res.status(401).json({ error: 'Unauthorized. Please log in.' });
        }
        return res.redirect('/login');
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretretrokey123');
        const User = dbState.models.User;
        const Role = dbState.models.Role;
        const Department = dbState.models.Department;

        const user = await User.findByPk(decoded.id, {
            include: [
                { model: Role, as: 'Role' },
                { model: Department, as: 'Department' }
            ]
        });

        if (!user) {
            res.clearCookie('token');
            if (req.path.startsWith('/api/')) {
                return res.status(401).json({ error: 'User session invalid.' });
            }
            return res.redirect('/login');
        }

        req.user = user;
        next();
    } catch (err) {
        res.clearCookie('token');
        if (req.path.startsWith('/api/')) {
            return res.status(401).json({ error: 'Invalid or expired session.' });
        }
        return res.redirect('/login');
    }
};

const checkPermission = (requiredPermission) => {
    return (req, res, next) => {
        if (!req.user || !req.user.Role) {
            if (req.path.startsWith('/api/')) {
                return res.status(403).json({ error: 'Forbidden. Role configuration missing.' });
            }
            return res.redirect('/login');
        }

        const permissions = req.user.Role.permissions || [];
        if (!permissions.includes(requiredPermission)) {
            if (req.path.startsWith('/api/')) {
                return res.status(403).json({ error: `Forbidden. Requires permission: ${requiredPermission}` });
            }
            return res.redirect('/tickets');
        }
        next();
    };
};

const checkSuperAdmin = (req, res, next) => {
    if (!req.user?.Role || req.user.Role.name !== 'Super Admin') {
        return res.status(403).json({ error: 'Only Super Admin can manage application updates.' });
    }
    next();
};

module.exports = { authMiddleware, checkPermission, checkSuperAdmin };
