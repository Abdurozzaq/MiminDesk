document.getElementById('brand-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const companyName = document.getElementById('config-company-name').value.trim();
            if (!companyName) return;
            
            try {
                const res = await fetch('/api/wizard/config', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ companyName })
                });
                const data = await res.json();
                if (data.success) {
                    document.getElementById('brand-success').classList.remove('hidden');
                    document.getElementById('sidebar-company-name').innerText = companyName;
                    setTimeout(() => document.getElementById('brand-success').classList.add('hidden'), 3000);
                }
            } catch (err) {
                alert('Failed to save: ' + err.message);
            }
        });

        document.getElementById('upload-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const maxFileSizeMB = parseInt(document.getElementById('config-max-file-size').value);
            if (maxFileSizeMB < 1 || maxFileSizeMB > 50) {
                alert('Max file size must be between 1 and 50 MB.');
                return;
            }
            
            try {
                const res = await fetch('/api/wizard/config', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ maxFileSizeMB })
                });
                const data = await res.json();
                if (data.success) {
                    document.getElementById('upload-success').classList.remove('hidden');
                    setTimeout(() => document.getElementById('upload-success').classList.add('hidden'), 3000);
                }
            } catch (err) {
                alert('Failed to save: ' + err.message);
            }
        });

async function loadAdminConfig() {
  try {
    const res = await fetch('/api/wizard/config');
    const config = await res.json();
    document.getElementById('config-company-name').value = config.companyName || '';
    document.getElementById('config-max-file-size').value = config.maxFileSizeMB || '5';
  } catch (err) {}
}

async function boot() {
  const user = await MiminAdmin.boot();
  if (!user) return;
  await loadAdminConfig();
}

boot();
