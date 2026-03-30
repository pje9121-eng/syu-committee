import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional } from 'class-validator';
import { CreateMinuteAgendaItemDto } from './create-minute-agenda-item.dto';

export class UpdateMinuteAgendaItemDto extends PartialType(
  CreateMinuteAgendaItemDto,
) {
  @ApiPropertyOptional({ description: '안건 ID (기존 안건 수정 시 필수)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  id?: number;

  @ApiPropertyOptional({ description: '삭제 여부', default: false })
  @IsOptional()
  @IsBoolean()
  isDeleted?: boolean;
}

