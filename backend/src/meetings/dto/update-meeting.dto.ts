import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsString,
  IsDate,
  IsEnum,
  IsOptional,
  MaxLength,
  MinLength,
  IsArray,
  ValidateNested,
  ValidateIf,
} from 'class-validator';
import { MeetingStatus } from '../../common/enums';
import { CreateMeetingParticipantDto } from './create-meeting.dto';

export class UpdateMeetingDto {
  @ApiPropertyOptional({ description: '회의 제목', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ description: '회의 일시 (null 이면 일정 미정)' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === null || value === '') return null;
    if (value === undefined) return undefined;
    return value instanceof Date ? value : new Date(value);
  })
  @ValidateIf((_, v) => v != null)
  @IsDate()
  scheduledAt?: Date | null;

  @ApiPropertyOptional({ description: '회의 장소', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Zoom 링크', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  zoomLink?: string;

  @ApiPropertyOptional({ description: '안건 제출 마감일 (null 이면 미정)' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === null || value === '') return null;
    if (value === undefined) return undefined;
    return value instanceof Date ? value : new Date(value);
  })
  @ValidateIf((_, v) => v != null)
  @IsDate()
  agendaDeadline?: Date | null;

  @ApiPropertyOptional({ description: '회의 설명' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: '회의 상태',
    enum: MeetingStatus,
  })
  @IsOptional()
  @IsEnum(MeetingStatus)
  status?: MeetingStatus;

  @ApiPropertyOptional({
    description: '참석자 목록 (전체 교체)',
    type: [CreateMeetingParticipantDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateMeetingParticipantDto)
  participants?: CreateMeetingParticipantDto[];
}
