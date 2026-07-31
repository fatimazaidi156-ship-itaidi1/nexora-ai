import { plainToInstance } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsNumberString, IsOptional, IsString, validateSync } from 'class-validator';

enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

/**
 * Fails fast at boot (rather than at first use) if required production
 * secrets are missing or a placeholder default has been left in place.
 * Wired into ConfigModule.forRoot({ validate }) in app.module.ts.
 */
class EnvironmentVariables {
  @IsEnum(NodeEnv)
  @IsOptional()
  NODE_ENV: NodeEnv;

  @IsNumberString()
  @IsOptional()
  PORT: string;

  @IsString()
  @IsNotEmpty()
  DB_HOST: string;

  @IsString()
  @IsNotEmpty()
  JWT_ACCESS_SECRET: string;

  @IsString()
  @IsNotEmpty()
  JWT_REFRESH_SECRET: string;
}

const INSECURE_DEFAULTS = ['dev_access_secret', 'dev_refresh_secret', 'change_this_access_secret_in_production', 'change_this_refresh_secret_in_production'];

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, { enableImplicitConversion: true });
  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n${errors.toString()}`);
  }

  if (config.NODE_ENV === 'production') {
    const accessSecret = String(config.JWT_ACCESS_SECRET ?? '');
    const refreshSecret = String(config.JWT_REFRESH_SECRET ?? '');

    if (INSECURE_DEFAULTS.includes(accessSecret) || INSECURE_DEFAULTS.includes(refreshSecret)) {
      throw new Error(
        'Refusing to start in production with a default/placeholder JWT secret. ' +
          'Set JWT_ACCESS_SECRET and JWT_REFRESH_SECRET to unique, random values (e.g. `openssl rand -hex 32`).',
      );
    }

    if (accessSecret.length < 32 || refreshSecret.length < 32) {
      throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be at least 32 characters in production.');
    }

    if (!config.WEBHOOK_SIGNING_SECRET) {
      // eslint-disable-next-line no-console
      console.warn(
        '⚠️  WEBHOOK_SIGNING_SECRET is not set. Inbound call/chat webhooks will NOT be signature-verified in production.',
      );
    }
  }

  return validatedConfig;
}
