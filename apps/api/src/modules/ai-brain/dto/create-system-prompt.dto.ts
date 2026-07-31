import { IsInt, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateSystemPromptDto {
  @IsString()
  @IsNotEmpty()
  key: string;

  @IsString()
  @IsNotEmpty()
  content: string;

  @IsString()
  @IsOptional()
  changeNotes?: string;
}

export class PublishPromptDto {
  @IsString()
  @IsNotEmpty()
  key: string;

  @IsInt()
  version: number;
}
