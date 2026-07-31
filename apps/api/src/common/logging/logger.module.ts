import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';
import { randomUUID } from 'crypto';

/**
 * Structured JSON logging via Pino (Logging requirement). Every request
 * gets a correlation ID (`x-request-id`, generated if the client/load
 * balancer didn't supply one) attached to every log line for that request,
 * which is essential for tracing a single call/chat session across
 * CallsService -> ConversationFlowService -> SystemPromptEngineService ->
 * AiRouterService in production logs.
 *
 * In development, logs pretty-print to the console. In production, they're
 * emitted as JSON — ready to ship to CloudWatch, Datadog, or any log
 * aggregator that ingests JSON lines (see DEPLOYMENT_GUIDE.md).
 */
@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isProd = config.get<string>('nodeEnv') === 'production';
        const pretty = config.get<boolean>('logging.pretty') ?? !isProd;

        return {
          pinoHttp: {
            level: config.get<string>('logging.level') ?? 'info',
            genReqId: (req: any) => req.headers['x-request-id'] || randomUUID(),
            transport: pretty
              ? { target: 'pino-pretty', options: { colorize: true, singleLine: true } }
              : undefined,
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                'req.body.password',
                'req.body.adminPassword',
                'req.body.currentPassword',
                'req.body.newPassword',
              ],
              censor: '[REDACTED]',
            },
            customProps: (req: any) => ({ tenantId: req.user?.tenantId ?? req.tenantContext?.tenantId ?? null }),
          },
        };
      },
    }),
  ],
  exports: [PinoLoggerModule],
})
export class LoggerModule {}
