async function loadBrand() {
    try {
        const res = await fetch('/api/wizard/config');
        const config = await res.json();
        if (config.companyName) {
            const mobile = document.getElementById('brand-name-mobile');
            if (mobile) mobile.innerText = config.companyName;
        }
    } catch (e) {}
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    document.getElementById('error-msg').classList.add('hidden');

    const payload = {
        email: document.getElementById('email').value,
        password: document.getElementById('password').value
    };

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.success) {
            if (data.user.role === 'Super Admin' || data.user.role === 'admin') {
                window.location.href = '/admin';
            } else {
                window.location.href = '/tickets';
            }
        } else {
            const errorMsg = document.getElementById('error-msg');
            errorMsg.innerText = data.error || 'Login failed.';
            errorMsg.classList.remove('hidden');
        }
    } catch (err) {
        const errorMsg = document.getElementById('error-msg');
        errorMsg.innerText = 'Network error: ' + err.message;
        errorMsg.classList.remove('hidden');
    }
});

loadBrand();
