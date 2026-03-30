import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { AttendanceStatus } from '../../common/enums';

export class UpdateAttendanceDto {
  @ApiProperty({
    enum: AttendanceStatus,
    description: '참석 응답',
  })
  @IsEnum(AttendanceStatus)
  attendanceStatus: AttendanceStatus;

  @ApiPropertyOptional({ description: '비고 (불참 사유 등)' })
  @IsOptional()
  @IsString()
  comment?: string;
}
