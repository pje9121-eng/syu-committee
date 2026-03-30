import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, IsString } from 'class-validator';

export class CreateReviewRequestDto {
  @ApiProperty()
  @IsNumber()
  agendaId: number;

  @ApiProperty()
  @IsNumber()
  toDepartmentId: number;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  message?: string;
}

