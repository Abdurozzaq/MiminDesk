const { Sequelize, DataTypes, Op } = require('sequelize');
const fs = require('fs');
const path = require('path');

const dbState = {
    sequelize: null,
    isConnected: false,
    isInitialized: false,
    models: {},
    reconnect: async function (config) {
        console.log('[DATABASE] Attempting database connection for new helpdesk system...');
        
        // Close old connection if open
        if (this.sequelize) {
            try {
                await this.sequelize.close();
            } catch (err) {
                console.error('[DATABASE] Error closing previous connection:', err.message);
            }
        }

        // Create new instance
        this.sequelize = new Sequelize(config.database, config.username, config.password, {
            host: config.host,
            port: config.port,
            dialect: 'postgres',
            logging: false,
            pool: {
                max: 10,
                min: 0,
                acquire: 30000,
                idle: 10000
            }
        });

        try {
            await this.sequelize.authenticate();
            this.isConnected = true;
            console.log('[DATABASE] New Database connection established successfully.');

            // Define Models
            defineModels(this.sequelize, this.models);

            // Sync Database (using alter: true or force: true for dynamic wizard sync)
            await this.sequelize.sync({ alter: true });
            console.log('[DATABASE] New Database models synchronized.');

            // Check if wizard completed
            const SystemConfig = this.models.SystemConfig;
            const initFlag = await SystemConfig.findOne({ where: { key: 'is_initialized' } });
            this.isInitialized = initFlag && initFlag.value === 'true';
            console.log(`[DATABASE] System Initialization Status: ${this.isInitialized}`);

            if (this.isInitialized) {
                await syncReportPermissions(this.models);
            }
            
            return true;
        } catch (error) {
            console.error('[DATABASE] Database initialization failed:', error.message);
            this.isConnected = false;
            this.isInitialized = false;
            return false;
        }
    }
};

async function syncReportPermissions(models) {
    const Role = models.Role;
    const rolesToPatch = ['Super Admin', 'Head of Dept'];
    for (const name of rolesToPatch) {
        const role = await Role.findOne({ where: { name } });
        if (!role) continue;
        const perms = Array.isArray(role.permissions) ? [...role.permissions] : [];
        if (!perms.includes('view_ticket_reports')) {
            perms.push('view_ticket_reports');
            role.permissions = perms;
            await role.save();
            console.log(`[RBAC] Added view_ticket_reports to role: ${name}`);
        }
    }
}

function defineModels(sequelize, models) {
    // 1. SystemConfig
    models.SystemConfig = sequelize.define('SystemConfig', {
        key: {
            type: DataTypes.STRING,
            primaryKey: true
        },
        value: {
            type: DataTypes.TEXT,
            allowNull: false
        }
    });

    // 2. Department
    models.Department = sequelize.define('Department', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true
        }
    }, {
        paranoid: true
    });

    // 3. Role
    models.Role = sequelize.define('Role', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true
        },
        permissions: {
            type: DataTypes.JSON, // Array of permissions, e.g. ["view_tickets", "reply_tickets", etc]
            allowNull: false,
            defaultValue: []
        }
    });

    // 4. User
    models.User = sequelize.define('User', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false
        },
        email: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true,
            validate: { isEmail: true }
        },
        password: {
            type: DataTypes.STRING,
            allowNull: false
        },
        avatar_path: {
            type: DataTypes.STRING,
            allowNull: true
        }
    }, {
        paranoid: true
    });

    // 5. IssueCategory
    models.IssueCategory = sequelize.define('IssueCategory', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        name: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true
        }
    });

    // 6. Ticket
    models.Ticket = sequelize.define('Ticket', {
        id: {
            type: DataTypes.STRING,
            primaryKey: true
        },
        subject: {
            type: DataTypes.STRING,
            allowNull: false
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: false
        },
        priority: {
            type: DataTypes.INTEGER, // 1 to 5
            allowNull: false,
            defaultValue: 3,
            validate: { min: 1, max: 5 }
        },
        status: {
            type: DataTypes.ENUM('open', 'in_progress', 'resolved', 'closed'),
            defaultValue: 'open',
            allowNull: false
        },
        is_flagged: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            allowNull: false
        }
    });

    // 7. Message
    models.Message = sequelize.define('Message', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        message_text: {
            type: DataTypes.TEXT,
            allowNull: false
        },
        parent_message_id: {
            type: DataTypes.UUID,
            allowNull: true
        },
        attachment_path: {
            type: DataTypes.STRING,
            allowNull: true
        },
        attachment_name: {
            type: DataTypes.STRING,
            allowNull: true
        },
        quoted_text: {
            type: DataTypes.TEXT,
            allowNull: true
        }
    });

    // 8. CannedResponse
    models.CannedResponse = sequelize.define('CannedResponse', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        title: {
            type: DataTypes.STRING,
            allowNull: false,
            unique: true
        },
        content: {
            type: DataTypes.TEXT, // HTML format canned response template
            allowNull: false
        }
    });

    // 9. AuditLog
    models.AuditLog = sequelize.define('AuditLog', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        action: {
            type: DataTypes.STRING, // e.g. "TICKET_CREATED", "STATUS_CHANGED", "DELEGATED"
            allowNull: false
        },
        details: {
            type: DataTypes.TEXT,
            allowNull: true
        }
    });

    // 10. Notification
    models.Notification = sequelize.define('Notification', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        title: {
            type: DataTypes.STRING,
            allowNull: false
        },
        message: {
            type: DataTypes.STRING,
            allowNull: false
        },
        is_read: {
            type: DataTypes.BOOLEAN,
            defaultValue: false,
            allowNull: false
        }
    });

    // 11. TicketAttachment
    models.TicketAttachment = sequelize.define('TicketAttachment', {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true
        },
        file_path: {
            type: DataTypes.STRING,
            allowNull: false
        },
        file_name: {
            type: DataTypes.STRING,
            allowNull: false
        },
        file_size: {
            type: DataTypes.INTEGER,
            allowNull: true
        }
    });

    // --- ASSOCIATIONS ---
    // Role Associations
    models.Role.hasMany(models.User, { foreignKey: 'roleId' });
    models.User.belongsTo(models.Role, { foreignKey: 'roleId', as: 'Role' });

    // Department Associations
    models.Department.hasMany(models.User, { foreignKey: 'departmentId' });
    models.User.belongsTo(models.Department, { foreignKey: 'departmentId', as: 'Department' });

    // User/Reporter Associations on Ticket
    models.User.hasMany(models.Ticket, { foreignKey: 'reporterId', as: 'ReportedTickets' });
    models.Ticket.belongsTo(models.User, { foreignKey: 'reporterId', as: 'Reporter' });

    // Department assigned to Ticket
    models.Department.hasMany(models.Ticket, { foreignKey: 'assignedDepartmentId', as: 'DepartmentTickets' });
    models.Ticket.belongsTo(models.Department, { foreignKey: 'assignedDepartmentId', as: 'AssignedDepartment' });

    // Agent (User) assigned to Ticket
    models.User.hasMany(models.Ticket, { foreignKey: 'assignedUserId', as: 'AssignedTickets' });
    models.Ticket.belongsTo(models.User, { foreignKey: 'assignedUserId', as: 'AssignedAgent' });

    // Category (IssueCategory) assigned to Ticket
    models.IssueCategory.hasMany(models.Ticket, { foreignKey: 'categoryId', as: 'CategoryTickets' });
    models.Ticket.belongsTo(models.IssueCategory, { foreignKey: 'categoryId', as: 'Category' });

    // Messages on Ticket
    models.Ticket.hasMany(models.Message, { foreignKey: 'ticketId', as: 'Messages' });
    models.Message.belongsTo(models.Ticket, { foreignKey: 'ticketId' });

    // Message Sender
    models.User.hasMany(models.Message, { foreignKey: 'senderId', as: 'Messages' });
    models.Message.belongsTo(models.User, { foreignKey: 'senderId', as: 'Sender' });

    // Message nested replies (parent-child)
    models.Message.belongsTo(models.Message, { foreignKey: 'parent_message_id', as: 'ParentMessage' });
    models.Message.hasMany(models.Message, { foreignKey: 'parent_message_id', as: 'ChildReplies' });

    // Audit logs on Ticket
    models.Ticket.hasMany(models.AuditLog, { foreignKey: 'ticketId', as: 'AuditLogs' });
    models.AuditLog.belongsTo(models.Ticket, { foreignKey: 'ticketId' });

    // Audit log performer
    models.User.hasMany(models.AuditLog, { foreignKey: 'performedById' });
    models.AuditLog.belongsTo(models.User, { foreignKey: 'performedById', as: 'Performer' });

    // Notifications assigned to User
    models.User.hasMany(models.Notification, { foreignKey: 'userId', as: 'Notifications' });
    models.Notification.belongsTo(models.User, { foreignKey: 'userId' });

    // Ticket Attachments
    models.Ticket.hasMany(models.TicketAttachment, { foreignKey: 'ticketId', as: 'Attachments' });
    models.TicketAttachment.belongsTo(models.Ticket, { foreignKey: 'ticketId' });
}

// Automatically load default environment variables if present
const dotenv = require('dotenv');
dotenv.config();

const envConfig = {
    database: process.env.DB_NAME,
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT || 5432
};

// Try auto-connect if configs exist
if (envConfig.database && envConfig.username) {
    dbState.reconnect(envConfig).catch(err => {
        console.log('[DATABASE] Auto-connection skipped or failed on startup.');
    });
}

module.exports = { dbState, Op };
