import { ApiProperty } from '@nestjs/swagger';
import { TypoCheckStatus, TypoProvider } from '../../common/enums';
import { TypoCheckEntity } from '../../database/entities/typo-check.entity';

export class MinuteTypoCheckResponseDto {
  @ApiProperty()
  id: number;

  @ApiProperty({ enum: TypoProvider })
  provider: TypoProvider;

  @ApiProperty({ enum: TypoCheckStatus })
  status: TypoCheckStatus;

  @ApiProperty({ nullable: true })
  resultJson?: Record<string, unknown> | null;

  @ApiProperty()
  createdAt: Date;

  constructor(entity: TypoCheckEntity) {
    this.id = entity.id;
    this.provider = entity.provider;
    this.status = entity.status;
    this.createdAt = entity.createdAt;

    if (entity.resultJson) {
      try {
        this.resultJson = JSON.parse(entity.resultJson);
      } catch {
        this.resultJson = { raw: entity.resultJson };
      }
    } else {
      this.resultJson = null;
    }
  }
}



