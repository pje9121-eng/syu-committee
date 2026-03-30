import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsDate,
  IsEnum,
  IsOptional,
  IsNumber,
  MaxLength,
  MinLength,
  IsArray,
  ValidateNested,
  IsIn,
} from 'class-validator';
import { ParticipantRole } from '../../common/enums';

export class CreateMeetingParticipantDto {
  @ApiProperty({ description: '사용자 ID' })
  @IsNumber()
  userId: number;

  @ApiProperty({
    description: '참석자 역할',
    enum: ParticipantRole,
    default: ParticipantRole.MEMBER,
  })
  @IsEnum(ParticipantRole)
  role: ParticipantRole;
}

export class CreateMeetingDto {
  @ApiProperty({ description: '회의 제목', maxLength: 200 })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiProperty({ description: '위원회 ID' })
  @IsNumber()
  committeeId: number;

  @ApiPropertyOptional({ description: '회의 일시 (미입력 시 초안만 저장 가능)' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  scheduledAt?: Date;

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

  @ApiPropertyOptional({ description: '안건 제출 마감일' })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  agendaDeadline?: Date;

  @ApiPropertyOptional({ description: '회의 설명' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    description: '참석자 목록 (생성 시 생략 가능)',
    type: [CreateMeetingParticipantDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateMeetingParticipantDto)
  participants?: CreateMeetingParticipantDto[];

  @ApiPropertyOptional({
    description: 'draft: 초안 저장, open: 회의 개설(비활성 위원회는 불가)',
    enum: ['draft', 'open'],
  })
  @IsOptional()
  @IsIn(['draft', 'open'])
  initialStatus?: 'draft' | 'open';
}
