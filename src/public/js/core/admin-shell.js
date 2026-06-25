window.MiminAdmin = {
    tabs: [
        { id: 'users', label: 'Users', href: '/admin/users' },
        { id: 'rbac', label: 'RBAC Config', href: '/admin/rbac' },
        { id: 'departments', label: 'Departments', href: '/admin/departments' },
        { id: 'canned', label: 'Canned Reply', href: '/admin/canned' },
        { id: 'config', label: 'System Config', href: '/admin/config' },
        { id: 'update', label: 'App Update', href: '/admin/update' },
        { id: 'backup', label: 'Backup', href: '/admin/backup' },
        { id: 'logs', label: 'Logs', href: '/admin/logs' }
    ],

    async boot() {
        const user = await MiminShell.fetchMe();
        if (!user.permissions.includes('manage_company')) {
            window.location.href = '/tickets';
            return null;
        }
        await MiminShell.loadCompanyName();
        return user;
    }
};
