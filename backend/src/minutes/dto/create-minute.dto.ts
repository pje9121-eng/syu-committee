import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { MinuteStatus } from '../../common/enums';
import { CreateMinuteAgendaItemDto } from './create-minute-agenda-item.dto';

export class CreateMinuteDto {
  @ApiProperty({ description: '위원회 ID' })
  @Transform(({ value }) => parseInt(value, 10))
  @IsInt()
  committeeId: number;

  @ApiProperty({ description: '회의 제목', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiProperty({ description: '회의 일자 (YYYY-MM-DD)' })
  @IsDateString()
  meetingDate: string;

  @ApiPropertyOptional({ description: '업로드된 PDF 경로 (파일 업로드 시 자동 생성)' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  pdfPath?: string;

  @ApiPropertyOptional({
    description: '업로드 수행자(사용자) ID',
  })
  @IsOptional()
  @Transform(({ value }) => (value ? parseInt(value, 10) : undefined))
  @IsInt()
  uploadedById?: number;

  @ApiPropertyOptional({
    description: '회의록 상태',
    enum: MinuteStatus,
  })
  @IsOptional()
  @IsEnum(MinuteStatus)
  status?: MinuteStatus;

  @ApiPropertyOptional({
    description: '회의록에 포함될 안건 리스트 (JSON 문자열 또는 배열)',
    type: CreateMinuteAgendaItemDto,
    isArray: true,
  })
  @IsOptional()
  @Transform(({ value }) => {
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return [];
      }
    }
    return value;
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateMinuteAgendaItemDto)
  agendaItems?: CreateMinuteAgendaItemDto[];
}
