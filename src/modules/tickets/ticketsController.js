const { dbState, Op } = require('../../config/database');

// Helper to generate dynamic, sequential ticket ID using Postgres sequences
async function generateTicketId() {
    const sequelize = dbState.sequelize;
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const seqName = `seq_tkt_${todayStr}`;
    
    return await sequelize.transaction(async (t) => {
        await sequelize.query(`CREATE SEQUENCE IF NOT EXISTS "${seqName}" START 1;`, { transaction: t });
        const [seqResult] = await sequelize.query(`SELECT nextval('"${seqName}"');`, { transaction: t });
        const nextVal = seqResult[0].nextval;
        const nextNum = String(nextVal).padStart(4, '0');
        return `TKT-${todayStr}-${nextNum}`;
    });
}

// Helper to create notification
async function createNotification(userId, title, message) {
    if (!userId) return;
    try {
        await dbState.models.Notification.create({ userId, title, message });
    } catch (err) {
        console.error('[NOTIFICATION ERROR] Failed to create notification:', err);
    }
}

// Helper to write audit log
async function writeAuditLog(ticketId, action, details, performedById) {
    try {
        await dbState.models.AuditLog.create({ ticketId, action, details, performedById });
    } catch (err) {
        console.error('[AUDIT ERROR] Failed to write log:', err);
    }
}

const createTicket = async (req, res) => {
    const { subject, description, categoryId, priority } = req.body;
    if (!subject || !description || !categoryId) {
        return res.status(400).json({ error: 'Subject, description, and category are required.' });
    }

    try {
        const Ticket = dbState.models.Ticket;
        const IssueCategory = dbState.models.IssueCategory;
        const Department = dbState.models.Department;

        const ticketId = await generateTicketId();

        // Dynamic routing: find department with same name as category, else CS, else first dept
        const category = await IssueCategory.findByPk(categoryId);
        if (!category) return res.status(400).json({ error: 'Invalid issue category.' });

        let assignedDept = await Department.findOne({ where: { name: category.name } });
        if (!assignedDept) assignedDept = await Department.findOne({ where: { name: 'Customer Service' } });
        if (!assignedDept) assignedDept = await Department.findOne();

        const ticket = await Ticket.create({
            id: ticketId,
            subject,
            description,
            priority: priority ? parseInt(priority) : 3,
            status: 'open',
            reporterId: req.user.id,
            categoryId,
            assignedDepartmentId: assignedDept ? assignedDept.id : null
        });

        // Save file attachments
        if (req.files && req.files.length > 0) {
            const TicketAttachment = dbState.models.TicketAttachment;
            for (const file of req.files) {
                await TicketAttachment.create({
                    ticketId: ticketId,
                    file_path: `/uploads/${file.filename}`,
                    file_name: file.originalname,
                    file_size: file.size
                });
            }
        }

        // Write Audit Log
        await writeAuditLog(ticketId, 'TICKET_CREATED', `Ticket created by ${req.user.name}`, req.user.id);

        // Notify agents in that department
        if (assignedDept) {
            const User = dbState.models.User;
            const deptUsers = await User.findAll({ where: { departmentId: assignedDept.id } });
            for (let u of deptUsers) {
                await createNotification(u.id, 'New Ticket Registered', `Ticket ${ticketId} has been routed to your department: ${assignedDept.name}`);
            }
        }

        res.json({ success: true, ticket });
    } catch (err) {
        console.error('[TICKET ERROR] Create failed:', err);
        res.status(500).json({ error: 'Failed to create ticket.' });
    }
};

const getTickets = async (req, res) => {
    const { status, search, categoryId, departmentId, isFlagged, startDate, endDate, page, limit, sortBy, sortOrder } = req.query;

    try {
        const Ticket = dbState.models.Ticket;
        const User = dbState.models.User;
        const Department = dbState.models.Department;
        const IssueCategory = dbState.models.IssueCategory;

        let whereClause = {};

        // RBAC constraint: Customers only see their own reported tickets
        if (req.user.Role && req.user.Role.name === 'Customer') {
            whereClause.reporterId = req.user.id;
        } else {
            // Internal staff/agents filter
            if (departmentId) whereClause.assignedDepartmentId = departmentId;
            if (isFlagged === 'true') whereClause.is_flagged = true;
        }

        // Common filters
        if (status) whereClause.status = status;
        if (categoryId) whereClause.categoryId = categoryId;
        
        // Date range filter
        if (startDate && endDate) {
            whereClause.createdAt = {
                [Op.between]: [new Date(startDate), new Date(endDate + 'T23:59:59.999Z')]
            };
        }

        // Search text matching ID, subject, or description
        if (search) {
            whereClause[Op.or] = [
                { id: { [Op.iLike]: `%${search}%` } },
                { subject: { [Op.iLike]: `%${search}%` } },
                { description: { [Op.iLike]: `%${search}%` } }
            ];
        }

        // Server-side pagination & sorting
        const pageNum = parseInt(page) || 1;
        const limitNum = parseInt(limit) || 10;
        const offset = (pageNum - 1) * limitNum;

        const sortField = sortBy || 'createdAt';
        const sortDirection = sortOrder || 'DESC';

        const allowedSortFields = ['id', 'subject', 'priority', 'status', 'createdAt'];
        const finalSortField = allowedSortFields.includes(sortField) ? sortField : 'createdAt';
        const finalSortDir = sortDirection.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        const { count, rows } = await Ticket.findAndCountAll({
            where: whereClause,
            include: [
                { model: User, as: 'Reporter', attributes: ['name', 'email'] },
                { model: Department, as: 'AssignedDepartment', attributes: ['name'] },
                { model: User, as: 'AssignedAgent', attributes: ['name'] },
                { model: IssueCategory, as: 'Category', attributes: ['name'] }
            ],
            limit: limitNum,
            offset: offset,
            order: [[finalSortField, finalSortDir]],
            distinct: true
        });

        res.json({
            success: true,
            tickets: rows,
            totalCount: count,
            totalPages: Math.ceil(count / limitNum),
            currentPage: pageNum,
            limit: limitNum
        });
    } catch (err) {
        console.error('[TICKET ERROR] Fetch tickets list failed:', err);
        res.status(500).json({ error: 'Failed to retrieve tickets.' });
    }
};

const getDashboardMetrics = async (req, res) => {
    try {
        const Ticket = dbState.models.Ticket;

        let whereClause = {};
        if (req.user.Role && req.user.Role.name === 'Customer') {
            whereClause.reporterId = req.user.id;
        }

        const total = await Ticket.count({ where: whereClause });
        const open = await Ticket.count({ where: { ...whereClause, status: 'open' } });
        const inProgress = await Ticket.count({ where: { ...whereClause, status: 'in_progress' } });
        const resolved = await Ticket.count({ where: { ...whereClause, status: 'resolved' } });
        const closed = await Ticket.count({ where: { ...whereClause, status: 'closed' } });

        res.json({
            success: true,
            total,
            open,
            inProgress,
            resolved,
            closed
        });
    } catch (err) {
        console.error('[METRICS ERROR] Fetch failed:', err);
        res.status(500).json({ error: 'Failed to retrieve dashboard metrics.' });
    }
};

const getTicketById = async (req, res) => {
    try {
        const Ticket = dbState.models.Ticket;
        const User = dbState.models.User;
        const Department = dbState.models.Department;
        const IssueCategory = dbState.models.IssueCategory;
        const Message = dbState.models.Message;

        const TicketAttachment = dbState.models.TicketAttachment;

        const ticket = await Ticket.findByPk(req.params.id, {
            include: [
                { model: User, as: 'Reporter', attributes: ['name', 'email'] },
                { model: Department, as: 'AssignedDepartment', attributes: ['name'] },
                { model: User, as: 'AssignedAgent', attributes: ['name'] },
                { model: IssueCategory, as: 'Category', attributes: ['name'] },
                {
                    model: Message,
                    as: 'Messages',
                    include: [
                        { model: User, as: 'Sender', attributes: ['name', 'roleId'] }
                    ]
                },
                { model: TicketAttachment, as: 'Attachments' }
            ],
            order: [[{ model: Message, as: 'Messages' }, 'createdAt', 'ASC']]
        });

        if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

        // Customer constraint
        if (req.user.Role && req.user.Role.name === 'Customer' && ticket.reporterId !== req.user.id) {
            return res.status(403).json({ error: 'Unauthorized to view this ticket.' });
        }

        res.json(ticket);
    } catch (err) {
        console.error('[TICKET ERROR] Fetch single ticket failed:', err);
        res.status(500).json({ error: 'Failed to retrieve ticket details.' });
    }
};

const replyTicket = async (req, res) => {
    const { messageText, parentMessageId } = req.body;
    if (!messageText) return res.status(400).json({ error: 'Message text is required.' });

    try {
        const Ticket = dbState.models.Ticket;
        const Message = dbState.models.Message;

        const ticket = await Ticket.findByPk(req.params.id);
        if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

        // Customer constraint
        if (req.user.Role && req.user.Role.name === 'Customer' && ticket.reporterId !== req.user.id) {
            return res.status(403).json({ error: 'Unauthorized.' });
        }

        // Attachment file details if uploaded
        let attachment_path = null;
        let attachment_name = null;
        if (req.file) {
            attachment_path = `/uploads/${req.file.filename}`;
            attachment_name = req.file.originalname;
        }

        let quoted_text = null;
        if (parentMessageId) {
            const parentMsg = await Message.findByPk(parentMessageId);
            if (parentMsg) quoted_text = parentMsg.message_text;
        }

        const reply = await Message.create({
            message_text: messageText,
            parent_message_id: parentMessageId || null,
            attachment_path,
            attachment_name,
            quoted_text, // save parent text snippet
            senderId: req.user.id,
            ticketId: ticket.id
        });

        // Reopen ticket if closed
        if (ticket.status === 'closed') {
            ticket.status = 'open';
            await ticket.save();
            await writeAuditLog(ticket.id, 'STATUS_CHANGED', 'Ticket automatically re-opened due to new message', req.user.id);
        }

        // Notify counterparties
        if (req.user.id === ticket.reporterId) {
            // Reporter replied -> Notify assigned agent or department
            await createNotification(ticket.assignedUserId, 'New Customer Reply', `Customer replied on ticket ${ticket.id}`);
        } else {
            // Agent replied -> Notify reporter
            await createNotification(ticket.reporterId, 'New Support Update', `Agent replied to your ticket ${ticket.id}`);
        }

        res.json({ success: true, reply });
    } catch (err) {
        console.error('[TICKET ERROR] Reply failed:', err);
        res.status(500).json({ error: 'Failed to submit reply.' });
    }
};

const delegateTicket = async (req, res) => {
    const { assignedDepartmentId, assignedUserId } = req.body;
    if (!assignedDepartmentId) return res.status(400).json({ error: 'Target department is required.' });

    try {
        const Ticket = dbState.models.Ticket;
        const Department = dbState.models.Department;
        const User = dbState.models.User;

        const ticket = await Ticket.findByPk(req.params.id);
        if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

        const dept = await Department.findByPk(assignedDepartmentId);
        if (!dept) return res.status(400).json({ error: 'Target department does not exist.' });

        let agentName = 'None';
        if (assignedUserId) {
            const agent = await User.findByPk(assignedUserId);
            if (agent) agentName = agent.name;
        }

        ticket.assignedDepartmentId = assignedDepartmentId;
        ticket.assignedUserId = assignedUserId || null;
        await ticket.save();

        // Write Audit Log
        await writeAuditLog(ticket.id, 'DELEGATED', `Ticket delegated to department: ${dept.name} (Assigned Agent: ${agentName})`, req.user.id);

        // Notify target agent or department users
        if (assignedUserId) {
            await createNotification(assignedUserId, 'Ticket Assigned', `Ticket ${ticket.id} has been assigned to you.`);
        } else {
            const deptUsers = await User.findAll({ where: { departmentId: assignedDepartmentId } });
            for (let u of deptUsers) {
                await createNotification(u.id, 'New Ticket Routed', `Ticket ${ticket.id} routed to your department.`);
            }
        }

        res.json({ success: true, message: 'Ticket successfully delegated.' });
    } catch (err) {
        console.error('[TICKET ERROR] Delegation failed:', err);
        res.status(500).json({ error: 'Failed to delegate ticket.' });
    }
};

const updateStatus = async (req, res) => {
    const { status } = req.body;
    const allowed = ['open', 'in_progress', 'resolved', 'closed'];
    if (!status || !allowed.includes(status)) {
        return res.status(400).json({ error: 'Invalid status.' });
    }

    try {
        const Ticket = dbState.models.Ticket;
        const ticket = await Ticket.findByPk(req.params.id);
        if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

        // Customer constraint
        if (req.user.Role && req.user.Role.name === 'Customer' && ticket.reporterId !== req.user.id) {
            return res.status(403).json({ error: 'Unauthorized to modify this ticket.' });
        }

        ticket.status = status;
        await ticket.save();

        // Log audit
        await writeAuditLog(ticket.id, 'STATUS_CHANGED', `Status updated to ${status.toUpperCase()} by ${req.user.name}`, req.user.id);

        // Notify reporter
        await createNotification(ticket.reporterId, 'Ticket Status Update', `Your ticket ${ticket.id} status has changed to ${status.toUpperCase()}`);

        res.json({ success: true, message: 'Status updated.' });
    } catch (err) {
        console.error('[TICKET ERROR] Status update failed:', err);
        res.status(500).json({ error: 'Failed to update status.' });
    }
};

const toggleFlag = async (req, res) => {
    try {
        const Ticket = dbState.models.Ticket;
        const ticket = await Ticket.findByPk(req.params.id);
        if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

        ticket.is_flagged = !ticket.is_flagged;
        await ticket.save();

        const flagText = ticket.is_flagged ? 'FLAGGED' : 'UNFLAGGED';
        await writeAuditLog(ticket.id, 'TICKET_FLAGGED', `Ticket has been ${flagText}`, req.user.id);

        res.json({ success: true, is_flagged: ticket.is_flagged });
    } catch (err) {
        console.error('[TICKET ERROR] Toggle flag failed:', err);
        res.status(500).json({ error: 'Failed to toggle flag.' });
    }
};

const getAuditLogs = async (req, res) => {
    try {
        const Ticket = dbState.models.Ticket;
        const ticket = await Ticket.findByPk(req.params.id);
        if (!ticket) return res.status(404).json({ error: 'Ticket not found.' });

        // Customer constraint
        if (req.user.Role && req.user.Role.name === 'Customer' && ticket.reporterId !== req.user.id) {
            return res.status(403).json({ error: 'Unauthorized to view audit trail.' });
        }

        const AuditLog = dbState.models.AuditLog;
        const User = dbState.models.User;

        const logs = await AuditLog.findAll({
            where: { ticketId: req.params.id },
            include: [{ model: User, as: 'Performer', attributes: ['name', 'email'] }],
            order: [['createdAt', 'ASC']]
        });
        res.json(logs);
    } catch (err) {
        console.error('[TICKET ERROR] Fetch audit logs failed:', err);
        res.status(500).json({ error: 'Failed to retrieve audit trail.' });
    }
};

// --- NOTIFICATIONS WORKFLOW ---
const getNotifications = async (req, res) => {
    try {
        const Notification = dbState.models.Notification;
        const list = await Notification.findAll({
            where: { userId: req.user.id },
            order: [['createdAt', 'DESC']]
        });
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch notifications.' });
    }
};

const readNotification = async (req, res) => {
    try {
        const Notification = dbState.models.Notification;
        const notif = await Notification.findOne({ where: { id: req.params.id, userId: req.user.id } });
        if (notif) {
            notif.is_read = true;
            await notif.save();
        }
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update notification.' });
    }
};

function buildReportWhereClause(query) {
    const { reporterId, categoryId, priority, startDate, endDate } = query;
    const whereClause = {};

    if (reporterId) whereClause.reporterId = reporterId;
    if (categoryId) whereClause.categoryId = categoryId;
    if (priority) {
        const p = parseInt(priority, 10);
        if (p >= 1 && p <= 5) whereClause.priority = p;
    }
    if (startDate && endDate) {
        whereClause.createdAt = {
            [Op.between]: [new Date(startDate), new Date(endDate + 'T23:59:59.999Z')]
        };
    } else if (startDate) {
        whereClause.createdAt = { [Op.gte]: new Date(startDate) };
    } else if (endDate) {
        whereClause.createdAt = { [Op.lte]: new Date(endDate + 'T23:59:59.999Z') };
    }

    return whereClause;
}

function getReportIncludes() {
    const User = dbState.models.User;
    const Department = dbState.models.Department;
    const IssueCategory = dbState.models.IssueCategory;
    return [
        { model: User, as: 'Reporter', attributes: ['id', 'name', 'email'] },
        { model: Department, as: 'AssignedDepartment', attributes: ['name'] },
        { model: User, as: 'AssignedAgent', attributes: ['name'] },
        { model: IssueCategory, as: 'Category', attributes: ['id', 'name'] }
    ];
}

const getReportFilters = async (req, res) => {
    try {
        const User = dbState.models.User;
        const Role = dbState.models.Role;
        const IssueCategory = dbState.models.IssueCategory;

        const customerRole = await Role.findOne({ where: { name: 'Customer' } });
        let customers = [];
        if (customerRole) {
            customers = await User.findAll({
                where: { roleId: customerRole.id },
                attributes: ['id', 'name', 'email'],
                order: [['name', 'ASC']]
            });
        }

        const categories = await IssueCategory.findAll({
            attributes: ['id', 'name'],
            order: [['name', 'ASC']]
        });

        res.json({ success: true, customers, categories });
    } catch (err) {
        console.error('[REPORT ERROR] Fetch filters failed:', err);
        res.status(500).json({ error: 'Failed to load report filters.' });
    }
};

const getTicketReports = async (req, res) => {
    const { page, limit, sortBy, sortOrder } = req.query;

    try {
        const Ticket = dbState.models.Ticket;
        const whereClause = buildReportWhereClause(req.query);

        const pageNum = parseInt(page, 10) || 1;
        const limitNum = Math.min(parseInt(limit, 10) || 25, 100);
        const offset = (pageNum - 1) * limitNum;

        const allowedSortFields = ['id', 'subject', 'priority', 'status', 'createdAt'];
        const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
        const sortDir = (sortOrder || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

        const { count, rows } = await Ticket.findAndCountAll({
            where: whereClause,
            include: getReportIncludes(),
            limit: limitNum,
            offset,
            order: [[sortField, sortDir]],
            distinct: true
        });

        res.json({
            success: true,
            tickets: rows,
            totalCount: count,
            totalPages: Math.ceil(count / limitNum),
            currentPage: pageNum,
            limit: limitNum
        });
    } catch (err) {
        console.error('[REPORT ERROR] Fetch report failed:', err);
        res.status(500).json({ error: 'Failed to generate ticket report.' });
    }
};

function csvEscape(value) {
    if (value == null) return '';
    const str = String(value);
    if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
}

function formatReportDate(date) {
    if (!date) return '';
    return new Date(date).toISOString().replace('T', ' ').slice(0, 19);
}

const exportTicketReports = async (req, res) => {
    try {
        const Ticket = dbState.models.Ticket;
        const whereClause = buildReportWhereClause(req.query);

        const tickets = await Ticket.findAll({
            where: whereClause,
            include: getReportIncludes(),
            order: [['createdAt', 'DESC']],
            limit: 10000
        });

        const headers = [
            'Ticket ID', 'Subject', 'Customer Name', 'Customer Email',
            'Category', 'Urgency Level', 'Status', 'Department',
            'Assigned Agent', 'Created At', 'Updated At'
        ];

        const rows = tickets.map(t => [
            t.id,
            t.subject,
            t.Reporter ? t.Reporter.name : '',
            t.Reporter ? t.Reporter.email : '',
            t.Category ? t.Category.name : '',
            t.priority,
            t.status,
            t.AssignedDepartment ? t.AssignedDepartment.name : '',
            t.AssignedAgent ? t.AssignedAgent.name : '',
            formatReportDate(t.createdAt),
            formatReportDate(t.updatedAt)
        ]);

        const csvLines = [
            headers.map(csvEscape).join(','),
            ...rows.map(row => row.map(csvEscape).join(','))
        ];

        const stamp = new Date().toISOString().slice(0, 10);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="ticket-report-${stamp}.csv"`);
        res.send('\uFEFF' + csvLines.join('\r\n'));
    } catch (err) {
        console.error('[REPORT ERROR] CSV export failed:', err);
        res.status(500).json({ error: 'Failed to export ticket report.' });
    }
};

module.exports = {
    createTicket,
    getTickets,
    getDashboardMetrics,
    getTicketById,
    replyTicket,
    delegateTicket,
    updateStatus,
    toggleFlag,
    getAuditLogs,
    getNotifications,
    readNotification,
    getReportFilters,
    getTicketReports,
    exportTicketReports
};
