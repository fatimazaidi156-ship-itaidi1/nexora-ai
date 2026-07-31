import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { AUDIT_LOG_ACTION_KEY } from '@common/decorators/audit-log.decorator';
import { AuditLogsService } from './audit-logs.service';

/**
 * Applied globally in app.module.ts. Reads the @AuditLog('action.name')
 * metadata off the route handler; if present, writes an audit_logs row
 * AFTER the request completes successfully (never blocks the response,
 * never logs failed/rejected requests).
 */
@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const action = this.reflector.get<string>(AUDIT_LOG_ACTION_KEY, context.getHandler());

    if (!action) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const params = request.params ?? {};

    return next.handle().pipe(
      tap((result) => {
        const entityId = params.id ?? result?.id ?? null;

        this.auditLogsService
          .record({
            tenantId: user?.tenantId ?? null,
            actorId: user?.userId ?? null,
            actorRole: user?.role ?? null,
            action,
            entityId,
            ipAddress: request.ip ?? null,
          })
          .catch(() => {
            // Audit logging must never break the primary request flow.
          });
      }),
    );
  }
}
