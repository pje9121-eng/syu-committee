import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateCommitteeDto {
  @ApiProperty({
    description: '위원회 명칭',
    maxLength: 160,
    example: '규정심의위원회',
  })
  @IsString()
  @MaxLength(160)
  name: string;

  @ApiProperty({
    description: '위원회 설명',
    required: false,
    example: '규정 관련 안건을 검토하고 승인합니다.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: '활성 여부',
    required: false,
    default: true,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isActive?: boolean = true;
}




