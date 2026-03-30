import {
  ApiPropertyOptional,
  OmitType,
  PartialType,
} from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, ValidateNested } from 'class-validator';
import { CreateMinuteDto } from './create-minute.dto';
import { UpdateMinuteAgendaItemDto } from './update-minute-agenda-item.dto';

export class UpdateMinuteDto extends PartialType(
  OmitType(CreateMinuteDto, ['agendaItems'] as const),
) {
  @ApiPropertyOptional({
    description: '회의록 안건 업데이트 목록',
    type: UpdateMinuteAgendaItemDto,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateMinuteAgendaItemDto)
  agendaItems?: UpdateMinuteAgendaItemDto[];
}
