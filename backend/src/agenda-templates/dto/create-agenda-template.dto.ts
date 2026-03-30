import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import type { AgendaContent } from '../../database/entities/agenda-item.entity';

export class CreateAgendaTemplateDto {
  @ApiProperty({ example: '교원 해외출장' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: '교원 해외출장 안건 작성용 템플릿' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: '안건 콘텐츠 JSON' })
  @IsNotEmpty()
  contentJson: AgendaContent;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

