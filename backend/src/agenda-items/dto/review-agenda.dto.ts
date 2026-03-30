import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString } from 'class-validator';
import { AgendaStatus } from '../../common/enums';

export class ReviewAgendaDto {
  @ApiProperty({
    enum: [AgendaStatus.APPROVED, AgendaStatus.REJECTED, AgendaStatus.CHANGES_REQUESTED],
    description: '검토 결과',
  })
  @IsEnum(AgendaStatus)
  status: AgendaStatus.APPROVED | AgendaStatus.REJECTED | AgendaStatus.CHANGES_REQUESTED;

  @ApiPropertyOptional({ description: '반려/수정요청 사유' })
  @IsOptional()
  @IsString()
  rejectionReason?: string;
}
