import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import configuration from '@config/configuration';
import { validate } from '@config/env.validation';

// Module 1
import { AuthModule } from '@modules/auth/auth.module';
import { UsersModule } from '@modules/users/users.module';
import { TenantsModule } from '@modules/tenants/tenants.module';
import { HealthModule } from '@modules/health/health.module';

// Module 2
import { LeadsModule } from '@modules/leads/leads.module';
import { CallsModule } from '@modules/calls/calls.module';
import { ChatsModule } from '@modules/chats/chats.module';
import { AppointmentsModule } from '@modules/appointments/appointments.module';
import { AiEngineModule } from '@modules/ai-engine/ai-engine.module';
import { NotificationsModule } from '@modules/notifications/notifications.module';
import { CrmModule } from '@modules/integrations/crm/crm.module';
import { GoogleCalendarModule } from '@modules/integrations/google-calendar/google-calendar.module';
import { AnalyticsModule } from '@modules/analytics/analytics.module';
import { AuditLogsModule } from '@modules/audit-logs/audit-logs.module';
import { AiBrainModule } from '@modules/ai-brain/ai-brain.module';
import { SystemModule } from '@modules/system/system.module';
import { BillingModule } from '@modules/billing/billing.module';
import { PortalModule } from '@modules/portal/portal.module';

import { JwtAuthGuard } from '@common/guards/jwt-auth.guard';
import { HttpExceptionFilter } from '@common/filters/http-exception.filter';
import { LoggingInterceptor } from '@common/interceptors/logging.interceptor';
import { TransformInterceptor } from '@common/interceptors/transform.interceptor';
import { TenantMiddleware } from '@common/middleware/tenant.middleware';
import { AuditLogInterceptor } from '@modules/audit-logs/audit-logs.interceptor';
import { LoggerModule } from '@common/logging/logger.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate,
    }),

    LoggerModule,

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('database.host'),
        port: config.get<number>('database.port'),
        username: config.get<string>('database.username'),
        password: config.get<string>('database.password'),
        database: config.get<string>('database.name'),
        synchronize: config.get<boolean>('database.synchronize'),
        logging: config.get<boolean>('database.logging'),
        ssl: config.get<boolean>('database.ssl') ? { rejectUnauthorized: false } : false,
        autoLoadEntities: true,
      }),
    }),

    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        throttlers: [
          {
            ttl: (config.get<number>('throttle.ttl') ?? 60) * 1000,
            limit: config.get<number>('throttle.limit') ?? 100,
          },
        ],
      }),
    }),

    // Module 1 — Foundation
    HealthModule,
    AuditLogsModule, // @Global() — must load before modules that use @AuditLog()
    AuthModule,
    UsersModule,
    TenantsModule,

    // Module 2 — Lead Management System
    LeadsModule,
    NotificationsModule,
    GoogleCalendarModule,
    CrmModule,
    AiEngineModule,
    CallsModule,
    ChatsModule,
    AppointmentsModule,
    AnalyticsModule,

    // Module 3 — AI Brain
    AiBrainModule,

    // Module 4 — Integration
    SystemModule,

    // Module 5 — Production Release
    BillingModule,
    PortalModule,
  ],
  providers: [
    // Order matters: JwtAuthGuard runs first (authentication),
    // then ThrottlerGuard, then any route-level RolesGuard (authorization).
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: AuditLogInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TenantMiddleware).forRoutes('*');
  }
}
