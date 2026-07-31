import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

export interface TenantScopedRequest extends Request {
  tenantContext?: {
    tenantId: string | null;
    source: 'jwt' | 'header' | 'none';
  };
}

/**
 * Resolves a tenant context for the request BEFORE guards/controllers run.
 * - Primary source of truth: the authenticated user's JWT (attached later by JwtStrategy).
 * - Fallback: an `x-tenant-id` header, useful for pre-auth / public widget endpoints
 *   (e.g. the future public chat-widget API in Module 2) that must resolve a tenant
 *   without a logged-in user.
 *
 * This middleware does NOT enforce access control by itself — RolesGuard and
 * service-layer tenantId filtering handle authorization. It only makes the
 * tenant identifier consistently available on `req.tenantContext`.
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: TenantScopedRequest, res: Response, next: NextFunction) {
    const headerTenantId = req.headers['x-tenant-id'] as string | undefined;

    if (headerTenantId) {
      req.tenantContext = { tenantId: headerTenantId, source: 'header' };
    } else {
      req.tenantContext = { tenantId: null, source: 'none' };
    }

    next();
  }
}
