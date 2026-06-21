let reportPage = 1;
let reportLimit = 25;
let reportTotalPages = 1;
let reportCustomers = [];

const STATUS_LABELS = {
    open: 'OPEN',
    in_progress: 'IN PROGRESS',
    resolved: 'RESOLVED',
    closed: 'CLOSED'
};

function getFilterParams() {
    const params = new URLSearchParams();
    const customer = document.getElementById('filter-customer').value;
    const startDate = document.getElementById('filter-start-date').value;
    const endDate = document.getElementById('filter-end-date').value;
    const category = document.getElementById('filter-category').value;
    const priority = document.getElementById('filter-priority').value;

    if (customer) params.set('reporterId', customer);
    if (startDate) params.set('startDate', startDate);
    if (endDate) params.set('endDate', endDate);
    if (category) params.set('categoryId', category);
    if (priority) params.set('priority', priority);

    return params;
}

function getSelectedCustomerId() {
    return document.getElementById('filter-customer').value;
}

function setSelectedCustomer(id, label) {
    document.getElementById('filter-customer').value = id || '';
    const searchInput = document.getElementById('filter-customer-search');
    searchInput.value = label || '';
    document.getElementById('filter-customer-clear').classList.toggle('hidden', !id);
    closeCustomerDropdown();
}

function closeCustomerDropdown() {
    document.getElementById('filter-customer-list').classList.add('hidden');
}

function openCustomerDropdown() {
    document.getElementById('filter-customer-list').classList.remove('hidden');
}

function renderCustomerOptions(query = '') {
    const list = document.getElementById('filter-customer-list');
    const q = query.trim().toLowerCase();

    const filtered = reportCustomers.filter(c => {
        if (!q) return true;
        return c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
    });

    let html = `<li class="search-select-option" role="option" data-id="" data-label="">All Customers</li>`;
    if (!filtered.length) {
        html += '<li class="search-select-empty">No customer found</li>';
    } else {
        html += filtered.map(c => {
            const label = `${c.name} (${c.email})`;
            const active = getSelectedCustomerId() === c.id ? ' is-active' : '';
            return `<li class="search-select-option${active}" role="option" data-id="${c.id}" data-label="${label.replace(/"/g, '&quot;')}">${label}</li>`;
        }).join('');
    }

    list.innerHTML = html;
    list.querySelectorAll('.search-select-option').forEach(el => {
        el.addEventListener('mousedown', (e) => {
            e.preventDefault();
            setSelectedCustomer(el.dataset.id, el.dataset.label);
            renderCustomerOptions('');
        });
    });
}

function initCustomerSearchSelect() {
    const searchInput = document.getElementById('filter-customer-search');
    const clearBtn = document.getElementById('filter-customer-clear');
    const wrapper = document.getElementById('customer-search-select');

    searchInput.addEventListener('focus', () => {
        renderCustomerOptions(searchInput.value);
        openCustomerDropdown();
    });

    searchInput.addEventListener('input', () => {
        if (getSelectedCustomerId()) {
            document.getElementById('filter-customer').value = '';
            clearBtn.classList.add('hidden');
        }
        renderCustomerOptions(searchInput.value);
        openCustomerDropdown();
    });

    clearBtn.addEventListener('click', () => {
        setSelectedCustomer('', '');
        searchInput.focus();
        renderCustomerOptions('');
        openCustomerDropdown();
    });

    document.addEventListener('click', (e) => {
        if (!wrapper.contains(e.target)) closeCustomerDropdown();
    });
}

async function loadFilterOptions() {
    const res = await fetch('/api/tickets/reports/filters');
    if (!res.ok) throw new Error('Failed to load filters');
    const data = await res.json();

    reportCustomers = data.customers || [];
    renderCustomerOptions('');
    initCustomerSearchSelect();

    const categorySelect = document.getElementById('filter-category');
    categorySelect.innerHTML = '<option value="">All Categories</option>';
    (data.categories || []).forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = cat.name;
        categorySelect.appendChild(opt);
    });
}

function formatDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric'
    });
}

function renderReportTable(tickets) {
    const tbody = document.getElementById('report-table-body');
    if (!tickets.length) {
        tbody.innerHTML = '<tr><td colspan="8" class="py-8 text-center text-slate-400 font-mono">No tickets match the selected filters.</td></tr>';
        return;
    }

    tbody.innerHTML = tickets.map(t => {
        const customer = t.Reporter ? `${t.Reporter.name}` : '—';
        const category = t.Category ? t.Category.name : '—';
        const dept = t.AssignedDepartment ? t.AssignedDepartment.name : '—';
        const status = STATUS_LABELS[t.status] || t.status;
        return `
            <tr class="border-b border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                <td class="py-3 px-4 font-mono text-orange-600 dark:text-orange-400">
                    <a href="/tickets/${t.id}" class="hover:underline">${t.id}</a>
                </td>
                <td class="py-3 px-4 max-w-[200px] truncate" title="${t.subject}">${t.subject}</td>
                <td class="py-3 px-4">${customer}</td>
                <td class="py-3 px-4">${category}</td>
                <td class="py-3 px-4 font-bold text-red-500">${t.priority}</td>
                <td class="py-3 px-4"><span class="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 dark:bg-slate-800">${status}</span></td>
                <td class="py-3 px-4">${dept}</td>
                <td class="py-3 px-4 text-slate-400 font-mono">${formatDate(t.createdAt)}</td>
            </tr>
        `;
    }).join('');
}

function updatePagination(data) {
    reportTotalPages = data.totalPages || 1;
    reportPage = data.currentPage || 1;

    document.getElementById('report-summary').textContent =
        `${data.totalCount || 0} ticket(s) found`;

    document.getElementById('report-page-info').textContent =
        `Page ${reportPage} of ${reportTotalPages}`;

    document.getElementById('report-prev').disabled = reportPage <= 1;
    document.getElementById('report-next').disabled = reportPage >= reportTotalPages;
}

async function loadReports() {
    const tbody = document.getElementById('report-table-body');
    tbody.innerHTML = '<tr><td colspan="8" class="py-8 text-center text-slate-400 font-mono">Loading...</td></tr>';

    const params = getFilterParams();
    params.set('page', reportPage);
    params.set('limit', reportLimit);

    const res = await fetch(`/api/tickets/reports?${params.toString()}`);
    if (!res.ok) {
        tbody.innerHTML = '<tr><td colspan="8" class="py-8 text-center text-red-500 font-mono">Failed to load report.</td></tr>';
        return;
    }

    const data = await res.json();
    renderReportTable(data.tickets || []);
    updatePagination(data);
}

function applyFilters() {
    reportPage = 1;
    loadReports();
}

function resetFilters() {
    setSelectedCustomer('', '');
    document.getElementById('filter-start-date').value = '';
    document.getElementById('filter-end-date').value = '';
    document.getElementById('filter-category').value = '';
    document.getElementById('filter-priority').value = '';
    reportPage = 1;
    loadReports();
}

function changeReportPage(delta) {
    const next = reportPage + delta;
    if (next < 1 || next > reportTotalPages) return;
    reportPage = next;
    loadReports();
}

function changeReportLimit(val) {
    reportLimit = parseInt(val, 10) || 25;
    reportPage = 1;
    loadReports();
}

async function exportReportCsv() {
    const btn = document.getElementById('btn-export-csv');
    btn.disabled = true;
    btn.textContent = 'Exporting...';

    try {
        const params = getFilterParams();
        const res = await fetch(`/api/tickets/reports/export?${params.toString()}`);
        if (!res.ok) {
            alert('Export failed. Please try again.');
            return;
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const stamp = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `ticket-report-${stamp}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    } catch (err) {
        alert('Export failed. Please try again.');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Export CSV';
    }
}

async function boot() {
    try {
        const user = await MiminShell.fetchMe();
        if (!user.permissions.includes('view_ticket_reports')) {
            window.location.href = '/tickets';
            return;
        }
        await MiminShell.loadCompanyName();
        await loadFilterOptions();
        await loadReports();
    } catch (err) {
        // fetchMe redirects on fail
    }
}

boot();
