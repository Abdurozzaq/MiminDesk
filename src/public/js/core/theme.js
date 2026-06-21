window.MiminTheme = {
    updateToggleText() {
        const btn = document.getElementById('theme-toggle');
        if (!btn) return;
        const isDark = document.documentElement.classList.contains('dark');
        btn.innerText = isDark ? '☀ Light' : '🌙 Dark';
    },

    init() {
        this.updateToggleText();
    },

    toggle() {
        if (document.documentElement.classList.contains('dark')) {
            document.documentElement.classList.remove('dark');
            localStorage.theme = 'light';
        } else {
            document.documentElement.classList.add('dark');
            localStorage.theme = 'dark';
        }
        this.updateToggleText();
        if (typeof window.onThemeChanged === 'function') {
            window.onThemeChanged();
        }
    }
};

function toggleTheme() {
    MiminTheme.toggle();
}

document.addEventListener('DOMContentLoaded', () => MiminTheme.init());
