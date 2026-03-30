import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { CreateAgendaItemDto } from './create-agenda-item.dto';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateAgendaItemDto extends PartialType(CreateAgendaItemDto) {
  @ApiPropertyOptional({ description: '수정결의 사유(수정결의안만)', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  amendmentReason?: string;
}




