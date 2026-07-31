import { IsEnum, IsOptional, IsString, IsUUID } from 'class-validator';
import { HandoffReason } from '@common/enums/handoff-reason.enum';

export class CreateHandoffDto {
  @IsUUID()
  @IsOptional()
  sessionId?: string;

  @IsUUID()
  @IsOptional()
  chatId?: string;

  @IsUUID()
  @IsOptional()
  callId?: string;

  @IsEnum(HandoffReason)
  reason: HandoffReason;

  @IsString()
  @IsOptional()
  context?: string;
}
