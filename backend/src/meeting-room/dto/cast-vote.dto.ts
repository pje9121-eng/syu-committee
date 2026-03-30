import { IsEnum, IsInt } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { VoteChoice } from '../../common/enums';

export class CastVoteDto {
  @ApiProperty({ description: '안건 ID' })
  @IsInt()
  agendaId: number;

  @ApiProperty({ enum: VoteChoice, description: '투표 선택: approve/reject/abstain' })
  @IsEnum(VoteChoice)
  choice: VoteChoice;
}
