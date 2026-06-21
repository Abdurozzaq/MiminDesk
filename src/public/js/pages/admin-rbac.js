let cachedRoles = [];

                                        async function loadRbacWorkspace() {
            try {
                const res = await fetch('/api/auth/roles');
                cachedRoles = await res.json();
                const select = document.getElementById('rbac-role-select');
                const prevVal = select.value;
                select.innerHTML = '';
                cachedRoles.forEach(r => {
                    const opt = document.createElement('option');
                    opt.value = r.id;
                    opt.innerText = r.name;
                    select.appendChild(opt);
                });
                
                // Select previous value if still exists, else select first role
                if (prevVal && cachedRoles.some(r => r.id === prevVal)) {
                    select.value = prevVal;
                    loadRolePermissions(prevVal);
                } else if (cachedRoles.length > 0) {
                    loadRolePermissions(cachedRoles[0].id);
                }
            } catch (err) {
                console.error(err);
            }
        }

        function loadRolePermissions(roleId) {
            const role = cachedRoles.find(r => r.id === roleId);
            if (!role) return;

            const permissions = role.permissions || [];
            const list = ["view_tickets", "create_tickets", "reply_tickets", "delegate_tickets", "manage_canned_responses", "view_ticket_reports", "manage_company", "manage_roles"];
            list.forEach(p => {
                document.getElementById(`perm-${p}`).checked = permissions.includes(p);
            });
        }

        async function saveRolePermissions() {
            const roleId = document.getElementById('rbac-role-select').value;
            const list = ["view_tickets", "create_tickets", "reply_tickets", "delegate_tickets", "manage_canned_responses", "view_ticket_reports", "manage_company", "manage_roles"];
            const permissions = list.filter(p => document.getElementById(`perm-${p}`).checked);

            try {
                const res = await fetch(`/api/auth/roles/${roleId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ permissions })
                });
                if (res.ok) {
                    alert('Permissions saved successfully.');
                    loadRbacWorkspace();
                } else {
                    alert('Failed to save permissions matrix.');
                }
            } catch (err) {
                console.error(err);
            }
        }

        // Custom role creation
        document.getElementById('create-role-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const notice = document.getElementById('role-notice');
            notice.className = 'hidden';
            
            const name = document.getElementById('newRoleName').value;

            try {
                const res = await fetch('/api/auth/roles', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name })
                });
                const data = await res.json();
                
                if (res.ok) {
                    document.getElementById('create-role-form').reset();
                    notice.innerText = `Role "${name}" created successfully.`;
                    notice.className = 'text-xs font-bold text-emerald-650 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-250 p-3 block';
                    await loadRbacWorkspace();
                    // Auto select the new role
                    if (data.role && data.role.id) {
                        document.getElementById('rbac-role-select').value = data.role.id;
                        loadRolePermissions(data.role.id);
                    }
                } else {
                    notice.innerText = data.error || 'Failed to create custom role.';
                    notice.className = 'text-xs font-bold text-red-555 bg-red-550/10 border border-red-250 p-3 block';
                }
            } catch (err) {
                console.error(err);
            }
        });

async function boot() {
  const user = await MiminAdmin.boot();
  if (!user) return;
  await loadRbacWorkspace();
}

boot();
