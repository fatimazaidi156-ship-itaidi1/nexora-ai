# AWS Infrastructure Skeleton

This folder is a starting point for a team implementing the AWS architecture
described in `DEPLOYMENT_GUIDE.md` §4 — it is intentionally NOT a turnkey
Terraform/CDK deployment, since VPC layout, tagging conventions, and
compliance requirements vary too much between organizations to hand over a
one-size-fits-all IaC file responsibly.

## Resource checklist (build in this order)

1. **VPC** — 2+ AZs, public subnets (ALB, NAT Gateway) + private subnets (ECS, RDS, ElastiCache)
2. **Security Groups**
   - `alb-sg`: inbound 443 from `0.0.0.0/0`
   - `ecs-tasks-sg`: inbound 3000 from `alb-sg` only
   - `rds-sg`: inbound 5432 from `ecs-tasks-sg` only
   - `redis-sg`: inbound 6379 from `ecs-tasks-sg` only
3. **RDS PostgreSQL 16** — Multi-AZ, private subnet group, automated backups enabled, `rds-sg`
4. **ElastiCache Redis 7** — private subnet group, `redis-sg`
5. **ECR repository** — `nexora-api` (see DEPLOYMENT_GUIDE.md §4.2 for push commands)
6. **Secrets Manager** — one secret per sensitive env var (or a single JSON
   secret with all of them), referenced by the ECS task definition rather
   than plaintext environment variables
7. **ECS Cluster + Fargate Service** — task definition running the ECR
   image, 2+ desired tasks, `ecs-tasks-sg`, health check `/api/v1/health`
8. **Application Load Balancer** — HTTPS listener (ACM cert for
   `api.yourdomain.com`), target group -> ECS service, `alb-sg`
9. **Route 53** — A/ALIAS record for `api.yourdomain.com` -> ALB
10. **Frontend** — either AWS Amplify Hosting (point at `apps/web`, simplest)
    or a second ECS service + target group running `apps/web/Dockerfile.prod`
11. **S3 + CloudFront** — for `apps/widget/widget.js` static hosting with CDN caching
12. **CloudWatch Log Group** — ECS task log driver `awslogs`, already-structured
    JSON output from Pino (see `apps/api/src/common/logging/logger.module.ts`)

## Suggested next step

If your team uses Terraform, start from AWS's own reference architectures for
"ECS Fargate + RDS + ALB" (widely published, e.g. in the Terraform AWS
provider's official examples) and layer the resource list above onto it,
rather than writing from scratch.
