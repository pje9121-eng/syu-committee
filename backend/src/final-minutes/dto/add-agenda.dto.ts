import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, IsString } from 'class-validator';

export class AddAgendaToFinalDto {
  @ApiProperty()
  @IsNumber()
  agendaId: number;

  @ApiProperty()
  @IsNumber()
  order: number;

  @ApiProperty()
  @IsString()
  pureTitle: string;
}

