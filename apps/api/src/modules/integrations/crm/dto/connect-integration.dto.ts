import { IsIn, IsObject, IsOptional } from 'class-validator';

export class ConnectIntegrationDto {
  @IsIn(['clio', 'hubspot', 'generic_webhook'])
  provider: 'clio' | 'hubspot' | 'generic_webhook';

  // Shape varies per provider: { accessToken, refreshToken } for OAuth-based
  // providers, { webhookUrl } for the generic webhook provider.
  @IsObject()
  @IsOptional()
  credentials?: Record<string, unknown>;
}
