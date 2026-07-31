import { IsEmail, IsEnum, IsObject, IsOptional, IsString, IsUUID } from 'class-validator';
import { LeadSource } from '@common/enums/lead-source.enum';
import { UrgencyLevel } from '@common/enums/urgency-level.enum';

export class CreateLeadDto {
  @IsUUID()
  @IsOptional()
  tenantId?: string; // injected server-side from JWT/tenant context for staff-created leads

  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  phone?: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsUUID()
  @IsOptional()
  caseTypeId?: string;

  @IsString()
  @IsOptional()
  caseSummary?: string;

  @IsString()
  @IsOptional()
  jurisdiction?: string;

  @IsEnum(UrgencyLevel)
  @IsOptional()
  urgency?: UrgencyLevel;

  @IsEnum(LeadSource)
  source: LeadSource;

  @IsObject()
  @IsOptional()
  metadata?: Record<string, unknown>;
}
