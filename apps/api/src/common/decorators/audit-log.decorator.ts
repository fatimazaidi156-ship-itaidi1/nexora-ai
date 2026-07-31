import { SetMetadata } from '@nestjs/common';

export const AUDIT_LOG_ACTION_KEY = 'auditLogAction';

/**
 * Usage: @AuditLog('lead.create') above a controller method.
 * Picked up by AuditLogInterceptor (applied globally) to automatically
 * write an audit_logs row whenever the decorated route completes successfully.
 */
export const AuditLog = (action: string) => SetMetadata(AUDIT_LOG_ACTION_KEY, action);
