import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class VoteResultDto {
  @ApiProperty({ description: '찬성 수', example: 5 })
  @IsInt()
  @Min(0)
  approved: number;

  @ApiProperty({ description: '반대 수', example: 1 })
  @IsInt()
  @Min(0)
  rejected: number;

  @ApiProperty({ description: '기권 수', example: 2 })
  @IsInt()
  @Min(0)
  abstained: number;

  @ApiPropertyOptional({ description: '의결 결과 메모', example: '원안 가결' })
  @IsOptional()
  @IsString()
  note?: string;
}
