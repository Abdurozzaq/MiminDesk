let searchTimeout = null;

        // Datatable state
        let currentPage = 1;
        let currentLimit = 10;
        let currentSearch = '';
        let currentSortBy = 'name';
        let currentSortOrder = 'ASC';

                                        async function fetchDeptsTable() {
            try {
                const url = `/api/auth/departments?page=${currentPage}&limit=${currentLimit}&search=${encodeURIComponent(currentSearch)}&sortBy=${currentSortBy}&sortOrder=${currentSortOrder}`;
                const res = await fetch(url);
                const result = await res.json();
                
                const tbody = document.getElementById('depts-table-body');
                tbody.innerHTML = '';

                if (result.data.length === 0) {
                    tbody.innerHTML = `
                        <tr>
                            <td colspan="3" class="px-4 py-6 text-center text-slate-400 italic">No departments found.</td>
                        </tr>
                    `;
                    updateDatatableInfo(0, 0, 0);
                    renderPagination(0);
                    return;
                }

                result.data.forEach(d => {
                    const row = document.createElement('tr');
                    row.className = 'hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors';
                    row.innerHTML = `
                        <td class="px-4 py-3 font-semibold text-slate-850 dark:text-slate-100 uppercase font-mono">${d.name}</td>
                        <td class="px-4 py-3 text-slate-400 font-mono">${new Date(d.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                        <td class="px-4 py-3 text-right">
                            <div class="flex justify-end space-x-1.5">
                                <button onclick="openEditDeptModal('${d.id}', '${d.name}')" class="px-2 py-1 bg-orange-50 hover:bg-orange-100 text-orange-600 dark:bg-orange-950/20 dark:hover:bg-orange-900/30 dark:text-orange-400 border border-transparent rounded text-[10px] font-bold">Edit</button>
                                <button onclick="deleteDept('${d.id}')" class="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/20 dark:hover:bg-red-900/30 dark:text-red-400 border border-transparent rounded text-[10px] font-bold">Delete</button>
                            </div>
                        </td>
                    `;
                    tbody.appendChild(row);
                });

                // Update pagination info
                const start = (currentPage - 1) * currentLimit + 1;
                const end = Math.min(start + result.data.length - 1, result.total);
                updateDatatableInfo(start, end, result.total);
                renderPagination(result.total);
            } catch (err) {
                console.error(err);
            }
        }

        function updateDatatableInfo(start, end, total) {
            document.getElementById('dt-start').innerText = start;
            document.getElementById('dt-end').innerText = end;
            document.getElementById('dt-total').innerText = total;
        }

        function renderPagination(total) {
            const totalPages = Math.ceil(total / currentLimit);
            const container = document.getElementById('pagination-controls');
            container.innerHTML = '';
            
            // Previous button
            const prevBtn = document.createElement('button');
            prevBtn.className = `px-2.5 py-1 rounded text-[10px] font-bold ${currentPage > 1 ? 'neumorph-btn' : 'opacity-40 cursor-not-allowed text-slate-400 border border-slate-200 dark:border-slate-800'}`;
            prevBtn.innerText = '◄ Prev';
            if (currentPage > 1) {
                prevBtn.onclick = () => goToPage(currentPage - 1);
            }
            container.appendChild(prevBtn);

            // Page numbers
            let startPage = Math.max(1, currentPage - 1);
            let endPage = Math.min(totalPages, startPage + 2);
            if (endPage - startPage < 2) {
                startPage = Math.max(1, endPage - 2);
            }

            for (let i = startPage; i <= endPage; i++) {
                if (i < 1) continue;
                const pageBtn = document.createElement('button');
                pageBtn.className = `px-2.5 py-1 rounded text-[10px] font-mono font-bold ${i === currentPage ? 'bg-orange-500 text-white border border-orange-500' : 'neumorph-btn'}`;
                pageBtn.innerText = i;
                pageBtn.onclick = () => goToPage(i);
                container.appendChild(pageBtn);
            }

            // Next button
            const nextBtn = document.createElement('button');
            nextBtn.className = `px-2.5 py-1 rounded text-[10px] font-bold ${currentPage < totalPages ? 'neumorph-btn' : 'opacity-40 cursor-not-allowed text-slate-400 border border-slate-200 dark:border-slate-800'}`;
            nextBtn.innerText = 'Next ►';
            if (currentPage < totalPages) {
                nextBtn.onclick = () => goToPage(currentPage + 1);
            }
            container.appendChild(nextBtn);
        }

        function goToPage(page) {
            currentPage = page;
            fetchDeptsTable();
        }

        function changeLimit(limit) {
            currentLimit = parseInt(limit);
            currentPage = 1;
            fetchDeptsTable();
        }

        function handleSearch(val) {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                currentSearch = val;
                currentPage = 1;
                fetchDeptsTable();
            }, 300);
        }

        function changeSort(field) {
            if (currentSortBy === field) {
                currentSortOrder = currentSortOrder === 'ASC' ? 'DESC' : 'ASC';
            } else {
                currentSortBy = field;
                currentSortOrder = 'ASC';
            }

            // Update header icons
            ['name', 'createdAt'].forEach(f => {
                const icon = document.getElementById(`sort-${f}-icon`);
                if (f === currentSortBy) {
                    icon.innerText = currentSortOrder === 'ASC' ? '▲' : '▼';
                    icon.className = 'text-orange-600 dark:text-orange-500 font-bold ml-1';
                } else {
                    icon.innerText = '↕';
                    icon.className = 'text-slate-355 dark:text-slate-700 ml-1';
                }
            });

            currentPage = 1;
            fetchDeptsTable();
        }

        document.getElementById('create-dept-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const notice = document.getElementById('dept-notice');
            const name = document.getElementById('deptNameInput').value;
            notice.className = 'hidden';

            try {
                const res = await fetch('/api/auth/departments', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name })
                });
                const data = await res.json();
                if (res.ok) {
                    document.getElementById('create-dept-form').reset();
                    notice.innerText = 'Department created successfully.';
                    notice.className = 'text-xs font-bold text-emerald-650 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-250 p-3 block';
                    fetchDeptsTable();
                } else {
                    notice.innerText = data.error || 'Failed to create department.';
                    notice.className = 'text-xs font-bold text-red-555 bg-red-50 dark:bg-red-950/20 border border-red-250 p-3 block';
                }
            } catch (err) {
                console.error(err);
            }
        });

        // Edit Department functions
        function openEditDeptModal(id, name) {
            document.getElementById('editDeptId').value = id;
            document.getElementById('editDeptName').value = name;
            
            const notice = document.getElementById('edit-dept-notice');
            notice.className = 'hidden';

            document.getElementById('edit-dept-modal').classList.remove('hidden');
        }

        function closeEditDeptModal() {
            document.getElementById('edit-dept-modal').classList.add('hidden');
        }

        document.getElementById('edit-dept-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('editDeptId').value;
            const name = document.getElementById('editDeptName').value;
            const notice = document.getElementById('edit-dept-notice');
            notice.className = 'hidden';

            try {
                const res = await fetch(`/api/auth/departments/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name })
                });
                const data = await res.json();
                if (res.ok) {
                    closeEditDeptModal();
                    fetchDeptsTable();
                } else {
                    notice.innerText = data.error || 'Failed to update department.';
                    notice.className = 'text-xs font-bold text-red-555 bg-red-50 dark:bg-red-950/20 border border-red-200 p-2 block';
                }
            } catch (err) {
                console.error(err);
            }
        });

        async function deleteDept(id) {
            if (!confirm('Are you sure you want to soft delete this department?')) return;
            try {
                const res = await fetch(`/api/auth/departments/${id}`, { method: 'DELETE' });
                if (res.ok) {
                    fetchDeptsTable();
                } else {
                    const data = await res.json();
                    alert(data.error || 'Failed to delete department.');
                }
            } catch (err) {
                console.error(err);
            }
        }

async function boot() {
  const user = await MiminAdmin.boot();
  if (!user) return;
  await fetchDeptsTable();
}

boot();
