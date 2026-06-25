# MiminDesk

**Internal helpdesk for your support team — self-hosted, company-branded, with no monthly SaaS subscription.**

MiminDesk helps businesses handle support requests in a structured way: from incoming tickets and cross-department delegation to reports and data backups — all managed from a single workspace you deploy on your own server.

---

<img width="1918" height="1030" alt="light" src="https://github.com/user-attachments/assets/19b0630f-b3a2-4842-8363-7bc51686e17b" />
<img width="1918" height="1026" alt="dark" src="https://github.com/user-attachments/assets/c9b38edb-c607-4bb0-b539-00a6aaaeff74" />



## Who is it for?

| Role | Key benefits |
|------|----------------|
| **Business owner / IT manager** | Full control over data, company branding, backups, and system updates |
| **Head of department** | Ticket delegation, canned responses, team performance reports |
| **Agents & staff** | Centralized inbox, clear status, full conversation history |
| **Customers / end-users** | Simple portal to create tickets and track progress |

---

## Core business value

### One workspace for all support operations
Ticket dashboard with status summaries (Open, In Progress, Resolved), search, department filters, and priority — so your team never loses track of customer requests.

### Clean organizational structure
Manage **departments**, **roles**, and **per-user permissions**. Tickets can be delegated to the right team with a full audit trail.

### Your company branding
Your company name and identity appear in the sidebar, login pages, and across the workspace — not a generic label. Suitable for internal helpdesks and external support portals alike.

### Faster responses with canned replies
Ready-made reply templates help agents handle recurring tickets without typing from scratch.

### Reports for management decisions
Export ticket data to CSV with filters — monitor volume, status, and team workload.

### Backup & data recovery
Scheduled automatic backups (local, SFTP, FTP) with PostgreSQL database archives — operational data protection without daily manual work.

### App updates from the Admin Console
**Super Admins** can update the installation directly from the browser: pull the latest version from a Git repository, run `npm install`, rebuild CSS, and restart the server — no manual SSH required. [Learn about this feature →](docs/user/admin-update.html)

---

## Features at a glance

- Browser-based setup wizard (no coding required for initial installation)
- Full ticket management (create, reply, delegate, flag, audit)
- RBAC with default roles + custom roles
- New ticket & delegation notifications
- Admin Console: users, RBAC, departments, canned replies, config, backup, logs, **app update**
- Dark / light mode
- Self-hosted — your data stays on your infrastructure

---

## Documentation

Full guides are available in the [`docs/`](docs/index.html) folder:

| Guide | Contents | Link |
|-------|----------|------|
| **Users** | Installation, wizard, tickets, admin console, backup, auto-update | [docs/user/index.html](docs/user/index.html) |
| **Developers** | Production deployment, environment, database, API | [docs/developer/index.html](docs/developer/index.html) |
| **Contributors** | Architecture, modules, code patterns, contributing | [docs/contributor/index.html](docs/contributor/index.html) |

**Start here:** [docs/index.html](docs/index.html)

---

## Quick start

```bash
git clone https://github.com/Abdurozzaq/MiminDesk.git
cd MiminDesk
npm run install:app
# Configure .env (PostgreSQL + JWT_SECRET)
npm run dev
# Open http://localhost:3000 → follow the Setup Wizard
```

Installation details: [User installation guide](docs/user/installation.html) · [Developer installation guide](docs/developer/installation.html)

---

## License & support

MiminDesk is built as a self-hosted helpdesk for internal and external support operations. For technical questions and operational guidance, refer to the documentation above.
