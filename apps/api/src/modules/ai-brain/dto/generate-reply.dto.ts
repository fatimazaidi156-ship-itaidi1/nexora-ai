import { IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class GenerateReplyDto {
  @IsUUID()
  @IsNotEmpty()
  sessionId: string;

  @IsString()
  @IsOptional()
  contactKey?: string;

  @IsString()
  @IsNotEmpty()
  message: string;
}
