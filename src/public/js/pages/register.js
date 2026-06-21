async function loadBrand() {
    try {
        const res = await fetch('/api/wizard/config');
        const config = await res.json();
        if (config.companyName) {
            document.getElementById('brand-name-display').innerText = config.companyName;
            document.getElementById('brand-name-mobile').innerText = config.companyName;
        }
    } catch (e) {}
}

document.getElementById('register-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    document.getElementById('error-msg').classList.add('hidden');

    const payload = {
        name: document.getElementById('name').value,
        email: document.getElementById('email').value,
        password: document.getElementById('password').value
    };

    try {
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (data.success) {
            window.location.href = '/tickets';
        } else {
            const errorMsg = document.getElementById('error-msg');
            errorMsg.innerText = data.error || 'Registration failed.';
            errorMsg.classList.remove('hidden');
        }
    } catch (err) {
        const errorMsg = document.getElementById('error-msg');
        errorMsg.innerText = 'Network error: ' + err.message;
        errorMsg.classList.remove('hidden');
    }
});

loadBrand();
