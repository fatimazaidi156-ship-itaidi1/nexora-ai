import { IsIn, IsNotEmpty, IsObject, IsOptional, IsString, IsUUID } from 'class-validator';

export class ScriptQuestionDto {
  id: string;
  prompt: string;
  field: string;
  required: boolean;
}

export class CreateScriptDto {
  @IsUUID()
  @IsOptional()
  caseTypeId?: string;

  @IsObject()
  @IsNotEmpty()
  scriptJson: {
    greeting: string;
    questions: ScriptQuestionDto[];
    closing: string;
    disclaimer: string;
  };
}

export class StartSessionDto {
  @IsIn(['voice', 'chat'])
  channel: 'voice' | 'chat';

  @IsString()
  @IsOptional()
  sourceId?: string;
}

export class ProcessTurnDto {
  @IsString()
  @IsNotEmpty()
  message: string;
}
