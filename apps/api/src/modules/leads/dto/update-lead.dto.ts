import { IsEmail, IsEnum, IsObject, IsOptional, IsString, IsUUID } from 'class-validator';
import { LeadStatus } from '@common/enums/lead-status.enum';
import { UrgencyLevel } from '@common/enums/urgency-level.enum';

export class UpdateLeadDto {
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

  @IsEnum(LeadStatus)
  @IsOptional()
  status?: LeadStatus;

  @IsUUID()
  @IsOptional()
  assignedAttorneyId?: string;

  @IsObject()
  @IsOptional()
  metadata?: Record<string, unknown>;

  @IsString()
  @IsOptional()
  lostReason?: string;
}
