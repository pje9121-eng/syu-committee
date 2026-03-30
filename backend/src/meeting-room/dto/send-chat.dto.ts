import { IsString, MaxLength, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendChatDto {
  @ApiProperty({ description: '메시지 내용 (최대 2000자)' })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  message: string;
}
