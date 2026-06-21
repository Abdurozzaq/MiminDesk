const ticketId = window.location.pathname.split('/').pop();
                let activeQuote = null;

                        function switchDetailTab(tab) {
            if (tab === 'discussion') {
                document.getElementById('view-discussion').classList.remove('hidden');
                document.getElementById('view-audit').classList.add('hidden');
                document.getElementById('tab-discussion').className = "neumorph-btn-cyan text-[10px] py-1.5";
                document.getElementById('tab-audit').className = "neumorph-btn text-[10px] py-1.5 opacity-60";
                loadTicketDetails();
            } else {
                document.getElementById('view-discussion').classList.add('hidden');
                document.getElementById('view-audit').classList.remove('hidden');
                document.getElementById('tab-discussion').className = "neumorph-btn text-[10px] py-1.5 opacity-60";
                document.getElementById('tab-audit').className = "neumorph-btn-cyan text-[10px] py-1.5";
                loadAuditLogs();
            }
        }

                        function goBack() {
            window.location.href = '/tickets';
        }

        function clearQuote() {
            activeQuote = null;
            document.getElementById('quote-preview').classList.add('hidden');
            document.getElementById('quote-preview-text').innerText = '';
        }

        function quoteMessage(msgId, fullText) {
            const selection = window.getSelection().toString().trim();
            let textToQuote = selection;
            
            if (!textToQuote || !fullText.includes(selection)) {
                textToQuote = fullText;
            }

            activeQuote = {
                parentMessageId: msgId,
                text: textToQuote
            };

            document.getElementById('quote-preview-text').innerText = `"${textToQuote}"`;
            document.getElementById('quote-preview').classList.remove('hidden');
            document.getElementById('messageText').focus();
        }

        async function loadTicketDetails() {
            try {
                const res = await fetch(`/api/tickets/${ticketId}`);
                if (!res.ok) {
                    alert('Ticket details inaccessible.');
                    goBack();
                    return;
                }
                const ticket = await res.json();

                document.getElementById('ticket-id').innerText = ticket.id;
                document.getElementById('ticket-category').innerText = `Category: ${ticket.Category ? ticket.Category.name : 'Unassigned'}`;
                document.getElementById('ticket-title').innerText = ticket.subject;
                document.getElementById('ticket-description').innerText = ticket.description;
                document.getElementById('ticket-priority').innerText = `Priority: Level ${ticket.priority}`;

                // Ticket-level attachments (from create ticket)
                const attachmentsPanel = document.getElementById('attachments-panel');
                const attachmentsList = document.getElementById('attachments-list');
                if (ticket.Attachments && ticket.Attachments.length > 0) {
                    attachmentsPanel.classList.remove('hidden');
                    attachmentsList.innerHTML = ticket.Attachments.map(att => {
                        const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(att.file_path);
                        const sizeStr = att.file_size ? `${(att.file_size / 1024).toFixed(1)} KB` : '';
                        if (isImage) {
                            return `<div class="flex items-center space-x-2 p-2 bg-slate-50 dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
                                <a href="${att.file_path}" target="_blank" class="flex items-center space-x-2 flex-1 min-w-0">
                                    <img src="${att.file_path}" alt="${att.file_name}" class="w-10 h-10 object-cover rounded shrink-0">
                                    <span class="truncate font-semibold text-orange-600 hover:underline">${att.file_name}</span>
                                </a>
                                <span class="text-[9px] text-slate-400 shrink-0">${sizeStr}</span>
                            </div>`;
                        }
                        return `<div class="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800">
                            <a href="${att.file_path}" target="_blank" class="flex items-center space-x-1 text-orange-600 hover:underline truncate font-semibold min-w-0">
                                <span>📄</span><span class="truncate">${att.file_name}</span>
                            </a>
                            <span class="text-[9px] text-slate-400 shrink-0 ml-2">${sizeStr}</span>
                        </div>`;
                    }).join('');
                } else {
                    attachmentsPanel.classList.add('hidden');
                    attachmentsList.innerHTML = '';
                }

                // Flagged button state
                const flagBtn = document.getElementById('flag-btn');
                if (ticket.is_flagged) {
                    flagBtn.innerText = '⚠️ FLAGGED (CLICK TO UNFLAG)';
                    flagBtn.className = 'border border-red-500 text-red-500 rounded px-2.5 py-1 text-[9px] font-bold bg-red-500/10';
                } else {
                    flagBtn.innerText = 'MARK / FLAG';
                    flagBtn.className = 'border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-400 rounded px-2.5 py-1 text-[9px] font-bold bg-transparent';
                }

                // Status styling
                const statusEl = document.getElementById('ticket-status');
                statusEl.innerText = ticket.status;
                
                const isDark = document.documentElement.classList.contains('dark');
                let statusClass = isDark 
                    ? 'text-orange-400 border-orange-950/45 bg-orange-950/20' 
                    : 'text-orange-700 border-orange-200/45 bg-orange-50/50';
                if (ticket.status === 'in_progress') statusClass = isDark 
                    ? 'text-blue-400 border-blue-950/45 bg-blue-950/20' 
                    : 'text-blue-700 border-blue-200/40 bg-blue-50/50';
                if (ticket.status === 'resolved') statusClass = isDark 
                    ? 'text-emerald-400 border-emerald-950/45 bg-emerald-950/20' 
                    : 'text-emerald-700 border-emerald-200/40 bg-emerald-50/50';
                if (ticket.status === 'closed') statusClass = isDark 
                    ? 'text-slate-400 border-slate-800 bg-slate-800' 
                    : 'text-slate-500 border-slate-200 bg-slate-100';
                statusEl.className = `px-2.5 py-0.5 border rounded-full uppercase font-semibold text-[8px] ${statusClass}`;

                if (window.currentUser.permissions.includes('reply_tickets') && window.currentUser.role !== 'Customer') {
                    document.getElementById('admin-status-area').classList.remove('hidden');
                    document.getElementById('admin-status-select').value = ticket.status;
                    document.getElementById('close-ticket-btn').classList.add('hidden');
                } else {
                    document.getElementById('admin-status-area').classList.add('hidden');
                    if (ticket.status !== 'closed' && ticket.reporterId === window.currentUser.id) {
                        document.getElementById('close-ticket-btn').classList.remove('hidden');
                    } else {
                        document.getElementById('close-ticket-btn').classList.add('hidden');
                    }
                }

                // Render Messages
                const thread = document.getElementById('thread-container');
                thread.innerHTML = '';

                // Thread initial description
                const ticketDescEl = document.createElement('div');
                ticketDescEl.className = 'bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-3 shadow-sm';
                ticketDescEl.innerHTML = `
                    <div class="flex justify-between text-[8px] text-slate-400 dark:text-slate-500 mb-1 font-semibold uppercase tracking-wider">
                        <span>${ticket.Reporter ? ticket.Reporter.name.toUpperCase() : 'REPORTER'} (CREATOR)</span>
                        <span>INITIAL POST</span>
                    </div>
                    <div class="text-slate-700 dark:text-slate-200 leading-relaxed font-sans">${ticket.description}</div>
                `;
                thread.appendChild(ticketDescEl);

                ticket.Messages.forEach(m => {
                    const isReporter = ticket.reporterId === m.senderId;
                    let bubbleBg = isDark
                        ? (!isReporter ? 'bg-slate-900 border border-slate-800 text-slate-200' : 'bg-orange-950/10 border border-orange-900/30 text-slate-200')
                        : (!isReporter ? 'bg-slate-50 border border-slate-200 text-slate-800' : 'bg-orange-50/50 border border-orange-100 text-slate-800');
                    
                    let senderColor = !isReporter ? 'text-slate-400' : 'text-orange-600 dark:text-orange-400 font-semibold';
                    let quoteClass = isDark ? 'bg-slate-950 border-l-2 border-orange-500 text-slate-400' : 'bg-white border-l-2 border-orange-500 text-slate-500';

                    let quoteHtml = '';
                    if (m.quoted_text) {
                        quoteHtml = `
                            <div class="rounded p-2 mb-2 text-[10px] select-none border ${quoteClass}">
                                <span class="text-[8px] block uppercase tracking-wider font-semibold text-slate-400 mb-0.5">QUOTED MESSAGE:</span>
                                "${m.quoted_text}"
                            </div>
                        `;
                    }

                    let attachmentHtml = '';
                    if (m.attachment_path) {
                        const isImage = /\.(jpg|jpeg|png)$/i.test(m.attachment_path);
                        if (isImage) {
                            attachmentHtml = `
                                <div class="mt-2 border border-slate-200 dark:border-slate-800 rounded p-1 max-w-[150px]">
                                    <a href="${m.attachment_path}" target="_blank">
                                        <img src="${m.attachment_path}" alt="attachment" class="rounded max-h-24 max-w-full">
                                    </a>
                                </div>
                            `;
                        } else {
                            attachmentHtml = `
                                <div class="mt-2 flex items-center space-x-1 bg-white/60 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800 p-1.5 rounded text-[9px] max-w-[180px]">
                                    <span>📄</span>
                                    <a href="${m.attachment_path}" target="_blank" class="text-orange-600 hover:underline truncate font-semibold">${m.attachment_name}</a>
                                </div>
                            `;
                        }
                    }

                    const cleanMsgText = m.message_text.replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/\n/g, '\\n');

                    const messageEl = document.createElement('div');
                    messageEl.className = `p-3 rounded-lg border relative shadow-sm ${bubbleBg}`;
                    messageEl.innerHTML = `
                        <div class="flex justify-between items-center text-[8px] text-slate-400 dark:text-slate-500 font-semibold tracking-wider mb-1">
                            <span class="${senderColor}">${m.Sender ? m.Sender.name.toUpperCase() : 'UNKNOWN'}</span>
                            <button onclick="quoteMessage('${m.id}', '${cleanMsgText}')" class="text-orange-600 hover:underline select-none">Quote</button>
                        </div>
                        ${quoteHtml}
                        <div class="whitespace-pre-line leading-relaxed font-sans">${m.message_text}</div>
                        ${attachmentHtml}
                    `;
                    thread.appendChild(messageEl);
                });

                thread.scrollTop = thread.scrollHeight;
            } catch (err) {}
        }

        async function loadAuditLogs() {
            const list = document.getElementById('audit-list');
            list.innerHTML = '<p class="text-slate-500 italic text-[10px] animate-pulse">Retrieving audit timeline logs...</p>';
            try {
                const res = await fetch(`/api/tickets/${ticketId}/audit`);
                const logs = await res.json();

                if (logs.length === 0) {
                    list.innerHTML = '<p class="text-slate-500 italic text-[10px]">No audit trails recorded.</p>';
                    return;
                }

                list.innerHTML = '';
                logs.forEach(l => {
                    const date = new Date(l.createdAt).toLocaleString('id-ID', { hour12: false });
                    const performer = l.Performer ? l.Performer.name : 'System';

                    const item = document.createElement('div');
                    item.className = 'border-l-2 border-slate-200 dark:border-slate-800 pl-3.5 py-1 relative';
                    item.innerHTML = `
                        <div class="absolute -left-1.5 top-2.5 w-2.5 h-2.5 rounded-full bg-orange-650"></div>
                        <div class="flex justify-between text-[9px] text-slate-400 font-mono">
                            <span class="font-bold text-orange-600">${l.action}</span>
                            <span>${date}</span>
                        </div>
                        <p class="text-slate-700 dark:text-slate-350 text-[10px] mt-0.5 font-medium">${l.details}</p>
                        <span class="text-[8px] text-slate-400 block mt-0.5">By: ${performer}</span>
                    `;
                    list.appendChild(item);
                });
            } catch (err) {
                list.innerHTML = '<p class="text-red-500 italic text-[10px]">Failed to load audit logs.</p>';
            }
        }

        async function loadAllDepartments() {
            try {
                const res = await fetch('/api/auth/departments');
                const depts = await res.json();
                const select = document.getElementById('delegate-dept-select');
                depts.forEach(d => {
                    const opt = document.createElement('option');
                    opt.value = d.id;
                    opt.innerText = d.name;
                    select.appendChild(opt);
                });
            } catch (err) {}
        }

        async function loadDeptUsers(deptId) {
            const select = document.getElementById('delegate-agent-select');
            select.innerHTML = '<option value="" selected>Loading agents...</option>';
            try {
                const res = await fetch('/api/auth/admin/users');
                const users = await res.json();
                const filtered = users.filter(u => u.Role && u.Role.name !== 'Customer' && u.Department && u.Department.id === deptId);
                
                select.innerHTML = '<option value="" selected>No Agent (Group Assign)</option>';
                filtered.forEach(u => {
                    const opt = document.createElement('option');
                    opt.value = u.id;
                    opt.innerText = u.name;
                    select.appendChild(opt);
                });
            } catch (err) {
                select.innerHTML = '<option value="" selected>Error loading agents</option>';
            }
        }

        async function delegateTicket() {
            const assignedDepartmentId = document.getElementById('delegate-dept-select').value;
            const assignedUserId = document.getElementById('delegate-agent-select').value;

            if (!assignedDepartmentId) {
                alert('Please select a department.');
                return;
            }

            try {
                const res = await fetch(`/api/tickets/${ticketId}/delegate`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ assignedDepartmentId, assignedUserId })
                });
                const data = await res.json();
                if (res.ok) {
                    alert('Ticket escalated successfully.');
                    loadTicketDetails();
                } else {
                    alert(data.error || 'Delegation failed.');
                }
            } catch (err) {}
        }

        async function loadCannedResponses() {
            try {
                const res = await fetch('/api/canned-responses');
                const templates = await res.json();
                const select = document.getElementById('canned-select');
                templates.forEach(t => {
                    const opt = document.createElement('option');
                    opt.value = t.content;
                    opt.innerText = t.title;
                    select.appendChild(opt);
                });
            } catch (err) {}
        }

        function insertCannedResponse(content) {
            if (!content) return;
            const input = document.getElementById('messageText');
            const cleanText = content.replace(/<[^>]*>/g, '');
            input.value = cleanText;
            document.getElementById('canned-select').value = '';
            input.focus();
        }

        async function toggleFlag() {
            try {
                await fetch(`/api/tickets/${ticketId}/flag`, { method: 'PATCH' });
                loadTicketDetails();
            } catch (err) {}
        }

        async function closeTicket() {
            try {
                await fetch(`/api/tickets/${ticketId}/status`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'closed' })
                });
                loadTicketDetails();
            } catch (err) {}
        }

        async function updateTicketStatus(status) {
            try {
                await fetch(`/api/tickets/${ticketId}/status`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status })
                });
                loadTicketDetails();
            } catch (err) {}
        }

        document.getElementById('reply-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const textInput = document.getElementById('messageText');
            const messageText = textInput.value.trim();
            if (!messageText) return;

            const formData = new FormData();
            formData.append('messageText', messageText);
            if (activeQuote) {
                formData.append('parentMessageId', activeQuote.parentMessageId);
            }
            
            const fileInput = document.getElementById('attachment');
            if (fileInput.files.length > 0) {
                formData.append('attachment', fileInput.files[0]);
            }

            try {
                const res = await fetch(`/api/tickets/${ticketId}/reply`, {
                    method: 'POST',
                    body: formData
                });
                if (res.ok) {
                    textInput.value = '';
                    fileInput.value = '';
                    clearQuote();
                    loadTicketDetails();
                } else {
                    const data = await res.json();
                    alert(data.error || 'Failed to submit reply.');
                }
            } catch (err) {}
        });

async function initPage() {
  const user = window.currentUser;
  if (user.permissions.includes('delegate_tickets')) {
    document.getElementById('escalation-panel').classList.remove('hidden');
    document.getElementById('flag-btn').classList.remove('hidden');
    loadAllDepartments();
  }
  if (user.permissions.includes('reply_tickets')) {
    document.getElementById('canned-response-area').classList.remove('hidden');
    loadCannedResponses();
  }
  await loadTicketDetails();
}

async function boot() {
  await MiminShell.fetchMe();
  await MiminShell.loadCompanyName();
  await initPage();
}

boot();
