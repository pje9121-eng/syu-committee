import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import type { AgendaContent } from '../../database/entities/agenda-item.entity';
import { AgendaStatus, AgendaType } from '../../common/enums';

export class CreateAgendaItemDto {
  @ApiProperty({ description: '소속 회의 ID' })
  @Type(() => Number)
  @IsInt()
  meetingId: number;

  @ApiPropertyOptional({ description: '소속 회의록 ID' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  minuteId?: number;

  @ApiPropertyOptional({ description: '제출 부서 ID' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  submittingDepartmentId?: number;

  @ApiProperty({ description: '안건 제목', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({
    description: '안건 담당 부서 ID 목록(다수 배정)',
    type: [Number],
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Type(() => Number)
  handlingDepartmentIds?: number[];

  @ApiPropertyOptional({ description: 'PDF 페이지 시작', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageFrom?: number;

  @ApiPropertyOptional({ description: 'PDF 페이지 종료', minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageTo?: number;

  // 직접 작성 안건용 필드
  @ApiPropertyOptional({ enum: AgendaType, default: AgendaType.FILE })
  @IsOptional()
  @IsEnum(AgendaType)
  type?: AgendaType;

  @ApiPropertyOptional({ enum: AgendaStatus, default: AgendaStatus.DRAFT })
  @IsOptional()
  @IsEnum(AgendaStatus)
  status?: AgendaStatus;

  @ApiPropertyOptional({ description: '안건 콘텐츠 JSON (직접 작성 시)' })
  @IsOptional()
  contentJson?: AgendaContent;

  @ApiPropertyOptional({ description: '안건 순서' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  orderNum?: number;
}
