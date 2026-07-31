import { IsISO8601, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class BookAppointmentDto {
  @IsUUID()
  @IsNotEmpty()
  leadId: string;

  @IsUUID()
  @IsOptional()
  attorneyId?: string;

  @IsISO8601()
  startTime: string;

  @IsISO8601()
  endTime: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
