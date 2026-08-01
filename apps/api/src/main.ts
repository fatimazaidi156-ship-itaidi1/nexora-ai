import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe, Logger } from '@nestjs/common';
import { Logger as PinoLogger } from 'nestjs-pino';
import helmet from 'helmet';
import * as express from 'express';
import * as Sentry from '@sentry/node';
import { AppModule } from './app.module';

async function bootstrap() {
  // bodyParser: false — we wire body parsers manually below so the Stripe
  // webhook route can receive the raw, unparsed request body (required for
  // signature verification) while every other route still gets normal JSON
  // parsing.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    bufferLogs: true,
  });

  app.useLogger(app.get(PinoLogger));

  const configService = app.get(ConfigService);
  const apiPrefix = configService.get<string>('apiPrefix') ?? 'api/v1';
  const nodeEnv = configService.get<string>('nodeEnv') ?? 'development';

  // --- Error monitoring (Sentry) ---
  const sentryDsn = configService.get<string>('sentry.dsn');
  if (sentryDsn) {
    Sentry.init({
      dsn: sentryDsn,
      environment: nodeEnv,
      tracesSampleRate: nodeEnv === 'production' ? 0.1 : 1.0,
    });
    Logger.log('Sentry error monitoring initialized', 'Bootstrap');
  }

  // --- Trust the reverse proxy (Nginx/Railway/Vercel/ALB) for correct
  // client IPs and secure-cookie detection behind TLS termination ---
  app.set('trust proxy', 1);

  // --- Security headers ---
  app.use(
    helmet({
      contentSecurityPolicy:
        nodeEnv === 'production'
          ? {
              directives: {
                defaultSrc: ["'self'"],
                connectSrc: ["'self'"],
                imgSrc: ["'self'", 'data:'],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'", "'unsafe-inline'"],
                objectSrc: ["'none'"],
                frameAncestors: ["'none'"],
              },
            }
          : false, // relaxed in dev so Swagger/tools aren't fighting CSP
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // widget.js is loaded cross-origin by design
    }),
  );

  // --- Body parsing: raw for the Stripe webhook (signature verification
  // needs the exact bytes), JSON everywhere else ---
  app.use(`/${apiPrefix}/billing/webhook`, express.raw({ type: 'application/json' }));
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.enableCors({
    origin: configService.get<string>('corsOrigin'),
    credentials: true,
  });

  app.setGlobalPrefix(apiPrefix);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strips properties not defined in the DTO
      forbidNonWhitelisted: true,
      transform: true,
      errorHttpStatusCode: 422,
    }),
  );

  // Graceful shutdown — lets in-flight requests and DB connections close
  // cleanly on SIGTERM (important on Railway/ECS/k8s during deploys).
  app.enableShutdownHooks();

  const port = configService.get<number>('port') ?? 3000;
  await app.listen(process.env.PORT || 3000, '0.0.0.0');

  Logger.log(`🚀 Nexora AI API running on port ${port} [${nodeEnv}] — prefix /${apiPrefix}`, 'Bootstrap');
}

bootstrap();
