import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateGuidelineDto {
  @ApiProperty({ description: '가이드 제목', example: '안건 작성 가이드' })
  @IsNotEmpty({ message: '제목은 필수입니다.' })
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiProperty({ description: '가이드 내용 (마크다운)', example: '# 안건 작성 방법\n\n...' })
  @IsNotEmpty({ message: '내용은 필수입니다.' })
  @IsString()
  content: string;
}



