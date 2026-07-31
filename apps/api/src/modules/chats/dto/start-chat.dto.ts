import { IsIn, IsOptional, IsString } from 'class-validator';

export class StartChatDto {
  @IsString()
  visitorId: string;

  @IsIn(['web_widget', 'sms'])
  @IsOptional()
  channel?: 'web_widget' | 'sms';
}
