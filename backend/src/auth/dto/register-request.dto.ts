import { ApiProperty } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterRequestDto {
  @ApiProperty({
    description: '이메일 주소',
    example: 'user@syu.ac.kr',
  })
  @IsEmail({}, { message: '올바른 이메일 형식이 아닙니다.' })
  @IsNotEmpty({ message: '이메일은 필수입니다.' })
  email: string;

  @ApiProperty({
    description: '비밀번호 (8자 이상, 영문+숫자+특수문자 포함)',
    example: 'Password123!',
  })
  @IsString()
  @MinLength(8, { message: '비밀번호는 8자 이상이어야 합니다.' })
  @MaxLength(50, { message: '비밀번호는 50자 이하여야 합니다.' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]+$/, {
    message: '비밀번호는 영문, 숫자, 특수문자를 포함해야 합니다.',
  })
  password: string;

  @ApiProperty({
    description: '이름',
    example: '홍길동',
  })
  @IsString()
  @IsNotEmpty({ message: '이름은 필수입니다.' })
  @MaxLength(50, { message: '이름은 50자 이하여야 합니다.' })
  name: string;

  @ApiProperty({
    description: '부서 ID (선택)',
    required: false,
    example: 1,
  })
  @IsOptional()
  departmentId?: number;
}

