import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsNumber, IsOptional, IsString } from 'class-validator';

export class AttendeeDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  department?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  position?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  remark?: string;
}

export class CreateFinalMinutesDto {
  @ApiProperty()
  @IsNumber()
  minuteId: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  meetingCode?: string;

  @ApiPropertyOptional({ type: [AttendeeDto] })
  @IsArray()
  @IsOptional()
  attendeesJson?: AttendeeDto[];
}

