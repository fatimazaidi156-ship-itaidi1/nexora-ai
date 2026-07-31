# Nexora AI — Deployment Guide

This guide covers every supported way to deploy Nexora AI to production:
Docker Compose (self-hosted), Vercel (frontend), Railway (backend), and AWS
(full infrastructure). Pick the path that matches your team's ops maturity —
most firms launching this product should start with **Railway + Vercel**
(section 3) and only move to AWS (section 4) once they need more control.

---

## 1. Prerequisites (all deployment paths)

- A PostgreSQL 16 database (managed or self-hosted)
- A Redis 7 instance (for future queue/cache use — provisioned but optional at launch)
- API keys for the providers you want live on day one:
  - **Required for the AI to work at all:** `CLAUDE_API_KEY` and/or `OPENAI_API_KEY`
  - **Required for booking:** Google Calendar OAuth credentials
  - **Required for CRM sync:** Clio/HubSpot OAuth credentials, or a generic webhook URL
  - **Required for notifications:** SendGrid API key, Twilio Account SID/Auth Token
  - **Required for billing:** Stripe secret key + webhook secret + 3 Price IDs
  - **Recommended:** Sentry DSN for error monitoring
- A domain name (e.g. `yourdomain.com` for the app, `api.yourdomain.com` for the API)

Generate strong secrets before deploying anywhere:
```bash
openssl rand -hex 32   # run twice — once for JWT_ACCESS_SECRET, once for JWT_REFRESH_SECRET
openssl rand -hex 32   # WEBHOOK_SIGNING_SECRET
```

---

## 2. Docker Compose (self-hosted, full control)

Use this for a VPS (DigitalOcean, Hetzner, Linode) or your own hardware.

```bash
# 1. Clone/copy the project onto your server
cd nexora-ai

# 2. Configure environment
cp apps/api/.env.production.example apps/api/.env
cp apps/web/.env.production.example apps/web/.env.production
# edit both files with real values (see section 6)

# 3. Point infra/nginx/nginx.conf at your real domain names
#    (replace every "yourdomain.com" occurrence)

# 4. Bring up the stack
docker compose -f docker-compose.prod.yml --env-file apps/api/.env up -d --build

# 5. Run migrations and seed the Super Admin
docker compose -f docker-compose.prod.yml exec api npm run migration:run
docker compose -f docker-compose.prod.yml exec api npm run seed

# 6. Issue real TLS certificates (first run only — certbot renews automatically after)
docker compose -f docker-compose.prod.yml run --rm certbot certonly \
  --webroot -w /var/www/certbot \
  -d yourdomain.com -d www.yourdomain.com -d api.yourdomain.com \
  --email you@yourdomain.com --agree-tos --no-eff-email
docker compose -f docker-compose.prod.yml restart nginx
```

This topology (see `docker-compose.prod.yml` and `infra/nginx/nginx.conf`):
- Nginx terminates TLS and reverse-proxies to `web` (Next.js) and `api` (NestJS)
- Postgres and Redis have **no published ports** — only reachable inside the Docker network
- `api` runs 2 replicas behind Nginx for basic redundancy
- Certbot auto-renews certificates every 12 hours (no-op unless due)

**Updating:** `git pull && docker compose -f docker-compose.prod.yml up -d --build`

---

## 3. Vercel (frontend) + Railway (backend) — recommended path

This is the fastest path from zero to a live URL, and what we recommend for
a firm's actual launch.

### 3.1 Backend on Railway

1. Create a new Railway project, add a **PostgreSQL** plugin and a **Redis** plugin.
2. Add a new service from your GitHub repo, root directory `apps/api`.
3. Railway auto-detects `apps/api/railway.json` and builds via the production
   Dockerfile. (Prefer Nixpacks instead? Delete `railway.json` — `nixpacks.toml`
   is picked up automatically and runs migrations on every deploy.)
4. Set all environment variables from `apps/api/.env.production.example` in
   the Railway service's Variables tab (use Railway's Postgres/Redis
   reference variables for `DB_HOST`, `REDIS_HOST`, etc. instead of hardcoding).
5. Set `CORS_ORIGIN` to your Vercel frontend URL once you have it.
6. Deploy. Railway gives you a `*.up.railway.app` URL — add a custom domain
   (`api.yourdomain.com`) under Settings → Networking; Railway issues the
   TLS certificate automatically.
7. Run the seed script once via Railway's shell (`railway run npm run seed`).

### 3.2 Frontend on Vercel

1. Import the repo into Vercel, set the project root to `apps/web`.
2. Vercel auto-detects Next.js — no config needed beyond `apps/web/vercel.json`
   (already included, sets basic security headers).
3. Set `NEXT_PUBLIC_API_BASE=https://api.yourdomain.com/api/v1` as an
   environment variable.
4. Add `NEXT_PUBLIC_SENTRY_DSN` if using Sentry.
5. Deploy. Add your custom domain (`yourdomain.com`) under Project → Domains
   — Vercel issues the TLS certificate automatically.

### 3.3 CI/CD

`.github/workflows/ci.yml` runs lint/test/build on every push and PR.
`.github/workflows/deploy-railway.yml` and `deploy-vercel.yml` auto-deploy on
push to `main` once CI passes. Add these repo secrets:
- `RAILWAY_TOKEN` (Railway → Project Settings → Tokens)
- `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` (run `vercel link`
  once locally inside `apps/web` to get the org/project IDs)

---

## 4. AWS (full infrastructure control)

For firms/partners who need AWS specifically (compliance, existing AWS
spend commitments, etc). This is a written architecture + step guide rather
than one-command Terraform — treat `infra/aws/` as a starting skeleton to
adapt to your account, not a turnkey deploy.

### 4.1 Recommended architecture

```
                        ┌─────────────────┐
  Route 53 (DNS) ──────▶│   CloudFront     │──── yourdomain.com (frontend)
                        │  (or Amplify)    │
                        └─────────────────┘
                                │
                        ┌─────────────────┐
  Route 53 (DNS) ──────▶│  ALB (HTTPS,     │──── api.yourdomain.com
                        │  ACM cert)       │
                        └────────┬────────┘
                                 │
                        ┌────────▼────────┐
                        │  ECS Fargate     │  <- runs apps/api/Dockerfile.prod
                        │  (2+ tasks)      │
                        └────────┬────────┘
                                 │
                ┌────────────────┼────────────────┐
                ▼                ▼                ▼
        RDS PostgreSQL   ElastiCache Redis   S3 (file uploads,
        (Multi-AZ)       (cache/queue)        widget.js hosting)
```

### 4.2 Step-by-step

1. **Networking:** VPC with public subnets (ALB) and private subnets (ECS
   tasks, RDS, ElastiCache). NAT gateway for outbound (LLM/Stripe/Twilio API calls).
2. **Database:** RDS PostgreSQL 16, Multi-AZ for production, in a private
   subnet. Security group allows inbound 5432 only from the ECS task security group.
3. **Cache:** ElastiCache Redis, same private-subnet pattern.
4. **Container registry:** push `apps/api/Dockerfile.prod` to ECR:
   ```bash
   aws ecr create-repository --repository-name nexora-api
   docker build -f apps/api/Dockerfile.prod -t nexora-api apps/api
   docker tag nexora-api:latest <account>.dkr.ecr.<region>.amazonaws.com/nexora-api:latest
   docker push <account>.dkr.ecr.<region>.amazonaws.com/nexora-api:latest
   ```
5. **ECS Fargate:** task definition running the pushed image, environment
   variables sourced from **AWS Secrets Manager** (not plaintext task-def
   env vars) — this is the natural home for the KMS-backed credential
   encryption noted in `CHANGELOG.md` item 2.
6. **ALB:** HTTPS listener with an ACM certificate for `api.yourdomain.com`,
   target group pointing at the ECS service, health check path `/api/v1/health`.
7. **Migrations:** run as a one-off ECS task (`npm run migration:run`) as
   part of your deploy pipeline, before rolling the new task definition.
8. **Frontend:** either (a) AWS Amplify Hosting pointed at `apps/web` (simplest,
   closest to the Vercel experience), or (b) build with `output: 'standalone'`,
   containerize with `apps/web/Dockerfile.prod`, and run on ECS Fargate behind
   the same ALB with a separate target group + path/host routing.
9. **Static assets (widget.js):** upload `apps/widget/widget.js` to an S3
   bucket with CloudFront in front for CDN caching — see `apps/widget/README.md`.
10. **Monitoring:** CloudWatch Logs for ECS task stdout (already JSON via Pino
    — see `apps/api/src/common/logging/logger.module.ts` — trivially parseable
    by CloudWatch Logs Insights). Add Sentry DSN as usual for error tracking.

### 4.3 What's provided vs. what you'll need to write

- **Provided:** production Dockerfiles, health-check endpoint, structured
  JSON logging ready for CloudWatch, migration scripts, this architecture diagram.
- **Not provided (needs your team's Terraform/CDK):** actual VPC/subnet/
  security-group/ECS-task-definition/RDS resource definitions — these vary
  too much by account structure, existing tagging conventions, and compliance
  requirements to responsibly hand you a one-size-fits-all IaC file. `infra/aws/`
  contains a skeleton `README.md` with the resource list to start from.

---

## 5. HTTPS — summary across all paths

| Deployment | How TLS is handled |
|---|---|
| Docker Compose | Nginx + certbot (Let's Encrypt), auto-renewing — see section 2 |
| Vercel | Automatic, zero-config |
| Railway | Automatic on custom domains, zero-config |
| AWS | ACM certificate on the ALB (backend) + CloudFront/Amplify (frontend) |

**Never run this product over plain HTTP in production** — JWTs, Stripe
webhook payloads, and client PII all transit the API and must be encrypted
in transit per the security architecture in the original SRS.

---

## 6. Environment variables reference

See `apps/api/.env.production.example` and `apps/web/.env.production.example`
for the full annotated list. Set every value as a **platform secret**
(Railway Variables, Vercel Environment Variables, AWS Secrets Manager) —
never commit a filled-in `.env` file.

---

## 7. Post-deploy checklist

- [ ] `GET https://api.yourdomain.com/api/v1/health` returns `{"status":"ok","database":"up"}`
- [ ] Sign up a test firm at `https://yourdomain.com/signup`
- [ ] Log in, check `/settings` — the Integration Status panel should show
      `database`, `authentication` connected; others depend on which
      provider keys you've set
- [ ] Send a test chat via `/chat` (paste your test firm's tenant ID)
- [ ] If Twilio is configured: call your Twilio number, confirm the AI answers
- [ ] If Stripe is configured: complete a test checkout with a
      [Stripe test card](https://stripe.com/docs/testing), confirm the
      webhook updates `/billing/subscription`
- [ ] Confirm Sentry is receiving events (trigger a deliberate error, check the Sentry dashboard)
- [ ] Confirm structured logs are flowing to your log aggregator

See `DEMO_GUIDE.md` for a full end-to-end walkthrough script once the above passes.
