# MiminDesk

**Helpdesk internal untuk tim support Anda — self-hosted, siap branding perusahaan, tanpa langganan SaaS bulanan.**

MiminDesk membantu bisnis menangani permintaan support secara terstruktur: dari tiket masuk, delegasi antar departemen, hingga laporan dan backup data — semuanya dikelola dari satu workspace yang bisa dipasang di server Anda sendiri.

---

## Untuk siapa?

| Peran | Manfaat utama |
|-------|----------------|
| **Pemilik bisnis / IT Manager** | Kendali penuh atas data, branding perusahaan, backup, dan pembaruan sistem |
| **Head of Department** | Delegasi tiket, canned response, laporan performa tim |
| **Agent & Staff** | Inbox terpusat, status jelas, riwayat percakapan lengkap |
| **Customer / End-user** | Portal sederhana untuk buat tiket dan pantau progress |

---

## Nilai bisnis utama

### Satu workspace untuk seluruh operasi support
Dashboard tiket dengan ringkasan status (Open, In Progress, Resolved), pencarian, filter departemen, dan prioritas — agar tim tidak kehilangan track permintaan pelanggan.

### Struktur organisasi yang rapi
Kelola **departemen**, **role**, dan **hak akses** per pengguna. Tiket bisa didelegasikan ke tim yang tepat dengan audit trail lengkap.

### Branding perusahaan Anda
Nama dan identitas perusahaan tampil di sidebar, halaman login, dan seluruh workspace — bukan label generik. Cocok untuk helpdesk internal maupun portal support eksternal.

### Respons lebih cepat dengan canned response
Template balasan siap pakai mempercepat agent menangani tiket berulang tanpa mengetik dari nol.

### Laporan untuk keputusan manajemen
Ekspor data tiket ke CSV dengan filter — pantau volume, status, dan beban kerja tim.

### Backup & pemulihan data
Jadwal backup otomatis (lokal, SFTP, FTP) dengan arsip database PostgreSQL — perlindungan data operasional tanpa proses manual setiap hari.

### Pembaruan aplikasi dari Admin Console
**Super Admin** dapat memperbarui instalasi langsung dari browser: tarik versi terbaru dari repository Git, jalankan `npm install`, rebuild CSS, dan restart server — tanpa SSH manual. [Pelajari fitur ini →](docs/user/admin-update.html)

---

## Fitur dalam satu pandangan

- Setup wizard via browser (tanpa coding untuk instalasi awal)
- Manajemen tiket lengkap (buat, balas, delegasi, flag, audit)
- RBAC dengan role default + custom role
- Notifikasi tiket baru & delegasi
- Admin Console: users, RBAC, departemen, canned reply, config, backup, logs, **app update**
- Dark / light mode
- Self-hosted — data tetap di infrastruktur Anda

---

## Dokumentasi

Panduan lengkap tersedia di folder [`docs/`](docs/index.html):

| Panduan | Isi | Link |
|---------|-----|------|
| **Pengguna** | Instalasi, wizard, tiket, admin console, backup, auto-update | [docs/user/index.html](docs/user/index.html) |
| **Developer** | Deploy production, environment, database, API | [docs/developer/index.html](docs/developer/index.html) |
| **Kontributor** | Arsitektur, modul, pola kode, kontribusi | [docs/contributor/index.html](docs/contributor/index.html) |

**Mulai dari sini:** [docs/index.html](docs/index.html)

---

## Mulai cepat

```bash
git clone https://github.com/Abdurozzaq/MiminDesk.git
cd MiminDesk
npm run install:app
# Atur .env (PostgreSQL + JWT_SECRET)
npm run dev
# Buka http://localhost:3000 → ikuti Setup Wizard
```

Detail instalasi: [Panduan Instalasi Pengguna](docs/user/installation.html) · [Panduan Developer](docs/developer/installation.html)

---

## Lisensi & dukungan

MiminDesk dikembangkan sebagai sistem helpdesk self-hosted untuk kebutuhan operasional support internal dan eksternal. Untuk pertanyaan teknis dan panduan operasional, rujuk dokumentasi di atas.
