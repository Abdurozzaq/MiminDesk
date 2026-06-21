// Pagination state
        let currentPage = 1;
        let limitEntries = 10;
        let sortByField = 'createdAt';
        let sortOrderDirection = 'DESC';

                        const PRIORITY_SELECTED = {
            1: { light: 'bg-red-50 text-red-400 border-red-200 shadow-sm', dark: 'bg-red-950/15 text-red-300 border-red-900/30 shadow-sm' },
            2: { light: 'bg-red-100 text-red-500 border-red-300 shadow-sm', dark: 'bg-red-950/25 text-red-400 border-red-800/40 shadow-sm' },
            3: { light: 'bg-red-200 text-red-600 border-red-400 shadow-sm', dark: 'bg-red-950/35 text-red-400 border-red-700/50 shadow-sm' },
            4: { light: 'bg-red-400 text-red-800 border-red-500 shadow-md', dark: 'bg-red-950/50 text-red-300 border-red-600/60 shadow-md' },
            5: { light: 'bg-red-600 text-white border-red-700 shadow-md', dark: 'bg-red-900/80 text-red-100 border-red-500 shadow-md' }
        };
        const PRIORITY_UNSELECTED = {
            light: 'bg-white text-slate-500 border-slate-200 shadow-sm',
            dark: 'bg-slate-900 text-slate-400 border-slate-800'
        };

        function selectPriority(val) {
            const isDark = document.documentElement.classList.contains('dark');
            const base = 'rounded-lg p-2 text-center text-xs flex flex-col items-center justify-center cursor-pointer select-none border theme-transition';
            [1, 2, 3, 4, 5].forEach(p => {
                const label = document.getElementById(`label-p${p}`);
                if (!label) return;
                if (p === val) {
                    const style = isDark ? PRIORITY_SELECTED[p].dark : PRIORITY_SELECTED[p].light;
                    label.className = `${base} ${style}${p === 5 ? ' font-bold' : ''}`;
                } else {
                    const style = isDark ? PRIORITY_UNSELECTED.dark : PRIORITY_UNSELECTED.light;
                    label.className = `${base} ${style}`;
                }
            });
        }

        selectPriority(3);

        function toggleNotifications() {
            const drawer = document.getElementById('notif-drawer');
            drawer.classList.toggle('hidden');
            if (!drawer.classList.contains('hidden')) {
                loadNotifications();
            }
        }

        function switchTab(tab) {
            // Close mobile sidebar if open
            toggleSidebar(false);

            const dbTab = document.getElementById('tab-dashboard-view');
            const createTab = document.getElementById('tab-create-view');
            const navDb = document.getElementById('nav-dashboard');
            const navCreate = document.getElementById('nav-create');

            if (tab === 'dashboard') {
                dbTab.classList.remove('hidden');
                createTab.classList.add('hidden');
                
                navDb.className = "w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg text-xs font-semibold bg-orange-50 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400 border border-transparent";
                navCreate.className = "w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-655 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent";
                
                loadDashboardMetrics();
                loadTickets();
            } else {
                dbTab.classList.add('hidden');
                createTab.classList.remove('hidden');

                navDb.className = "w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg text-xs font-semibold text-slate-655 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-transparent";
                navCreate.className = "w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg text-xs font-semibold bg-orange-50 dark:bg-orange-950/20 text-orange-600 dark:text-orange-400 border border-transparent";
            }
        }

                        async function loadDepartments() {
            try {
                const res = await fetch('/api/auth/departments');
                const depts = await res.json();
                const filter = document.getElementById('dept-filter');
                filter.innerHTML = '<option value="">ALL DEPTS</option>';
                depts.forEach(d => {
                    const opt = document.createElement('option');
                    opt.value = d.id;
                    opt.innerText = d.name;
                    filter.appendChild(opt);
                });
            } catch (err) {}
        }

        async function loadProducts() {
            try {
                const res = await fetch('/api/products');
                const products = await res.json();
                const select = document.getElementById('productId');
                select.innerHTML = '<option value="" disabled selected>Select Category</option>';
                products.forEach(p => {
                    const opt = document.createElement('option');
                    opt.value = p.id;
                    opt.innerText = p.name;
                    select.appendChild(opt);
                });
            } catch (err) {}
        }

        async function loadDashboardMetrics() {
            try {
                const res = await fetch('/api/tickets/dashboard/metrics');
                const metrics = await res.json();
                if (metrics.success) {
                    document.getElementById('metric-total').innerText = metrics.total;
                    document.getElementById('metric-open').innerText = metrics.open;
                    document.getElementById('metric-progress').innerText = metrics.inProgress;
                    document.getElementById('metric-resolved').innerText = metrics.resolved;
                }
            } catch (err) {}
        }

        function resetPageAndLoad() {
            currentPage = 1;
            loadTickets();
        }

        function changeLimit(limit) {
            limitEntries = parseInt(limit) || 10;
            resetPageAndLoad();
        }

        function changeSort(field) {
            if (sortByField === field) {
                sortOrderDirection = sortOrderDirection === 'ASC' ? 'DESC' : 'ASC';
            } else {
                sortByField = field;
                sortOrderDirection = 'DESC';
            }
            loadTickets();
        }

        function changePage(page) {
            currentPage = parseInt(page) || 1;
            loadTickets();
        }

        async function loadTickets() {
            const tableBody = document.getElementById('datatable-body');
            const mobileBody = document.getElementById('datatable-mobile-body');
            
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center py-12 text-slate-400 animate-pulse">Retrieving workspace records...</td></tr>';
            mobileBody.innerHTML = '<p class="text-center text-slate-400 py-6 animate-pulse">Retrieving workspace records...</p>';

            const search = document.getElementById('search-filter').value;
            const status = document.getElementById('status-filter').value;
            const departmentId = document.getElementById('dept-filter').value;
            const isFlagged = document.getElementById('flagged-filter') ? document.getElementById('flagged-filter').checked : false;

            const query = `?status=${status}&search=${search}&departmentId=${departmentId}&isFlagged=${isFlagged}&page=${currentPage}&limit=${limitEntries}&sortBy=${sortByField}&sortOrder=${sortOrderDirection}`;

            try {
                const res = await fetch(`/api/tickets${query}`);
                const data = await res.json();

                if (!data.success || data.tickets.length === 0) {
                    const emptyHtml = `
                        <tr>
                            <td colspan="6" class="text-center py-12 border-dashed border-slate-200 dark:border-slate-800">
                                <p class="text-slate-400 font-semibold">No records found</p>
                            </td>
                        </tr>
                    `;
                    tableBody.innerHTML = emptyHtml;
                    mobileBody.innerHTML = '<p class="text-center text-slate-500 py-8 italic">No ticket matches these filters.</p>';
                    document.getElementById('datatable-info').innerText = 'Showing 0 to 0 of 0 entries';
                    document.getElementById('datatable-pagination').innerHTML = '';
                    return;
                }

                // Render Table Body
                tableBody.innerHTML = '';
                mobileBody.innerHTML = '';

                const isDark = document.documentElement.classList.contains('dark');
                data.tickets.forEach(t => {
                    let statusColor = isDark 
                        ? 'text-orange-400 border-orange-950/40 bg-orange-950/20' 
                        : 'text-orange-700 border-orange-200/40 bg-orange-50/50';
                    if (t.status === 'in_progress') statusColor = isDark 
                        ? 'text-blue-400 border-blue-950/40 bg-blue-950/20' 
                        : 'text-blue-700 border-blue-200/40 bg-blue-50/50';
                    if (t.status === 'resolved') statusColor = isDark 
                        ? 'text-emerald-400 border-emerald-950/40 bg-emerald-950/20' 
                        : 'text-emerald-700 border-emerald-200/40 bg-emerald-50/50';
                    if (t.status === 'closed') statusColor = isDark 
                        ? 'text-slate-400 border-slate-800 bg-slate-800' 
                        : 'text-slate-500 border-slate-200 bg-slate-100';

                    const flagBadge = t.is_flagged ? '<span class="text-red-500 font-bold ml-1 font-mono text-[9px] border border-red-500/20 px-1 rounded">⚠️ FLAGGED</span>' : '';
                    const formattedDate = new Date(t.createdAt).toLocaleString('id-ID', { hour12: false }).split(' ')[0];

                    // Row (Desktop)
                    const tr = document.createElement('tr');
                    tr.className = 'hover:bg-slate-50/50 dark:hover:bg-slate-800/30 cursor-pointer transition-colors';
                    tr.onclick = () => window.location.href = `/tickets/${t.id}`;
                    tr.innerHTML = `
                        <td class="py-3 px-4 font-mono font-semibold text-orange-600 dark:text-orange-500">${t.id}</td>
                        <td class="py-3 px-4 font-semibold text-slate-850 dark:text-slate-150 max-w-[200px] truncate">${t.subject} ${flagBadge}</td>
                        <td class="py-3 px-4"><span class="px-2 py-0.5 border rounded-full uppercase font-semibold text-[8px] tracking-wide ${statusColor}">${t.status}</span></td>
                        <td class="py-3 px-4 font-semibold">${t.Category ? t.Category.name : 'Unassigned'}</td>
                        <td class="py-3 px-4 font-bold text-red-500">${t.priority}</td>
                        <td class="py-3 px-4 text-slate-400 font-mono">${formattedDate}</td>
                    `;
                    tableBody.appendChild(tr);

                    // Card (Mobile)
                    const mCard = document.createElement('div');
                    mCard.className = 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm flex flex-col space-y-2 cursor-pointer';
                    mCard.onclick = () => window.location.href = `/tickets/${t.id}`;
                    mCard.innerHTML = `
                        <div class="flex justify-between items-start">
                            <span class="font-mono text-xs font-bold text-orange-600 dark:text-orange-500">${t.id} ${flagBadge}</span>
                            <span class="px-2 py-0.5 border rounded-full uppercase text-[8px] font-semibold tracking-wide ${statusColor}">${t.status}</span>
                        </div>
                        <h4 class="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">${t.subject}</h4>
                        <div class="flex justify-between text-[10px] text-slate-400 border-t border-slate-100 dark:border-slate-800/60 pt-2 font-mono">
                            <span>Category: ${t.Category ? t.Category.name : 'Unassigned'}</span>
                            <span class="font-bold text-red-500">Urgency: ${t.priority}</span>
                        </div>
                    `;
                    mobileBody.appendChild(mCard);
                });

                // Update datatable info stats
                const startRange = (data.currentPage - 1) * data.limit + 1;
                const endRange = Math.min(data.currentPage * data.limit, data.totalCount);
                document.getElementById('datatable-info').innerText = `Showing ${startRange} to ${endRange} of ${data.totalCount} entries`;

                // Render Pagination controls
                const pagination = document.getElementById('datatable-pagination');
                pagination.innerHTML = '';

                // Prev Button
                const prevBtn = document.createElement('button');
                prevBtn.disabled = data.currentPage === 1;
                prevBtn.className = `px-2 py-1 rounded border text-[10px] font-semibold transition-all ${data.currentPage === 1 ? 'opacity-40 cursor-not-allowed border-slate-200 text-slate-400' : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-850'}`;
                prevBtn.innerText = 'Prev';
                prevBtn.onclick = () => changePage(data.currentPage - 1);
                pagination.appendChild(prevBtn);

                // Page Number Buttons
                for (let i = 1; i <= data.totalPages; i++) {
                    const btn = document.createElement('button');
                    btn.className = `px-2.5 py-1 rounded text-[10px] font-mono font-bold transition-all border ${i === data.currentPage ? 'bg-orange-600 border-transparent text-white' : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-850'}`;
                    btn.innerText = i;
                    btn.onclick = () => changePage(i);
                    pagination.appendChild(btn);
                }

                // Next Button
                const nextBtn = document.createElement('button');
                nextBtn.disabled = data.currentPage === data.totalPages;
                nextBtn.className = `px-2 py-1 rounded border text-[10px] font-semibold transition-all ${data.currentPage === data.totalPages ? 'opacity-40 cursor-not-allowed border-slate-200 text-slate-400' : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-850'}`;
                nextBtn.innerText = 'Next';
                nextBtn.onclick = () => changePage(data.currentPage + 1);
                pagination.appendChild(nextBtn);

            } catch (err) {
                console.error(err);
                tableBody.innerHTML = '<tr><td colspan="6" class="text-center py-12 text-red-500 font-bold">ERROR RETRIEVING DATATABLE RECORDS</td></tr>';
            }
        }

        async function fetchNotificationCount() {
            try {
                const res = await fetch('/api/tickets/notifications/active');
                const list = await res.json();
                const unread = list.filter(n => !n.is_read).length;
                const countBadge = document.getElementById('notif-count');
                if (unread > 0) {
                    countBadge.innerText = unread;
                    countBadge.classList.remove('hidden');
                } else {
                    countBadge.classList.add('hidden');
                }
            } catch (err) {}
        }

        async function loadNotifications() {
            const listContainer = document.getElementById('notif-list');
            listContainer.innerHTML = '<p class="text-slate-500 italic text-[10px] text-center py-4">Loading notifications...</p>';
            try {
                const res = await fetch('/api/tickets/notifications/active');
                const list = await res.json();

                if (list.length === 0) {
                    listContainer.innerHTML = '<p class="text-slate-500 italic text-[10px] text-center py-4">No notifications logged.</p>';
                    return;
                }

                listContainer.innerHTML = '';
                list.forEach(n => {
                    const el = document.createElement('div');
                    const readClass = n.is_read ? 'opacity-50' : 'font-bold border-l-2 border-orange-500 pl-1.5';
                    el.className = `p-1.5 border-b border-slate-100 dark:border-slate-800/60 flex items-start justify-between ${readClass}`;
                    el.innerHTML = `
                        <div class="flex-grow pr-3">
                            <span class="block text-[10px] text-slate-800 dark:text-slate-200">${n.title}</span>
                            <span class="block text-[9px] text-slate-400 mt-0.5">${n.message}</span>
                        </div>
                        ${!n.is_read ? `<button onclick="markRead('${n.id}', event)" class="text-[9px] text-orange-655 hover:underline">Read</button>` : ''}
                    `;
                    listContainer.appendChild(el);
                });
            } catch (err) {}
        }

        async function markRead(id, e) {
            e.stopPropagation();
            try {
                await fetch(`/api/tickets/notifications/${id}/read`, { method: 'PATCH' });
                await loadNotifications();
                await fetchNotificationCount();
            } catch (err) {}
        }

        const ALLOWED_EXTENSIONS = ['.jpg','.jpeg','.png','.gif','.webp','.pdf','.doc','.docx','.xls','.xlsx','.ppt','.pptx'];
        const MAX_ATTACHMENTS = 10;
        let maxFileSizeMB = 5;
        let selectedAttachmentFiles = [];

        function fileKey(file) {
            return `${file.name}|${file.size}|${file.lastModified}`;
        }

        function syncAttachmentInput() {
            const input = document.getElementById('ticket-attachments');
            const dt = new DataTransfer();
            selectedAttachmentFiles.forEach(f => dt.items.add(f));
            input.files = dt.files;
        }

        function addAttachmentFiles(fileList) {
            const incoming = Array.from(fileList || []);
            if (incoming.length === 0) return;

            const existingKeys = new Set(selectedAttachmentFiles.map(fileKey));
            for (const file of incoming) {
                if (selectedAttachmentFiles.length >= MAX_ATTACHMENTS) {
                    alert(`Maximum ${MAX_ATTACHMENTS} files allowed.`);
                    break;
                }
                const key = fileKey(file);
                if (!existingKeys.has(key)) {
                    selectedAttachmentFiles.push(file);
                    existingKeys.add(key);
                }
            }
            syncAttachmentInput();
            renderAttachmentList();
        }

        function removeAttachmentFile(index) {
            selectedAttachmentFiles.splice(index, 1);
            syncAttachmentInput();
            renderAttachmentList();
        }

        function clearAttachmentFiles() {
            selectedAttachmentFiles = [];
            syncAttachmentInput();
            renderAttachmentList();
        }

        function renderAttachmentList() {
            const fileList = document.getElementById('file-list');
            const countLabel = document.getElementById('file-count-label');
            fileList.innerHTML = '';

            if (selectedAttachmentFiles.length === 0) {
                fileList.classList.add('hidden');
                countLabel.classList.add('hidden');
                return;
            }

            fileList.classList.remove('hidden');
            countLabel.classList.remove('hidden');
            countLabel.innerText = `${selectedAttachmentFiles.length} file(s) selected`;

            selectedAttachmentFiles.forEach((f, i) => {
                const ext = '.' + f.name.split('.').pop().toLowerCase();
                const isValid = ALLOWED_EXTENSIONS.includes(ext);
                const sizeOk = f.size <= maxFileSizeMB * 1024 * 1024;
                const sizeMB = (f.size / 1024 / 1024).toFixed(2);
                const statusClass = (!isValid || !sizeOk) ? 'text-red-500' : 'text-emerald-600 dark:text-emerald-400';
                const statusText = !isValid ? 'Invalid type' : (!sizeOk ? 'Too large' : '✓');
                fileList.innerHTML += `<div class="flex items-center justify-between gap-2 text-[10px] py-1.5 px-2 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
                    <span class="truncate min-w-0 flex-1 font-semibold text-slate-700 dark:text-slate-300">${f.name}</span>
                    <div class="flex items-center shrink-0 space-x-2">
                        <span class="text-slate-400">${sizeMB} MB</span>
                        <span class="font-bold ${statusClass}">${statusText}</span>
                        <button type="button" onclick="removeAttachmentFile(${i})" class="text-red-500 hover:text-red-600 font-bold px-1" title="Remove">✕</button>
                    </div>
                </div>`;
            });
        }

        document.getElementById('ticket-attachments').addEventListener('change', function(e) {
            addAttachmentFiles(e.target.files);
            e.target.value = '';
        });

        (function initAttachmentDropZone() {
            const zone = document.getElementById('attachment-drop-zone');
            if (!zone) return;

            zone.addEventListener('dragover', (e) => {
                e.preventDefault();
                zone.classList.add('border-orange-400', 'bg-orange-50/50', 'dark:bg-orange-950/20');
            });
            zone.addEventListener('dragleave', (e) => {
                if (!zone.contains(e.relatedTarget)) {
                    zone.classList.remove('border-orange-400', 'bg-orange-50/50', 'dark:bg-orange-950/20');
                }
            });
            zone.addEventListener('drop', (e) => {
                e.preventDefault();
                zone.classList.remove('border-orange-400', 'bg-orange-50/50', 'dark:bg-orange-950/20');
                addAttachmentFiles(e.dataTransfer.files);
            });
        })();

        async function loadMaxFileSize() {
            try {
                const res = await fetch('/api/wizard/config');
                const config = await res.json();
                if (config.maxFileSizeMB) {
                    maxFileSizeMB = parseInt(config.maxFileSizeMB);
                    const label = document.getElementById('max-size-label');
                    if (label) label.innerText = `Max: ${maxFileSizeMB}MB/file`;
                }
            } catch(e) {}
        }

        document.getElementById('ticket-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            document.getElementById('error-msg').classList.add('hidden');

            const files = selectedAttachmentFiles;
            // Client-side validation
            for (let f of files) {
                const ext = '.' + f.name.split('.').pop().toLowerCase();
                if (!ALLOWED_EXTENSIONS.includes(ext)) {
                    const errorMsg = document.getElementById('error-msg');
                    errorMsg.innerText = `File "${f.name}" is not allowed. Only Images, PDF, Word, Excel, PowerPoint.`;
                    errorMsg.classList.remove('hidden');
                    return;
                }
                if (f.size > maxFileSizeMB * 1024 * 1024) {
                    const errorMsg = document.getElementById('error-msg');
                    errorMsg.innerText = `File "${f.name}" exceeds max size of ${maxFileSizeMB}MB.`;
                    errorMsg.classList.remove('hidden');
                    return;
                }
            }

            const formData = new FormData();
            formData.append('subject', document.getElementById('title').value);
            formData.append('categoryId', document.getElementById('productId').value);
            formData.append('priority', document.querySelector('input[name="priority"]:checked').value);
            formData.append('description', document.getElementById('description').value);
            for (let f of files) {
                formData.append('attachments', f);
            }

            try {
                const res = await fetch('/api/tickets', {
                    method: 'POST',
                    body: formData
                });
                const data = await res.json();
                if (data.success) {
                    document.getElementById('ticket-form').reset();
                    clearAttachmentFiles();
                    selectPriority(3);
                    switchTab('dashboard');
                } else {
                    const errorMsg = document.getElementById('error-msg');
                    errorMsg.innerText = data.error || 'Failed to submit ticket.';
                    errorMsg.classList.remove('hidden');
                }
            } catch (err) {
                const errorMsg = document.getElementById('error-msg');
                errorMsg.innerText = 'Network error: ' + err.message;
                errorMsg.classList.remove('hidden');
            }
        });

async function initPage() {
  const user = window.currentUser;
  if (!user.permissions.includes('delegate_tickets')) {
    const toggleArea = document.getElementById('flagged-toggle-area');
    if (toggleArea) toggleArea.classList.add('hidden');
  }
  await loadMaxFileSize();
  await loadDepartments();
  await loadProducts();
  await loadDashboardMetrics();
  await loadTickets();
  await fetchNotificationCount();
  setInterval(fetchNotificationCount, 15000);
  const urlTab = new URLSearchParams(window.location.search).get('tab');
  if (urlTab === 'create') switchTab('create');
}

window.onThemeChanged = function () {
  const checked = document.querySelector('input[name="priority"]:checked');
  if (checked) selectPriority(parseInt(checked.value, 10));
};

async function boot() {
  await MiminShell.fetchMe();
  await MiminShell.loadCompanyName();
  await initPage();
}

boot();
