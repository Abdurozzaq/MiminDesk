const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { dbState, Op } = require('../../config/database');

const registerCustomer = async (req, res) => {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
        return res.status(400).json({ error: 'All fields are required.' });
    }

    try {
        const User = dbState.models.User;
        const Role = dbState.models.Role;
        
        // Find default Customer role
        const customerRole = await Role.findOne({ where: { name: 'Customer' } });
        if (!customerRole) {
            return res.status(500).json({ error: 'Customer role configuration missing in database.' });
        }

        // Check if email already exists
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ error: 'Email already registered.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await User.create({
            name,
            email,
            password: hashedPassword,
            roleId: customerRole.id,
            departmentId: null
        });

        const token = jwt.sign({ id: newUser.id }, process.env.JWT_SECRET || 'supersecretretrokey123', {
            expiresIn: '24h'
        });

        res.cookie('token', token, { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 });
        res.json({ success: true, user: { id: newUser.id, name: newUser.name, role: customerRole.name } });
    } catch (err) {
        console.error('[AUTH ERROR] Register failed:', err);
        res.status(500).json({ error: 'Registration failed.' });
    }
};

const login = async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
    }

    try {
        const User = dbState.models.User;
        const Role = dbState.models.Role;

        const user = await User.findOne({ 
            where: { email },
            include: [{ model: Role, as: 'Role' }]
        });
        
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: 'Invalid email or password.' });
        }

        const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET || 'supersecretretrokey123', {
            expiresIn: '24h'
        });

        res.cookie('token', token, { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 });
        res.json({ success: true, user: { id: user.id, name: user.name, role: user.Role ? user.Role.name : 'Customer' } });
    } catch (err) {
        console.error('[AUTH ERROR] Login failed:', err);
        res.status(500).json({ error: 'Login failed.' });
    }
};

const logout = (req, res) => {
    res.clearCookie('token');
    res.json({ success: true });
};

const getMe = (req, res) => {
    if (!req.user) {
        return res.status(401).json({ error: 'Not authenticated.' });
    }
    res.json({
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        avatar_path: req.user.avatar_path,
        role: req.user.Role ? req.user.Role.name : 'Customer',
        permissions: req.user.Role ? req.user.Role.permissions : [],
        department: req.user.Department ? req.user.Department.name : null,
        departmentId: req.user.departmentId
    });
};

const updateAvatar = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded.' });
    }

    try {
        const User = dbState.models.User;
        const user = await User.findByPk(req.user.id);
        if (!user) return res.status(404).json({ error: 'User not found.' });

        user.avatar_path = `/uploads/${req.file.filename}`;
        await user.save();

        res.json({ success: true, avatar_path: user.avatar_path });
    } catch (err) {
        console.error('[AVATAR ERROR] Update failed:', err);
        res.status(500).json({ error: 'Failed to update avatar.' });
    }
};

// Admin list all internal users (with pagination, sorting, search)
const adminListUsers = async (req, res) => {
    try {
        const User = dbState.models.User;
        const Role = dbState.models.Role;
        const Department = dbState.models.Department;

        const { page = 1, limit = 10, search = '', sortBy = 'name', sortOrder = 'ASC' } = req.query;
        const parsedPage = parseInt(page);
        const parsedLimit = parseInt(limit);
        const offset = (parsedPage - 1) * parsedLimit;

        const where = {};
        if (search) {
            where[Op.or] = [
                { name: { [Op.iLike]: `%${search}%` } },
                { email: { [Op.iLike]: `%${search}%` } }
            ];
        }

        const allowedSortFields = ['name', 'email', 'createdAt'];
        const finalSortField = allowedSortFields.includes(sortBy) ? sortBy : 'name';
        const finalSortOrder = sortOrder.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

        const { count, rows } = await User.findAndCountAll({
            where,
            include: [
                { model: Role, as: 'Role', attributes: ['id', 'name', 'permissions'] },
                { model: Department, as: 'Department', attributes: ['id', 'name'] }
            ],
            attributes: ['id', 'name', 'email', 'createdAt'],
            order: [[finalSortField, finalSortOrder]],
            limit: parsedLimit,
            offset: offset
        });

        res.json({
            data: rows,
            total: count,
            page: parsedPage,
            limit: parsedLimit
        });
    } catch (err) {
        console.error('[AUTH ERROR] Fetch users list failed:', err);
        res.status(500).json({ error: 'Failed to retrieve user list.' });
    }
};

// Admin creates agent or staff user
const adminCreateUser = async (req, res) => {
    const { name, email, password, roleId, departmentId } = req.body;
    if (!name || !email || !password || !roleId) {
        return res.status(400).json({ error: 'Name, email, password, and role are required.' });
    }

    try {
        const User = dbState.models.User;
        
        // Check if email already exists
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
            return res.status(400).json({ error: 'Email already registered.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await User.create({
            name,
            email,
            password: hashedPassword,
            roleId,
            departmentId: departmentId || null
        });

        res.json({ success: true, user: { id: newUser.id, name: newUser.name, email: newUser.email } });
    } catch (err) {
        console.error('[AUTH ERROR] Admin user creation failed:', err);
        res.status(500).json({ error: 'Failed to create internal user.' });
    }
};

// --- DEPARTMENT MANAGEMENT ---
const listDepartments = async (req, res) => {
    try {
        const Department = dbState.models.Department;
        const { page, limit = 10, search = '', sortBy = 'name', sortOrder = 'ASC' } = req.query;

        if (page) {
            const parsedPage = parseInt(page);
            const parsedLimit = parseInt(limit);
            const offset = (parsedPage - 1) * parsedLimit;

            const where = {};
            if (search) {
                where.name = { [Op.iLike]: `%${search}%` };
            }

            const finalSortOrder = sortOrder.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

            const { count, rows } = await Department.findAndCountAll({
                where,
                order: [['name', finalSortOrder]],
                limit: parsedLimit,
                offset
            });

            return res.json({
                data: rows,
                total: count,
                page: parsedPage,
                limit: parsedLimit
            });
        }

        const departments = await Department.findAll({ order: [['name', 'ASC']] });
        res.json(departments);
    } catch (err) {
        console.error('[AUTH ERROR] Fetch departments failed:', err);
        res.status(500).json({ error: 'Failed to retrieve departments.' });
    }
};

const createDepartment = async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Department name is required.' });

    try {
        const Department = dbState.models.Department;
        const dept = await Department.create({ name });
        res.json({ success: true, department: dept });
    } catch (err) {
        console.error('[AUTH ERROR] Create department failed:', err);
        res.status(500).json({ error: 'Failed to create department. (Must be unique).' });
    }
};

// --- ROLE MANAGEMENT (RBAC) ---
const listRoles = async (req, res) => {
    try {
        const Role = dbState.models.Role;
        const roles = await Role.findAll({ order: [['name', 'ASC']] });
        res.json(roles);
    } catch (err) {
        console.error('[AUTH ERROR] Fetch roles failed:', err);
        res.status(500).json({ error: 'Failed to retrieve roles.' });
    }
};

const updateRolePermissions = async (req, res) => {
    const { permissions } = req.body;
    if (!permissions || !Array.isArray(permissions)) {
        return res.status(400).json({ error: 'Permissions array is required.' });
    }

    try {
        const Role = dbState.models.Role;
        const role = await Role.findByPk(req.params.id);
        if (!role) return res.status(404).json({ error: 'Role not found.' });

        role.permissions = permissions;
        await role.save();

        res.json({ success: true, role });
    } catch (err) {
        console.error('[AUTH ERROR] Update role permissions failed:', err);
        res.status(500).json({ error: 'Failed to update permissions.' });
    }
};

const adminUpdateUser = async (req, res) => {
    const { name, email, password, roleId, departmentId } = req.body;
    if (!name || !email || !roleId) {
        return res.status(400).json({ error: 'Name, email, and role are required.' });
    }

    try {
        const User = dbState.models.User;
        const user = await User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ error: 'User not found.' });

        user.name = name;
        user.email = email;
        user.roleId = roleId;
        user.departmentId = departmentId || null;

        if (password) {
            user.password = await bcrypt.hash(password, 10);
        }

        await user.save();
        res.json({ success: true, user: { id: user.id, name: user.name, email: user.email } });
    } catch (err) {
        console.error('[AUTH ERROR] Update user failed:', err);
        res.status(500).json({ error: 'Failed to update user.' });
    }
};

const adminDeleteUser = async (req, res) => {
    try {
        const User = dbState.models.User;
        const user = await User.findByPk(req.params.id);
        if (!user) return res.status(404).json({ error: 'User not found.' });

        await user.destroy();
        res.json({ success: true, message: 'User deleted successfully.' });
    } catch (err) {
        console.error('[AUTH ERROR] Delete user failed:', err);
        res.status(500).json({ error: 'Failed to delete user.' });
    }
};

const updateDepartment = async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Department name is required.' });

    try {
        const Department = dbState.models.Department;
        const dept = await Department.findByPk(req.params.id);
        if (!dept) return res.status(404).json({ error: 'Department not found.' });

        dept.name = name;
        await dept.save();
        res.json({ success: true, department: dept });
    } catch (err) {
        console.error('[AUTH ERROR] Update department failed:', err);
        res.status(500).json({ error: 'Failed to update department. (Must be unique).' });
    }
};

const deleteDepartment = async (req, res) => {
    try {
        const Department = dbState.models.Department;
        const dept = await Department.findByPk(req.params.id);
        if (!dept) return res.status(404).json({ error: 'Department not found.' });

        await dept.destroy();
        res.json({ success: true, message: 'Department deleted successfully.' });
    } catch (err) {
        console.error('[AUTH ERROR] Delete department failed:', err);
        res.status(500).json({ error: 'Failed to delete department.' });
    }
};

const createRole = async (req, res) => {
    const { name } = req.body;
    if (!name) return res.status(400).json({ error: 'Role name is required.' });

    try {
        const Role = dbState.models.Role;
        const role = await Role.create({
            name,
            permissions: []
        });
        res.json({ success: true, role });
    } catch (err) {
        console.error('[AUTH ERROR] Create role failed:', err);
        res.status(500).json({ error: 'Failed to create role. (Must be unique).' });
    }
};

module.exports = {
    registerCustomer,
    login,
    logout,
    getMe,
    updateAvatar,
    adminListUsers,
    adminCreateUser,
    adminUpdateUser,
    adminDeleteUser,
    listDepartments,
    createDepartment,
    updateDepartment,
    deleteDepartment,
    listRoles,
    createRole,
    updateRolePermissions
};
