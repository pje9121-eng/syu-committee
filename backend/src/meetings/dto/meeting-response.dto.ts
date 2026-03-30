import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  MeetingStatus,
  ParticipantRole,
  AttendanceStatus,
} from '../../common/enums';

export class MeetingParticipantResponseDto {
  @ApiProperty()
  @Expose()
  id: number;

  @ApiProperty({ description: '사용자 ID' })
  @Expose()
  userId: number;

  @ApiPropertyOptional({ description: '사용자 이름' })
  @Expose()
  userName?: string;

  @ApiPropertyOptional({ description: '사용자 이메일' })
  @Expose()
  userEmail?: string;

  @ApiProperty({ enum: ParticipantRole })
  @Expose()
  role: ParticipantRole;

  @ApiProperty({ enum: AttendanceStatus })
  @Expose()
  attendanceStatus: AttendanceStatus;

  @ApiPropertyOptional()
  @Expose()
  comment?: string;
}

export class MeetingResponseDto {
  @ApiProperty()
  @Expose()
  id: number;

  @ApiProperty()
  @Expose()
  title: string;

  @ApiProperty()
  @Expose()
  committeeId: number;

  @ApiPropertyOptional()
  @Expose()
  committeeName?: string;

  @ApiPropertyOptional({ description: '회의 일시 (초안은 미정일 수 있음)' })
  @Expose()
  @Type(() => Date)
  scheduledAt?: Date | null;

  @ApiPropertyOptional()
  @Expose()
  location?: string;

  @ApiPropertyOptional()
  @Expose()
  zoomLink?: string;

  @ApiPropertyOptional({ description: '안건 마감 (미정 시 null)' })
  @Expose()
  @Type(() => Date)
  agendaDeadline?: Date | null;

  @ApiProperty({ enum: MeetingStatus })
  @Expose()
  status: MeetingStatus;

  @ApiProperty()
  @Expose()
  createdById: number;

  @ApiPropertyOptional()
  @Expose()
  createdByName?: string;

  @ApiPropertyOptional()
  @Expose()
  description?: string;

  @ApiProperty({ type: [MeetingParticipantResponseDto] })
  @Expose()
  @Type(() => MeetingParticipantResponseDto)
  participants?: MeetingParticipantResponseDto[];

  @ApiProperty()
  @Expose()
  @Type(() => Date)
  createdAt: Date;

  @ApiProperty()
  @Expose()
  @Type(() => Date)
  updatedAt: Date;
}
