(function initWizardThemeToggle() {
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    const origUpdate = MiminTheme.updateToggleText.bind(MiminTheme);
    MiminTheme.updateToggleText = function () {
        const isDark = document.documentElement.classList.contains('dark');
        btn.innerText = isDark ? 'Light Mode' : 'Dark Mode';
    };
    MiminTheme.updateToggleText();
})();

async function checkStatus() {
    const res = await fetch('/api/wizard/status');
    const data = await res.json();
    if (data.isInitialized) window.location.href = '/login';
    if (data.isSettingUp) showLoading(true);
}

function showLoading(show) {
    document.getElementById('wizard-form').classList.toggle('hidden', show);
    document.getElementById('loading').classList.toggle('hidden', !show);
}

function getDbPayload() {
    return {
        dbHost: document.getElementById('dbHost').value.trim(),
        dbPort: document.getElementById('dbPort').value,
        dbName: document.getElementById('dbName').value.trim(),
        dbUser: document.getElementById('dbUser').value.trim(),
        dbPassword: document.getElementById('dbPassword').value
    };
}

async function checkDatabase() {
    const btn = document.getElementById('btn-check-database');
    const resultEl = document.getElementById('db-check-result');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Checking...';
    }

    try {
        const res = await fetch('/api/wizard/check-database', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(getDbPayload())
        });
        const data = await res.json();
        resultEl.classList.remove('hidden');

        if (!res.ok || !data.success) {
            resultEl.className = 'text-[10px] font-mono rounded-lg border p-2 border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300';
            resultEl.textContent = data.error || 'Database check failed.';
            return false;
        }

        if (data.hasData || data.canInitialize === false) {
            resultEl.className = 'text-[10px] font-mono rounded-lg border p-2 border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300';
            resultEl.textContent = data.error || 'Database already contains data — choose another database name.';
            return false;
        }

        resultEl.className = 'text-[10px] font-mono rounded-lg border p-2 border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300';
        resultEl.textContent = data.message || 'Database is ready for initialization.';
        return true;
    } catch (err) {
        resultEl.classList.remove('hidden');
        resultEl.className = 'text-[10px] font-mono rounded-lg border p-2 border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300';
        resultEl.textContent = 'Network error: ' + err.message;
        return false;
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Test Database Connection';
        }
    }
}

document.getElementById('wizard-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    document.getElementById('error-msg').classList.add('hidden');

    const categories = Array.from(document.querySelectorAll('input[name="categories"]:checked')).map(el => el.value);
    const caseTypes = Array.from(document.querySelectorAll('input[name="caseTypes"]:checked')).map(el => el.value);

    if (categories.length === 0) {
        const errorMsg = document.getElementById('error-msg');
        errorMsg.innerText = 'Select at least one ticket category.';
        errorMsg.classList.remove('hidden');
        return;
    }

    const adminPassword = document.getElementById('adminPassword').value;
    const adminPasswordConfirm = document.getElementById('adminPasswordConfirm').value;
    const matchHint = document.getElementById('password-match-hint');

    if (adminPassword.length < 8) {
        const errorMsg = document.getElementById('error-msg');
        errorMsg.innerText = 'Admin password must be at least 8 characters.';
        errorMsg.classList.remove('hidden');
        matchHint.classList.add('hidden');
        return;
    }

    if (adminPassword !== adminPasswordConfirm) {
        const errorMsg = document.getElementById('error-msg');
        errorMsg.innerText = 'Admin password and confirmation do not match.';
        errorMsg.classList.remove('hidden');
        matchHint.classList.remove('hidden');
        return;
    }

    matchHint.classList.add('hidden');

    showLoading(true);

    const payload = {
        ...getDbPayload(),
        companyName: document.getElementById('companyName').value,
        maxFileSizeMB: parseInt(document.getElementById('maxFileSizeMB').value, 10) || 5,
        categories,
        caseTypes,
        adminEmail: document.getElementById('adminEmail').value,
        adminPassword,
        seedDemoUsers: document.getElementById('seedDemoUsers').checked,
    };

    try {
        const res = await fetch('/api/wizard/setup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.success) {
            window.location.href = '/login';
        } else {
            showLoading(false);
            const errorMsg = document.getElementById('error-msg');
            errorMsg.innerText = data.error || 'Setup failed.';
            errorMsg.classList.remove('hidden');
        }
    } catch (err) {
        showLoading(false);
        const errorMsg = document.getElementById('error-msg');
        errorMsg.innerText = 'Network error: ' + err.message;
        errorMsg.classList.remove('hidden');
    }
});

checkStatus();
