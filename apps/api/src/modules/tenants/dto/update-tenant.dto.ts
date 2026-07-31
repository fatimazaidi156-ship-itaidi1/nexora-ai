import { IsEmail, IsEnum, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { TenantStatus } from '@common/enums/tenant-status.enum';

export class UpdateTenantDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @IsString()
  @IsOptional()
  planType?: string;

  @IsString()
  @IsOptional()
  timezone?: string;

  @IsObject()
  @IsOptional()
  businessHours?: Record<string, { open: string; close: string; closed?: boolean }>;

  @IsString()
  @IsOptional()
  logoUrl?: string;

  @IsEmail()
  @IsOptional()
  contactEmail?: string;

  @IsString()
  @IsOptional()
  contactPhone?: string;

  @IsEnum(TenantStatus)
  @IsOptional()
  status?: TenantStatus;
}
