import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateDepartmentDto {
  @ApiProperty({
    description: '부서명',
    maxLength: 120,
    example: '기획처',
  })
  @IsString()
  @MaxLength(120)
  name: string;

  @ApiProperty({
    description: '부서 대표 이메일 alias',
    maxLength: 120,
    required: false,
    example: 'planning@univ.ac.kr',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  emailAlias?: string;

  @ApiProperty({
    description: '활성 여부',
    required: false,
    default: true,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  @Transform(({ value }) => (value === '' ? undefined : value))
  isActive?: boolean = true;
}




