import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString } from 'class-validator';
import { FinalMinutesStatus } from '../../common/enums';
import { AttendeeDto } from './create-final-minutes.dto';

export class UpdateFinalMinutesDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  meetingCode?: string;

  @ApiPropertyOptional({ type: [AttendeeDto] })
  @IsArray()
  @IsOptional()
  attendeesJson?: AttendeeDto[];

  @ApiPropertyOptional()
  @IsArray()
  @IsOptional()
  agendasJson?: any[];

  @ApiPropertyOptional({ enum: FinalMinutesStatus })
  @IsEnum(FinalMinutesStatus)
  @IsOptional()
  status?: FinalMinutesStatus;
}

