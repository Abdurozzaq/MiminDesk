async function fetchProfile() {
    try {
        const res = await fetch('/api/auth/me');
        if (!res.ok) throw new Error('Unauthorized');
        const user = await res.json();
        window.currentUser = user;

        document.getElementById('prof-name').innerText = user.name;
        document.getElementById('prof-email').innerText = user.email;
        document.getElementById('prof-department').innerText = user.department || 'EXTERNAL CLIENT';
        document.getElementById('prof-role').innerText = user.role.toUpperCase();
        document.getElementById('prof-id').innerText = user.id;

        const avatarImg = document.getElementById('profile-avatar');
        const avatarPl = document.getElementById('avatar-placeholder');

        if (user.avatar_path) {
            avatarImg.src = user.avatar_path;
            avatarImg.classList.remove('hidden');
            avatarPl.classList.add('hidden');
        } else {
            avatarImg.classList.add('hidden');
            avatarPl.classList.remove('hidden');
            avatarPl.innerText = user.name.split(' ').map(n => n[0]).join('').substring(0, 2);
        }

        const permsContainer = document.getElementById('prof-permissions');
        permsContainer.innerHTML = '';

        if (user.permissions && user.permissions.length > 0) {
            user.permissions.forEach(p => {
                const badge = document.createElement('span');
                badge.className = 'text-[9px] px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-655 dark:text-slate-400 font-mono font-semibold tracking-wide shadow-sm';
                badge.innerText = p;
                permsContainer.appendChild(badge);
            });
        } else {
            permsContainer.innerHTML = '<span class="text-[10px] text-slate-455 italic">None</span>';
        }
    } catch (err) {
        window.location.href = '/login';
    }
}

let cropper = null;

        function triggerAvatarUpload() {
            document.getElementById('avatar-file-input').click();
        }

        function uploadAvatarFile(input) {
            if (input.files.length === 0) return;
            const file = input.files[0];
            const reader = new FileReader();

            reader.onload = function (e) {
                const modal = document.getElementById('crop-modal');
                const img = document.getElementById('crop-image');
                img.src = e.target.result;
                modal.classList.remove('hidden');

                if (cropper) {
                    cropper.destroy();
                }

                // Initialize Cropper.js
                cropper = new Cropper(img, {
                    aspectRatio: 1,
                    viewMode: 1,
                    autoCropArea: 0.85,
                    responsive: true,
                    background: false
                });
            };
            reader.readAsDataURL(file);
        }

        function closeCropModal() {
            document.getElementById('crop-modal').classList.add('hidden');
            if (cropper) {
                cropper.destroy();
                cropper = null;
            }
            document.getElementById('avatar-file-input').value = '';
        }

        async function submitCroppedAvatar() {
            if (!cropper) return;

            // Get cropped 256x256 pixel canvas
            const canvas = cropper.getCroppedCanvas({
                width: 256,
                height: 256
            });

            canvas.toBlob(async (blob) => {
                const formData = new FormData();
                formData.append('avatar', blob, 'avatar.png');

                try {
                    const res = await fetch('/api/auth/me/avatar', {
                        method: 'POST',
                        body: formData
                    });
                    const data = await res.json();
                    if (res.ok && data.success) {
                        closeCropModal();
                        await fetchProfile();
                    } else {
                        alert(data.error || 'Failed to upload cropped photo.');
                    }
                } catch (err) {
                    alert('Network error: ' + err.message);
                }
            }, 'image/png');
        }

async function boot() {
  await MiminShell.fetchMe();
  await MiminShell.loadCompanyName();
  await fetchProfile();
}

boot();
