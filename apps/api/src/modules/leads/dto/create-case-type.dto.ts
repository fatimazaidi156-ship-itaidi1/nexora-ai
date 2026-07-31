import { IsArray, IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class CreateCaseTypeDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsArray()
  @IsOptional()
  keywords?: string[];

  @IsInt()
  @Min(5)
  @IsOptional()
  defaultDurationMinutes?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
