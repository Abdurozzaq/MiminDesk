let searchTimeout = null;

        // Datatable state
        let currentPage = 1;
        let currentLimit = 10;
        let currentSearch = '';
        let currentSortBy = 'name';
        let currentSortOrder = 'ASC';

                                        // Fetch paginated, searched, and sorted users
        async function fetchUsersTable() {
            try {
                const url = `/api/auth/admin/users?page=${currentPage}&limit=${currentLimit}&search=${encodeURIComponent(currentSearch)}&sortBy=${currentSortBy}&sortOrder=${currentSortOrder}`;
                const res = await fetch(url);
                const result = await res.json();
                
                const tbody = document.getElementById('users-table-body');
                tbody.innerHTML = '';

                if (result.data.length === 0) {
                    tbody.innerHTML = `
                        <tr>
                            <td colspan="6" class="px-4 py-6 text-center text-slate-400 italic">No users found.</td>
                        </tr>
                    `;
                    updateDatatableInfo(0, 0, 0);
                    renderPagination(0);
                    return;
                }

                result.data.forEach(u => {
                    const row = document.createElement('tr');
                    row.className = 'hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors';
                    row.innerHTML = `
                        <td class="px-4 py-3 font-semibold text-slate-800 dark:text-slate-200">${u.name}</td>
                        <td class="px-4 py-3 text-slate-500 font-mono">${u.email}</td>
                        <td class="px-4 py-3">
                            <span class="px-2 py-0.5 bg-orange-50 dark:bg-orange-950/20 text-orange-600 border border-orange-100 dark:border-orange-900 rounded text-[9px] font-mono font-bold">${u.Role ? u.Role.name.toUpperCase() : 'NO ROLE'}</span>
                        </td>
                        <td class="px-4 py-3 text-slate-500">${u.Department ? u.Department.name : 'CS'}</td>
                        <td class="px-4 py-3 text-slate-400 font-mono">${new Date(u.createdAt).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</td>
                        <td class="px-4 py-3 text-right">
                            <div class="flex justify-end space-x-1.5">
                                <button onclick="openEditUserModal('${u.id}', '${u.name}', '${u.email}', '${u.roleId || ''}', '${u.departmentId || ''}')" class="px-2 py-1 bg-orange-50 hover:bg-orange-100 text-orange-600 dark:bg-orange-950/20 dark:hover:bg-orange-900/30 dark:text-orange-400 border border-transparent rounded text-[10px] font-bold">Edit</button>
                                <button onclick="deleteUser('${u.id}')" class="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/20 dark:hover:bg-red-900/30 dark:text-red-400 border border-transparent rounded text-[10px] font-bold">Delete</button>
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
            fetchUsersTable();
        }

        function changeLimit(limit) {
            currentLimit = parseInt(limit);
            currentPage = 1;
            fetchUsersTable();
        }

        function handleSearch(val) {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                currentSearch = val;
                currentPage = 1;
                fetchUsersTable();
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
            ['name', 'email', 'createdAt'].forEach(f => {
                const icon = document.getElementById(`sort-${f}-icon`);
                if (f === currentSortBy) {
                    icon.innerText = currentSortOrder === 'ASC' ? '▲' : '▼';
                    icon.className = 'text-orange-600 dark:text-orange-500 font-bold ml-1';
                } else {
                    icon.innerText = '↕';
                    icon.className = 'text-slate-350 dark:text-slate-700 ml-1';
                }
            });

            currentPage = 1;
            fetchUsersTable();
        }

        // Load roles and depts for form inputs
        async function loadFormDropdowns() {
            try {
                const rolesRes = await fetch('/api/auth/roles');
                const roles = await rolesRes.json();
                
                const roleSelect = document.getElementById('userRoleSelect');
                const editRoleSelect = document.getElementById('editUserRoleSelect');
                
                roleSelect.innerHTML = '';
                editRoleSelect.innerHTML = '';
                
                roles.forEach(r => {
                    const opt1 = document.createElement('option');
                    opt1.value = r.id;
                    opt1.innerText = r.name;
                    roleSelect.appendChild(opt1);

                    const opt2 = document.createElement('option');
                    opt2.value = r.id;
                    opt2.innerText = r.name;
                    editRoleSelect.appendChild(opt2);
                });

                const deptsRes = await fetch('/api/auth/departments');
                const depts = await deptsRes.json();
                
                const deptSelect = document.getElementById('userDeptSelect');
                const editDeptSelect = document.getElementById('editUserDeptSelect');
                
                deptSelect.innerHTML = '<option value="">No Department Assign</option>';
                editDeptSelect.innerHTML = '<option value="">No Department Assign</option>';
                
                depts.forEach(d => {
                    const opt1 = document.createElement('option');
                    opt1.value = d.id;
                    opt1.innerText = d.name;
                    deptSelect.appendChild(opt1);

                    const opt2 = document.createElement('option');
                    opt2.value = d.id;
                    opt2.innerText = d.name;
                    editDeptSelect.appendChild(opt2);
                });
            } catch (err) {
                console.error(err);
            }
        }

        document.getElementById('create-user-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const notice = document.getElementById('user-notice');
            notice.className = 'text-xs font-bold hidden';

            const payload = {
                name: document.getElementById('userName').value,
                email: document.getElementById('userEmail').value,
                password: document.getElementById('userPassword').value,
                roleId: document.getElementById('userRoleSelect').value,
                departmentId: document.getElementById('userDeptSelect').value
            };

            try {
                const res = await fetch('/api/auth/admin/create-user', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                if (res.ok) {
                    document.getElementById('create-user-form').reset();
                    notice.innerText = 'Account created successfully.';
                    notice.className = 'text-xs font-bold text-emerald-650 p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-250 block';
                    fetchUsersTable();
                } else {
                    notice.innerText = data.error || 'Failed to create account.';
                    notice.className = 'text-xs font-bold text-red-555 p-3 bg-red-50 dark:bg-red-950/20 border border-red-250 block';
                }
            } catch (err) {
                console.error(err);
            }
        });

        // Edit User functionality
        function openEditUserModal(id, name, email, roleId, departmentId) {
            document.getElementById('editUserId').value = id;
            document.getElementById('editUserName').value = name;
            document.getElementById('editUserEmail').value = email;
            document.getElementById('editUserPassword').value = '';
            document.getElementById('editUserRoleSelect').value = roleId;
            document.getElementById('editUserDeptSelect').value = departmentId;
            
            const notice = document.getElementById('edit-user-notice');
            notice.className = 'hidden';

            document.getElementById('edit-user-modal').classList.remove('hidden');
        }

        function closeEditUserModal() {
            document.getElementById('edit-user-modal').classList.add('hidden');
        }

        document.getElementById('edit-user-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('editUserId').value;
            const notice = document.getElementById('edit-user-notice');
            notice.className = 'hidden';

            const payload = {
                name: document.getElementById('editUserName').value,
                email: document.getElementById('editUserEmail').value,
                roleId: document.getElementById('editUserRoleSelect').value,
                departmentId: document.getElementById('editUserDeptSelect').value
            };

            const password = document.getElementById('editUserPassword').value;
            if (password) {
                payload.password = password;
            }

            try {
                const res = await fetch(`/api/auth/admin/users/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                if (res.ok) {
                    closeEditUserModal();
                    fetchUsersTable();
                } else {
                    notice.innerText = data.error || 'Failed to update user.';
                    notice.className = 'text-xs font-bold text-red-555 bg-red-50 dark:bg-red-950/20 border border-red-200 p-2 block';
                }
            } catch (err) {
                console.error(err);
            }
        });

        async function deleteUser(id) {
            if (!confirm('Are you sure you want to soft delete this user?')) return;
            try {
                const res = await fetch(`/api/auth/admin/users/${id}`, { method: 'DELETE' });
                if (res.ok) {
                    fetchUsersTable();
                } else {
                    const data = await res.json();
                    alert(data.error || 'Failed to delete user.');
                }
            } catch (err) {
                console.error(err);
            }
        }

async function boot() {
  const user = await MiminAdmin.boot();
  if (!user) return;
  await loadFormDropdowns();
  await fetchUsersTable();
}

boot();
