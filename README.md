# Nexora AI — Law Firm AI Receptionist

Production backend + frontend for Nexora AI, a multi-tenant AI receptionist
platform for law firms. Built module-by-module across five phases —
this is the final, production-ready release.

## Module Roadmap

- ✅ **Module 1 — Foundation, Database, Authentication**
- ✅ **Module 2 — Lead Management System**
- ✅ **Module 3 — The Complete AI Brain**
- ✅ **Module 4 — Integration Module + Full Frontend**
- ✅ **Module 5 — Production Release** (this delivery)

## What's in this release

| Area | Where |
|---|---|
| Backend API (NestJS + PostgreSQL) | `apps/api` |
| Frontend (Next.js + Tailwind) | `apps/web` |
| Embeddable AI Chat Widget | `apps/widget` |
| AI Brain admin dashboard (static) | `apps/admin-ui` |
| Docker / Nginx / TLS | `docker-compose.prod.yml`, `infra/nginx/` |
| AWS deployment skeleton | `infra/aws/` |
| CI/CD | `.github/workflows/` |

## Documentation index

| Document | Purpose |
|---|---|
| `apps/api/README.md` | Backend setup, architecture, full endpoint reference |
| `apps/web/README.md` | Frontend setup and page reference |
| `apps/admin-ui/README.md` | AI Brain admin dashboard |
| `apps/widget/README.md` | Embeddable chat widget integration |
| `DEPLOYMENT_GUIDE.md` | Docker / Vercel / Railway / AWS deployment, HTTPS, env vars |
| `DEMO_GUIDE.md` | Click-by-click product walkthrough |
| `SALES_DEMO_GUIDE.md` | Sales framing, objection handling, talking points |
| `CHANGELOG.md` | What was fixed in Module 5, and what's honestly still open |

## Running the whole stack locally

```bash
# 1. Backend (API + Postgres + Redis)
cp apps/api/.env.example apps/api/.env
docker compose up --build
docker compose exec api npm run migration:run
docker compose exec api npm run seed   # creates the Super Admin

# 2. Frontend
cd apps/web
cp .env.local.example .env.local
npm install && npm run dev

# 3. (Optional) AI Brain admin dashboard
npx serve apps/admin-ui

# 4. (Optional) Widget demo
npx serve apps/widget
```

Then visit the frontend, sign up a firm at `/signup`, and you have a fully
connected application: AI Brain ↔ Lead Management ↔ Calendar ↔ CRM ↔
Notifications ↔ Billing ↔ Analytics ↔ Dashboard — all wired together and
observable via the Settings page's live Integration Status panel.

**Ready to deploy for real?** Start with `DEPLOYMENT_GUIDE.md`.
**Ready to demo to a law firm?** Start with `DEMO_GUIDE.md` and `SALES_DEMO_GUIDE.md`.
