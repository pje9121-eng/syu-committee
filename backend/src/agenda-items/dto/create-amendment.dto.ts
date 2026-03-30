import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateAmendmentDto {
  @ApiPropertyOptional({ description: '수정 사유(초기값, 이후 PATCH로 변경 가능)', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  amendmentReason?: string;
}
