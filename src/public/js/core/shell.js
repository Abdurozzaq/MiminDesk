window.MiminShell = {
    toggleSidebar(open) {
        const sidebar = document.getElementById('sidebar');
        const backdrop = document.getElementById('sidebar-backdrop');
        if (!sidebar || !backdrop) return;
        if (open) {
            sidebar.classList.add('sidebar-open');
            backdrop.classList.remove('hidden');
        } else {
            sidebar.classList.remove('sidebar-open');
            backdrop.classList.add('hidden');
        }
    },

    applyUser(user) {
        const nameEl = document.getElementById('sidebar-user-name');
        const deptEl = document.getElementById('sidebar-user-dept');
        if (nameEl) nameEl.innerText = user.name;
        if (deptEl) deptEl.innerText = user.department || 'EXTERNAL CLIENT';

        const adminLink = document.getElementById('admin-sidebar-link');
        if (adminLink && user.permissions && user.permissions.includes('manage_company')) {
            adminLink.classList.remove('hidden');
        }

        const reportsLink = document.getElementById('reports-sidebar-link');
        if (reportsLink && user.permissions && user.permissions.includes('view_ticket_reports')) {
            reportsLink.classList.remove('hidden');
        }
    },

    async loadCompanyName() {
        try {
            const res = await fetch('/api/wizard/config');
            const config = await res.json();
            const name = config.companyName || 'MiminDesk';
            const sidebarEl = document.getElementById('sidebar-company-name');
            const topbarEl = document.getElementById('topbar-company-name');
            if (sidebarEl) sidebarEl.innerText = name;
            if (topbarEl) topbarEl.innerText = name;
            const brandEls = document.querySelectorAll('[data-brand-name]');
            brandEls.forEach(el => { el.innerText = name; });
            return config;
        } catch (err) {
            return null;
        }
    },

    async fetchMe(options = {}) {
        const { redirectOnFail = true } = options;
        try {
            const res = await fetch('/api/auth/me');
            if (!res.ok) throw new Error('Unauthorized');
            const user = await res.json();
            window.currentUser = user;
            this.applyUser(user);
            return user;
        } catch (err) {
            if (redirectOnFail) window.location.href = '/login';
            throw err;
        }
    },

    async logout() {
        await fetch('/api/auth/logout', { method: 'POST' });
        window.location.href = '/login';
    }
};

function toggleSidebar(open) {
    MiminShell.toggleSidebar(open);
}

async function logout() {
    await MiminShell.logout();
}
