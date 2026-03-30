import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AgendaItemEntity } from '../database/entities/agenda-item.entity';
import { CommitteeEntity } from '../database/entities/committee.entity';
import { DepartmentEntity } from '../database/entities/department.entity';
import { EmailLogEntity } from '../database/entities/email-log.entity';
import { MinuteEntity } from '../database/entities/minute.entity';
import { MinuteReviewerEntity } from '../database/entities/minute-reviewer.entity';
import { UserEntity } from '../database/entities/user.entity';
import { MinutesController } from './minutes.controller';
import { MinutesService } from './minutes.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      MinuteEntity,
      CommitteeEntity,
      UserEntity,
      AgendaItemEntity,
      DepartmentEntity,
      MinuteReviewerEntity,
      EmailLogEntity,
    ]),
  ],
  controllers: [MinutesController],
  providers: [MinutesService],
  exports: [MinutesService],
})
export class MinutesModule {}
