import { IsArray, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreatePromptTemplateDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  template: string;

  @IsArray()
  @IsOptional()
  variables?: string[];

  @IsString()
  @IsOptional()
  language?: string;
}
